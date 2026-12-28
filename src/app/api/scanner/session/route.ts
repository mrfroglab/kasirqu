import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { auth } from "@/lib/auth";
import {
  getLocalNetworkUrls,
  getOrCreateDefaultSession,
  getSessionStatus,
  resetSession,
} from "@/lib/scanner/hub";

function resolvePort(request: Request): number {
  try {
    const url = new URL(request.url);
    if (url.port) return Number(url.port);
  } catch {
    // ignore
  }
  const envPort = Number(process.env.PORT);
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".local")) {
    return true;
  }
  if (/^192\.168\.\d+\.\d+$/.test(host)) return true;
  if (/^10\.\d+\.\d+\.\d+$/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host)) return true;
  return false;
}

async function buildSessionPayload(request: Request, rotate: boolean) {
  const session = rotate ? resetSession() : getOrCreateDefaultSession();
  const port = resolvePort(request);
  const httpsPort = Number(process.env.LOCAL_HTTPS_PORT || 3443);
  const { lanIps, preferredUrl, adbUrl: baseAdbUrl } = getLocalNetworkUrls(port);

  const reqUrl = new URL(request.url);
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const proto = forwardedProto || reqUrl.protocol.replace(":", "").toLowerCase();
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || request.headers.get("host") || reqUrl.host;
  const hostname = host.split(":")[0] || reqUrl.hostname;

  const isProductionHttps = proto === "https" && !isPrivateOrLocalHostname(hostname);
  const encodedId = encodeURIComponent(session.id);

  const wifiUrl = isProductionHttps
    ? `https://${host}/scanner?session=${encodedId}`
    : `${preferredUrl}/scanner?session=${encodedId}`;

  const httpsUrl = isProductionHttps
    ? `https://${host}/scanner?session=${encodedId}`
    : lanIps.length > 0
      ? `https://${lanIps[0]}:${httpsPort}/scanner?session=${encodedId}`
      : wifiUrl;

  const adbUrl = `${baseAdbUrl}/scanner?session=${encodedId}`;

  const qrOptions = {
    margin: 1,
    width: 240,
    color: { dark: "#151D3B", light: "#FFFFFF" },
  };

  const [qrHttpsDataUrl, qrWifiDataUrl, qrAdbDataUrl] = await Promise.all([
    QRCode.toDataURL(httpsUrl, qrOptions),
    QRCode.toDataURL(wifiUrl, qrOptions),
    QRCode.toDataURL(adbUrl, qrOptions),
  ]);

  return {
    sessionId: session.id,
    lanIps,
    isProductionHttps,
    httpsPort,
    httpsUrl,
    wifiUrl,
    adbUrl,
    qrHttpsDataUrl,
    qrWifiDataUrl,
    qrAdbDataUrl,
    status: getSessionStatus(session.id),
  };
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const payload = await buildSessionPayload(request, false);
    return NextResponse.json(payload);
  } catch (error) {
    console.error("Failed to get scanner session:", error);
    return NextResponse.json(
      { error: "Gagal memuat sesi scanner" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const payload = await buildSessionPayload(request, true);
    return NextResponse.json(payload);
  } catch (error) {
    console.error("Failed to reset scanner session:", error);
    return NextResponse.json(
      { error: "Gagal membuat ulang kode pairing" },
      { status: 500 }
    );
  }
}
