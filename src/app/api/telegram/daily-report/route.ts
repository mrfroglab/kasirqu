import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateDailyReport } from "@/lib/cron";
import { sendTelegramMessage } from "@/lib/telegram";

export async function POST() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const settings = await db.settings.findFirst();
    if (!settings?.telegramBotToken || !settings?.telegramChatId) {
      return NextResponse.json(
        { error: "Telegram belum dikonfigurasi. Isi Bot Token dan Chat ID di Pengaturan." },
        { status: 400 }
      );
    }

    const report = await generateDailyReport(new Date());
    const sent = await sendTelegramMessage(report);

    if (!sent) {
      return NextResponse.json(
        { error: "Gagal mengirim laporan harian ke Telegram. Periksa koneksi internet dan konfigurasi bot." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Laporan harian berhasil dikirim ke Telegram",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal memproses laporan harian" },
      { status: 500 }
    );
  }
}
