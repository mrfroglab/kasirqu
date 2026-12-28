import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  publishScan,
  registerMobileHeartbeat,
  validateSession,
} from "@/lib/scanner/hub";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("session")?.trim() || "";
  const deviceName = searchParams.get("device")?.trim() || "Samsung Android";

  if (!sessionId || !validateSession(sessionId)) {
    return NextResponse.json(
      { ok: false, error: "Kode pairing tidak valid atau sudah kedaluwarsa" },
      { status: 401 }
    );
  }

  const heartbeat = registerMobileHeartbeat(sessionId, deviceName);
  return NextResponse.json({
    ok: true,
    connected: true,
    desktopCount: heartbeat.desktopCount,
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      barcode?: string;
      deviceName?: string;
    };

    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const barcode = typeof body.barcode === "string" ? body.barcode.trim() : "";
    const deviceName =
      typeof body.deviceName === "string" && body.deviceName.trim()
        ? body.deviceName.trim()
        : "Samsung Android";

    if (!sessionId || !validateSession(sessionId)) {
      return NextResponse.json(
        { ok: false, error: "Kode pairing tidak valid atau sudah kedaluwarsa" },
        { status: 401 }
      );
    }

    if (!barcode) {
      return NextResponse.json(
        { ok: false, error: "Barcode tidak boleh kosong" },
        { status: 400 }
      );
    }

    const found = await db.product.findUnique({
      where: { barcode },
      select: {
        id: true,
        name: true,
        sellPrice: true,
        stock: true,
        unit: true,
        barcode: true,
      },
    });

    const product = found
      ? {
          id: found.id,
          name: found.name,
          sellPrice: Number(found.sellPrice),
          stock: Number(found.stock),
          unit: found.unit,
          barcode: found.barcode,
        }
      : null;

    const desktopNotified = publishScan(sessionId, {
      barcode,
      deviceName,
      product,
    });

    return NextResponse.json({
      ok: true,
      barcode,
      desktopNotified,
      product,
    });
  } catch (error) {
    console.error("Failed to emit barcode scan:", error);
    return NextResponse.json(
      { ok: false, error: "Gagal memproses hasil scan barcode" },
      { status: 500 }
    );
  }
}
