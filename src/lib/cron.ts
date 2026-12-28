// lib/cron.ts

import cron from "node-cron";
import { sendTelegramMessage, formatDailyReport, formatLowStockAlert } from "./telegram";
import { db } from "./db";

type ScheduledTask = ReturnType<typeof cron.schedule>;

const globalForCron = globalThis as unknown as {
  kasirquScheduledJob?: ScheduledTask | null;
  kasirquLastSentDateStr?: string | null;
};

function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function generateDailyReport(date: Date = new Date()): Promise<string> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  const [transactions, transactionItems, allProducts] = await Promise.all([
    db.transaction.findMany({
      where: {
        status: "COMPLETED",
        createdAt: { gte: startOfDay, lte: endOfDay },
      },
      select: { total: true },
    }),
    db.transactionItem.findMany({
      where: {
        transaction: {
          status: "COMPLETED",
          createdAt: { gte: startOfDay, lte: endOfDay },
        },
      },
      include: {
        product: { select: { name: true } },
      },
    }),
    db.product.findMany({
      select: { name: true, stock: true, minStock: true },
    }),
  ]);

  const revenue = transactions.reduce((sum, t) => sum + Number(t.total), 0);
  const transactionCount = transactions.length;

  const productMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const item of transactionItems) {
    const existing = productMap.get(item.productId);
    const qty = Number(item.quantity);
    const itemRevenue = Number(item.subtotal);
    if (existing) {
      existing.qty += qty;
      existing.revenue += itemRevenue;
    } else {
      productMap.set(item.productId, {
        name: item.product.name,
        qty,
        revenue: itemRevenue,
      });
    }
  }

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const lowStockProducts = allProducts
    .filter((p) => Number(p.stock) < Number(p.minStock))
    .map((p) => ({
      name: p.name,
      stock: Number(p.stock),
      minStock: Number(p.minStock),
    }));

  return formatDailyReport(date, revenue, transactionCount, topProducts, lowStockProducts);
}

export async function checkAndSendLowStockAlert(productId: string): Promise<void> {
  try {
    const product = await db.product.findUnique({
      where: { id: productId },
      select: { name: true, stock: true, minStock: true },
    });

    if (product && Number(product.stock) < Number(product.minStock)) {
      const message = formatLowStockAlert(
        product.name,
        Number(product.stock),
        Number(product.minStock)
      );
      await sendTelegramMessage(message);
    }
  } catch (error) {
    console.error("Failed to check/send low stock alert:", error);
  }
}

export function scheduleJobs(): void {
  if (globalForCron.kasirquScheduledJob) {
    return;
  }

  const runDailyReport = async (todayKey: string) => {
    try {
      const settings = await db.settings.findFirst();
      if (!settings?.telegramBotToken || !settings?.telegramChatId) {
        return;
      }

      const report = await generateDailyReport();
      const sent = await sendTelegramMessage(report);
      if (sent) {
        globalForCron.kasirquLastSentDateStr = todayKey;
        console.log("Daily report sent to Telegram for", todayKey);
      }
    } catch (error) {
      console.error("Failed to send daily report:", error);
    }
  };

  const job = cron.schedule("* * * * *", async () => {
    try {
      const settings = await db.settings.findFirst();
      if (!settings?.dailyReportTime) return;

      const now = new Date();
      const todayKey = getLocalDateKey(now);
      if (globalForCron.kasirquLastSentDateStr === todayKey) {
        return;
      }

      const [targetHour, targetMinute] = settings.dailyReportTime.split(":").map(Number);

      if (now.getHours() === targetHour && now.getMinutes() === targetMinute) {
        await runDailyReport(todayKey);
      }
    } catch (error) {
      console.error("Cron job error:", error);
    }
  });

  job.start();
  globalForCron.kasirquScheduledJob = job;
  console.log("Cron jobs scheduled");
}

export function stopJobs(): void {
  if (globalForCron.kasirquScheduledJob) {
    globalForCron.kasirquScheduledJob.stop();
    globalForCron.kasirquScheduledJob = null;
  }
}
