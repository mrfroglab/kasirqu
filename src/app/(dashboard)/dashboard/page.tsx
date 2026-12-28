"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ShoppingCart,
  Package,
  AlertTriangle,
  Receipt,
  ArrowRight,
  Plus,
  Boxes,
  Wallet,
  TrendingUp,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import { formatRupiah, cn } from "@/lib/utils";

interface SummaryData {
  todayRevenue: number;
  todayTransactions: number;
  totalProfit?: number;
  lowStockCount: number;
  lowStockProducts: Array<{ name: string; stock: number; minStock: number }>;
  recentTransactions: Array<{ invoiceNumber: string; total: number; createdAt: string }>;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat Pagi";
  if (hour < 15) return "Selamat Siang";
  if (hour < 18) return "Selamat Sore";
  return "Selamat Malam";
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const username =
    (session?.user as { username?: string; name?: string } | undefined)?.username ||
    session?.user?.name ||
    "Admin";

  const loadSummary = () => {
    setLoading(true);
    setFetchError(null);
    fetch("/api/reports/summary")
      .then((res) => {
        if (!res.ok) throw new Error("Gagal memuat ringkasan dashboard");
        return res.json();
      })
      .then((json) => {
        setData(json);
      })
      .catch((err) => {
        setFetchError(err instanceof Error ? err.message : "Gagal memuat data");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSummary();
  }, []);

  // Compute a clean stock health percentage for the circular progress ring (Image 1)
  const lowCount = data?.lowStockCount ?? 0;
  const stockHealthPct = Math.max(20, Math.min(100, 100 - lowCount * 10));
  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (stockHealthPct / 100) * ringCircumference;

  const statCards = [
    {
      title: "Omzet Hari Ini",
      value: data ? formatRupiah(data.todayRevenue) : "Rp 0",
      icon: Receipt,
      iconBg: "bg-[#EEF0FF]",
      iconColor: "text-[#5B5CE6]",
    },
    {
      title: "Transaksi Hari Ini",
      value: data ? `${data.todayTransactions}` : "0",
      icon: ShoppingCart,
      iconBg: "bg-[#E8F8F0]",
      iconColor: "text-[#16A34A]",
    },
    {
      title: "Profit Hari Ini",
      value: data ? formatRupiah(data.totalProfit || 0) : "Rp 0",
      icon: TrendingUp,
      iconBg: "bg-[#FEF5E7]",
      iconColor: "text-[#D97706]",
    },
    {
      title: "Stok Menipis",
      value: data ? `${data.lowStockCount} item` : "0 item",
      icon: AlertTriangle,
      iconBg: "bg-[#FDE8E8]",
      iconColor: "text-[#EF4444]",
    },
  ];

  const quickActions = [
    {
      label: "Buka Kasir",
      href: "/kasir",
      icon: ShoppingCart,
      bg: "bg-[#EEF0FF]",
      color: "text-[#5B5CE6]",
    },
    {
      label: "Kelola Produk",
      href: "/produk",
      icon: Package,
      bg: "bg-[#FEF5E7]",
      color: "text-[#D97706]",
    },
    {
      label: "Catat Stok",
      href: "/stok",
      icon: Boxes,
      bg: "bg-[#E6F7FB]",
      color: "text-[#0284C7]",
    },
    {
      label: "Catat Bon",
      href: "/bon",
      icon: Wallet,
      bg: "bg-[#F3EEFF]",
      color: "text-[#7C3AED]",
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="h-4 w-32 bg-slate-200/80 rounded-full animate-pulse mb-2" />
            <div className="h-8 w-56 bg-slate-200/80 rounded-xl animate-pulse" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="rounded-3xl bg-white p-5 border border-slate-200/70 shadow-[0_4px_20px_-4px_rgba(91,92,230,0.06)] animate-pulse"
            >
              <div className="h-10 w-10 rounded-2xl bg-slate-200 mb-3" />
              <div className="h-3 w-24 bg-slate-200 rounded mb-2" />
              <div className="h-6 w-32 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (fetchError && !data) {
    return (
      <div className="rounded-[28px] bg-white border border-slate-200/70 p-8 text-center space-y-3 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDE8E8] text-[#EF4444]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-base font-bold text-[#151D3B]">Gagal Memuat Ringkasan</h2>
        <p className="text-xs text-slate-500">{fetchError}</p>
        <button
          type="button"
          onClick={loadSummary}
          className="min-h-[44px] px-6 rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{getGreeting()},</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#151D3B] capitalize">
            {username}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Berikut ringkasan performa dan stok toko hari ini.
          </p>
        </div>

        <Link
          href="/kasir"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white font-semibold text-sm px-6 py-3 shadow-[0_10px_24px_-6px_rgba(21,29,59,0.4)] active:scale-[0.98] transition-all w-full sm:w-auto"
        >
          <Plus className="h-4 w-4 stroke-[2.5px]" aria-hidden="true" />
          <span>Transaksi Baru</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* Top Hero Row: Daily Progress Ring + Quick Actions (Reference Image 1) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Store Health / Daily Progress Card */}
        <Link
          href="/laporan"
          className="lg:col-span-5 group rounded-[28px] bg-white p-6 border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] hover:shadow-[0_12px_30px_-6px_rgba(91,92,230,0.14)] transition-all flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-5">
            <div className="relative h-22 w-22 shrink-0 flex items-center justify-center">
              <svg className="h-22 w-22 -rotate-90" viewBox="0 0 84 84">
                <circle
                  cx="42"
                  cy="42"
                  r={ringRadius}
                  fill="none"
                  stroke="#EEF0FF"
                  strokeWidth="8"
                />
                <circle
                  cx="42"
                  cy="42"
                  r={ringRadius}
                  fill="none"
                  stroke="#5B5CE6"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <span className="absolute text-base font-extrabold text-[#151D3B]">
                {stockHealthPct}%
              </span>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5B5CE6]">
                Kesehatan Stok
              </p>
              <h2 className="text-lg font-bold text-[#151D3B] mt-0.5">
                {lowCount === 0 ? "Semua stok aman!" : `${lowCount} produk menipis`}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {data?.todayTransactions || 0} transaksi selesai hari ini. Pertahankan!
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-slate-300 group-hover:text-[#5B5CE6] group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        {/* Quick Actions Card (Reference Image 1) */}
        <div className="lg:col-span-7 rounded-[28px] bg-white p-6 border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#151D3B]">Aksi Cepat</h2>
            <span className="text-xs text-slate-500">Pintasan menu toko</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {quickActions.map((action) => (
              <Link
                key={action.label}
                href={action.href}
                className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl bg-[#F8F9FE] hover:bg-white border border-transparent hover:border-slate-200/80 p-3.5 hover:shadow-sm transition-all"
              >
                <div
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-2xl transition-transform group-hover:scale-105",
                    action.bg,
                    action.color
                  )}
                >
                  <action.icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold text-[#151D3B] text-center">
                  {action.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* 4-Column Stat Cards */}
      <div className="grid gap-3.5 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.title}
            className="rounded-3xl bg-white p-4 sm:p-5 border border-slate-200/70 shadow-[0_4px_20px_-4px_rgba(91,92,230,0.06)] flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-3.5 min-w-0"
          >
            <div
              className={cn(
                "flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl",
                card.iconBg,
                card.iconColor
              )}
            >
              <card.icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 w-full">
              <p className="text-xs font-medium text-slate-500 leading-snug">{card.title}</p>
              <p className="text-base sm:text-lg font-extrabold text-[#151D3B] mt-0.5 tabular-nums break-words">
                {card.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom 2-Column Details */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Low Stock Warning Card */}
        <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] flex flex-col overflow-hidden">
          <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FDE8E8] text-[#EF4444]">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <h2 className="font-bold text-sm text-[#151D3B]">Produk Stok Menipis</h2>
            </div>
            <Link
              href="/stok"
              className="text-xs font-semibold text-[#5B5CE6] hover:text-[#4C4DD4] flex items-center gap-1"
            >
              Kelola Stok <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="p-5 flex-1 overflow-y-auto max-h-[340px]">
            {(data?.lowStockProducts ?? []).length === 0 ? (
              <div className="text-center py-12 rounded-2xl bg-[#F8F9FE] border border-dashed border-slate-200">
                <Package className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-semibold text-slate-500">Semua stok aman</p>
                <p className="text-xs text-slate-400 mt-0.5">Tidak ada produk di bawah batas minimum</p>
              </div>
            ) : (
              <div className="space-y-3">
                {(data?.lowStockProducts ?? []).map((product, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F8F9FE] hover:bg-[#F1F3FD] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-bold text-slate-500 shadow-2xs">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#151D3B] truncate">
                          {product.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Sisa <span className="font-bold text-[#EF4444]">{product.stock}</span> · Min. {product.minStock}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#FDE8E8] text-[#EF4444] px-3 py-1 font-semibold text-xs shrink-0">
                      Menipis
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Transactions Card */}
        <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] flex flex-col overflow-hidden">
          <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#5B5CE6]">
                <Receipt className="h-4 w-4" />
              </div>
              <h2 className="font-bold text-sm text-[#151D3B]">Transaksi Terakhir</h2>
            </div>
            <Link
              href="/laporan"
              className="text-xs font-semibold text-[#5B5CE6] hover:text-[#4C4DD4] flex items-center gap-1"
            >
              Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="p-5 flex-1 overflow-y-auto max-h-[340px]">
            {(data?.recentTransactions ?? []).length === 0 ? (
              <div className="text-center py-12 rounded-2xl bg-[#F8F9FE] border border-dashed border-slate-200">
                <Receipt className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-semibold text-slate-500">Belum ada transaksi hari ini</p>
                <p className="text-xs text-slate-400 mt-0.5">Mulai transaksi pertama di menu Kasir</p>
              </div>
            ) : (
              <div className="space-y-3">
                {(data?.recentTransactions ?? []).map((tx, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F8F9FE] hover:bg-[#F1F3FD] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8F8F0] text-[#16A34A]">
                        <CheckCircle2 className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#151D3B] truncate">
                          {tx.invoiceNumber}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {new Date(tx.createdAt).toLocaleTimeString("id-ID", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold tabular-nums text-sm text-[#16A34A] shrink-0">
                      {formatRupiah(tx.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
