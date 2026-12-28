import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { settingsSchema } from "@/lib/validations";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await db.settings.findFirst();
  return NextResponse.json(settings);
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = settingsSchema.parse(body);

    const data = {
      storeName: validated.storeName,
      storeAddress: validated.storeAddress || null,
      storePhone: validated.storePhone || null,
      receiptFooter: validated.receiptFooter || "Terima kasih telah berbelanja",
      printerMode: validated.printerMode ?? "browser",
      printerName: validated.printerName || null,
      printerIp: validated.printerIp || null,
      printerPort: validated.printerPort ?? 9100,
      printerPaperWidth: validated.printerPaperWidth ?? 58,
      autoPrintReceipt: validated.autoPrintReceipt ?? false,
      autoCutPaper: validated.autoCutPaper ?? true,
      openCashDrawer: validated.openCashDrawer ?? false,
      telegramBotToken: validated.telegramBotToken || null,
      telegramChatId: validated.telegramChatId || null,
      lowStockThresholdDefault: validated.lowStockThresholdDefault,
      dailyReportTime: validated.dailyReportTime,
    };

    const existing = await db.settings.findFirst();

    const settings = existing
      ? await db.settings.update({
          where: { id: existing.id },
          data,
        })
      : await db.settings.create({
          data,
        });

    return NextResponse.json(settings);
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json({ error: "Validation error", details: error }, { status: 400 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
