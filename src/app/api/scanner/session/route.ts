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

async function buildSessionPayload(request: Request, rotate: boolean) {
  const session = rotate ? resetSession() : getOrCreateDefaultSession();
  const port = resolvePort(request);
  const { lanIps, preferredUrl, adbUrl: baseAdbUrl } = getLocalNetworkUrls(port);

  const wifiUrl = `${preferredUrl}/scanner?session=${encodeURIComponent(session.id)}`;
  const adbUrl = `${baseAdbUrl}/scanner?session=${encodeURIComponent(session.id)}`;

  const [qrWifiDataUrl, qrAdbDataUrl] = await Promise.all([
    QRCode.toDataURL(wifiUrl, {
      margin: 1,
      width: 240,
      color: { dark: "#000000", light: "#FFFFFF" },
    }),
    QRCode.toDataURL(adbUrl, {
      margin: 1,
      width: 240,
      color: { dark: "#000000", light: "#FFFFFF" },
    }),
  ]);

  return {
    sessionId: session.id,
    lanIps,
    wifiUrl,
    adbUrl,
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
