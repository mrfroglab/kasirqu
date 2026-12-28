import crypto from "node:crypto";
import os from "node:os";

export interface ScannedProductInfo {
  id: string;
  name: string;
  sellPrice: number;
  stock: number;
  unit: string;
  barcode?: string | null;
}

export interface ScannerEvent {
  barcode: string;
  deviceName: string;
  product: ScannedProductInfo | null;
  timestamp: string;
}

export interface MobileDeviceRecord {
  deviceName: string;
  lastSeenAt: number;
}

export interface ScannerSession {
  id: string;
  createdAt: number;
  lastActivityAt: number;
  listeners: Set<(event: ScannerEvent) => void>;
  mobileDevices: Map<string, MobileDeviceRecord>;
}

export interface ScannerSessionStatus {
  active: boolean;
  sessionId: string;
  desktopCount: number;
  mobileConnected: boolean;
  mobileDevices: Array<{ deviceName: string; lastSeenAt: string }>;
  createdAt: string;
  lastActivityAt: string;
}

interface ScannerHubStore {
  defaultSessionId: string | null;
  sessions: Map<string, ScannerSession>;
}

const MOBILE_HEARTBEAT_TTL_MS = 20_000;
const PAIRING_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const globalForScanner = globalThis as unknown as {
  __kasirquScannerHub?: ScannerHubStore;
};

function getStore(): ScannerHubStore {
  if (!globalForScanner.__kasirquScannerHub) {
    globalForScanner.__kasirquScannerHub = {
      defaultSessionId: null,
      sessions: new Map<string, ScannerSession>(),
    };
  }
  return globalForScanner.__kasirquScannerHub;
}

function generatePairingCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += PAIRING_ALPHABET[bytes[i] % PAIRING_ALPHABET.length];
  }
  return code;
}

function normalizeSessionId(sessionId: string): string {
  return sessionId.trim().toUpperCase();
}

function pruneStaleMobileDevices(session: ScannerSession): void {
  const cutoff = Date.now() - MOBILE_HEARTBEAT_TTL_MS;
  for (const [key, device] of session.mobileDevices.entries()) {
    if (device.lastSeenAt < cutoff) {
      session.mobileDevices.delete(key);
    }
  }
}

export function getOrCreateDefaultSession(): ScannerSession {
  const store = getStore();
  if (store.defaultSessionId) {
    const existing = store.sessions.get(store.defaultSessionId);
    if (existing) return existing;
  }

  let id = generatePairingCode(6);
  while (store.sessions.has(id)) {
    id = generatePairingCode(6);
  }

  const now = Date.now();
  const session: ScannerSession = {
    id,
    createdAt: now,
    lastActivityAt: now,
    listeners: new Set(),
    mobileDevices: new Map(),
  };

  store.sessions.set(id, session);
  store.defaultSessionId = id;
  return session;
}

export function resetSession(): ScannerSession {
  const store = getStore();
  store.sessions.clear();
  store.defaultSessionId = null;
  return getOrCreateDefaultSession();
}

export function getSession(sessionId: string): ScannerSession | null {
  if (!sessionId) return null;
  const store = getStore();
  const normalized = normalizeSessionId(sessionId);
  return store.sessions.get(normalized) ?? null;
}

export function validateSession(sessionId: string): boolean {
  if (!sessionId) return false;
  return getSession(sessionId) !== null;
}

export function subscribe(
  sessionId: string,
  listener: (event: ScannerEvent) => void
): () => void {
  const session = getSession(sessionId);
  if (!session) {
    return () => {};
  }

  session.listeners.add(listener);
  session.lastActivityAt = Date.now();

  return () => {
    session.listeners.delete(listener);
  };
}

export function publishScan(
  sessionId: string,
  payload: {
    barcode: string;
    deviceName?: string;
    product?: ScannedProductInfo | null;
  }
): number {
  const session = getSession(sessionId);
  if (!session) return 0;

  const deviceName = (payload.deviceName || "HP Android").trim() || "HP Android";
  const now = Date.now();
  session.lastActivityAt = now;
  session.mobileDevices.set(deviceName, {
    deviceName,
    lastSeenAt: now,
  });

  const event: ScannerEvent = {
    barcode: payload.barcode.trim(),
    deviceName,
    product: payload.product ?? null,
    timestamp: new Date(now).toISOString(),
  };

  let notified = 0;
  for (const listener of session.listeners) {
    try {
      listener(event);
      notified += 1;
    } catch {
      // Skip failing listener without breaking others
    }
  }

  return notified;
}

export function registerMobileHeartbeat(
  sessionId: string,
  deviceName = "Samsung Android"
): { ok: boolean; desktopCount: number } {
  const session = getSession(sessionId);
  if (!session) {
    return { ok: false, desktopCount: 0 };
  }

  const cleanName = deviceName.trim() || "Samsung Android";
  const now = Date.now();
  session.lastActivityAt = now;
  session.mobileDevices.set(cleanName, {
    deviceName: cleanName,
    lastSeenAt: now,
  });
  pruneStaleMobileDevices(session);

  return {
    ok: true,
    desktopCount: session.listeners.size,
  };
}

export function getSessionStatus(sessionId: string): ScannerSessionStatus {
  const session = getSession(sessionId);
  if (!session) {
    return {
      active: false,
      sessionId: normalizeSessionId(sessionId),
      desktopCount: 0,
      mobileConnected: false,
      mobileDevices: [],
      createdAt: new Date(0).toISOString(),
      lastActivityAt: new Date(0).toISOString(),
    };
  }

  pruneStaleMobileDevices(session);
  const mobileDevices = Array.from(session.mobileDevices.values())
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    .map((d) => ({
      deviceName: d.deviceName,
      lastSeenAt: new Date(d.lastSeenAt).toISOString(),
    }));

  return {
    active: true,
    sessionId: session.id,
    desktopCount: session.listeners.size,
    mobileConnected: mobileDevices.length > 0,
    mobileDevices,
    createdAt: new Date(session.createdAt).toISOString(),
    lastActivityAt: new Date(session.lastActivityAt).toISOString(),
  };
}

function ipPriority(ip: string): number {
  if (ip.startsWith("192.168.")) return 0;
  if (ip.startsWith("10.")) return 1;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 2;
  return 3;
}

export function getLocalNetworkUrls(port = 3000): {
  lanIps: string[];
  preferredUrl: string;
  adbUrl: string;
} {
  const interfaces = os.networkInterfaces();
  const seen = new Set<string>();
  const lanIps: string[] = [];

  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family !== "IPv4" || info.internal) continue;
      if (seen.has(info.address)) continue;
      seen.add(info.address);
      lanIps.push(info.address);
    }
  }

  lanIps.sort((a, b) => ipPriority(a) - ipPriority(b));

  const adbUrl = `http://localhost:${port}`;
  const preferredIp = lanIps[0];
  const preferredUrl = preferredIp ? `http://${preferredIp}:${port}` : adbUrl;

  return {
    lanIps,
    preferredUrl,
    adbUrl,
  };
}
