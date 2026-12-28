import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildTestReceiptEscPos } from "@/lib/printer/escpos";
import { printEscPosBuffer } from "@/lib/printer/transport";

interface TestPrintRequestBody {
  storeName?: string;
  storeAddress?: string | null;
  storePhone?: string | null;
  receiptFooter?: string | null;
  printerMode?: string;
  mode?: string;
  printerName?: string | null;
  printerIp?: string | null;
  printerPort?: number;
  printerPaperWidth?: number;
  paperWidth?: number;
  autoCutPaper?: boolean;
  openCashDrawer?: boolean;
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as TestPrintRequestBody;
    const settings = await db.settings.findFirst();

    const effectiveMode = body.printerMode || body.mode || settings?.printerMode || "browser";

    if (effectiveMode === "browser") {
      return NextResponse.json({
        ok: true,
        mode: "browser",
        useBrowserPrint: true,
        message: "Mode Browser Print aktif — gunakan tombol cetak di Kasir",
      });
    }

    const rawWidth = body.printerPaperWidth ?? body.paperWidth ?? settings?.printerPaperWidth ?? 58;
    const effectivePaperWidth = rawWidth === 80 ? 80 : 58;
    const effectivePrinterName = body.printerName !== undefined ? body.printerName : settings?.printerName;
    const effectivePrinterIp = body.printerIp !== undefined ? body.printerIp : settings?.printerIp;
    const effectivePrinterPort = Number(body.printerPort ?? settings?.printerPort ?? 9100) || 9100;

    const buffer = buildTestReceiptEscPos({
      storeName: body.storeName || settings?.storeName || "KasirQu",
      storeAddress: body.storeAddress !== undefined ? body.storeAddress : settings?.storeAddress,
      storePhone: body.storePhone !== undefined ? body.storePhone : settings?.storePhone,
      receiptFooter: body.receiptFooter !== undefined ? body.receiptFooter : settings?.receiptFooter,
      printerMode: effectiveMode,
      printerName: effectivePrinterName,
      printerIp: effectivePrinterIp,
      printerPort: effectivePrinterPort,
      paperWidth: effectivePaperWidth,
      autoCutPaper: body.autoCutPaper ?? settings?.autoCutPaper ?? true,
      openCashDrawer: body.openCashDrawer ?? settings?.openCashDrawer ?? false,
    });

    await printEscPosBuffer(
      {
        printerMode: effectiveMode,
        printerName: effectivePrinterName,
        printerIp: effectivePrinterIp,
        printerPort: effectivePrinterPort,
      },
      buffer
    );

    return NextResponse.json({
      ok: true,
      mode: effectiveMode,
      message: "Struk tes berhasil dikirim ke printer!",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal mengirim struk tes ke printer" },
      { status: 500 }
    );
  }
}
