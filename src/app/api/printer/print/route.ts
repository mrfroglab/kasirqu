import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildReceiptEscPos, type ReceiptData } from "@/lib/printer/escpos";
import { printEscPosBuffer } from "@/lib/printer/transport";

interface PrintRequestBody {
  transactionId?: string;
  receipt?: ReceiptData;
  mode?: string;
  printerName?: string | null;
  printerIp?: string | null;
  printerPort?: number;
  paperWidth?: number;
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as PrintRequestBody;
    const settings = await db.settings.findFirst();

    const effectiveMode = body.mode || settings?.printerMode || "browser";
    const effectivePaperWidth = body.paperWidth === 80 ? 80 : body.paperWidth === 58 ? 58 : settings?.printerPaperWidth === 80 ? 80 : 58;
    const effectivePrinterName = body.printerName !== undefined ? body.printerName : settings?.printerName;
    const effectivePrinterIp = body.printerIp !== undefined ? body.printerIp : settings?.printerIp;
    const effectivePrinterPort = Number(body.printerPort ?? settings?.printerPort ?? 9100) || 9100;

    if (effectiveMode === "browser") {
      return NextResponse.json({
        ok: true,
        mode: "browser",
        useBrowserPrint: true,
        paperWidth: effectivePaperWidth,
        message: "Gunakan dialog cetak browser",
      });
    }

    let receipt: ReceiptData | null = null;

    if (body.transactionId) {
      const tx = await db.transaction.findUnique({
        where: { id: body.transactionId },
        include: {
          items: {
            include: {
              product: true,
            },
          },
          debts: {
            take: 1,
          },
        },
      });

      if (!tx) {
        return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 });
      }

      receipt = {
        invoiceNumber: tx.invoiceNumber,
        createdAt: tx.createdAt,
        customerName: tx.debts[0]?.customerName ?? null,
        items: tx.items.map((item) => ({
          name: item.product.name,
          quantity: Number(item.quantity),
          priceAtSale: Number(item.priceAtSale),
          discount: Number(item.discount),
          subtotal: Number(item.subtotal),
          unit: item.product.saleUnit || item.product.unit,
        })),
        subtotal: Number(tx.subtotal),
        discount: Number(tx.discount),
        total: Number(tx.total),
        paidAmount: Number(tx.paidAmount),
        changeAmount: Number(tx.changeAmount),
      };
    } else if (body.receipt) {
      receipt = body.receipt;
    } else {
      return NextResponse.json(
        { error: "Data struk atau transactionId wajib dikirim" },
        { status: 400 }
      );
    }

    const buffer = buildReceiptEscPos(receipt, {
      storeName: settings?.storeName || "KasirQu",
      storeAddress: settings?.storeAddress,
      storePhone: settings?.storePhone,
      receiptFooter: settings?.receiptFooter || "Terima kasih telah berbelanja",
      paperWidth: effectivePaperWidth,
      autoCutPaper: settings?.autoCutPaper ?? true,
      openCashDrawer: settings?.openCashDrawer ?? false,
    });

    const result = await printEscPosBuffer(
      {
        printerMode: effectiveMode,
        printerName: effectivePrinterName,
        printerIp: effectivePrinterIp,
        printerPort: effectivePrinterPort,
      },
      buffer
    );

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal mencetak struk ke printer thermal" },
      { status: 500 }
    );
  }
}
