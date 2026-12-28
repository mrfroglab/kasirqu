"use client";

import { useState, useEffect } from "react";
import { formatRupiah, formatDateTime, cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Receipt, TrendingUp, BarChart3, FileDown, Eye, RefreshCw } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface Transaction {
  id: string;
  invoiceNumber: string;
  total: number;
  subtotal: number;
  discount: number;
  paidAmount: number;
  changeAmount: number;
  status: string;
  voidReason: string | null;
  voidedAt: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    quantity: number;
    subtotal: number;
    product: { name: string; unit: string };
  }>;
}

interface TopProduct {
  name: string;
  quantity: number;
  revenue: number;
  profit: number;
}

interface DailyBreakdown {
  date: string;
  total: number;
}

interface SummaryData {
  revenue: number;
  transactionCount: number;
  totalProfit: number;
  topProducts: TopProduct[];
  dailyBreakdown: DailyBreakdown[];
  recentTransactions: Transaction[];
  range: string;
}

export default function LaporanPage() {
  const [range, setRange] = useState("daily");
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [isVoidOpen, setIsVoidOpen] = useState(false);
  const [isVoiding, setIsVoiding] = useState(false);

  const loadSummary = () => {
    setLoading(true);
    setFetchError(null);
    fetch(`/api/reports/summary?range=${range}`)
      .then((r) => {
        if (!r.ok) throw new Error("Gagal memuat laporan");
        return r.json();
      })
      .then((summaryData) => {
        setSummary(summaryData);
      })
      .catch((err) => {
        setFetchError(err instanceof Error ? err.message : "Gagal memuat laporan");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const handleVoid = async () => {
    if (!selectedTx || !voidReason) return;
    setIsVoiding(true);
    try {
      const res = await fetch(`/api/transactions/${selectedTx.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voidReason }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Gagal void");
      toast.success("Transaksi berhasil di-void");
      setIsVoidOpen(false);
      setVoidReason("");
      setSelectedTx(null);

      const txRes = await fetch(`/api/reports/summary?range=${range}`);
      setSummary(await txRes.json());
    } catch (err: any) {
      toast.error(err.message || "Gagal memproses void");
    } finally {
      setIsVoiding(false);
    }
  };

  const profitMarginPct =
    summary && summary.revenue > 0
      ? Math.min(100, Math.max(0, Math.round((summary.totalProfit / summary.revenue) * 100)))
      : 0;
  const ringR = 32;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC - (profitMarginPct / 100) * ringC;

  const statCards = [
    {
      title:
        range === "daily"
          ? "Omzet Hari Ini"
          : range === "weekly"
            ? "Omzet Minggu Ini"
            : "Omzet Bulan Ini",
      value: formatRupiah(summary?.revenue || 0),
      icon: TrendingUp,
      bg: "bg-[#EEF0FF]",
      color: "text-[#5B5CE6]",
    },
    {
      title:
        range === "daily"
          ? "Transaksi Hari Ini"
          : range === "weekly"
            ? "Transaksi Minggu Ini"
            : "Transaksi Bulan Ini",
      value: `${summary?.transactionCount || 0} transaksi`,
      icon: Receipt,
      bg: "bg-[#E8F8F0]",
      color: "text-[#16A34A]",
    },
    {
      title: "Keuntungan Kotor",
      value: formatRupiah(summary?.totalProfit || 0),
      icon: BarChart3,
      bg: "bg-[#FEF5E7]",
      color: "text-[#D97706]",
    },
  ];

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#5B5CE6] shadow-md border border-slate-200/70">
          Memuat data laporan...
        </div>
      </div>
    );
  }

  if (fetchError && !summary) {
    return (
      <div className="rounded-[28px] bg-white border border-slate-200/70 p-8 text-center space-y-3 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)]">
        <h2 className="text-base font-bold text-[#151D3B]">Gagal Memuat Laporan</h2>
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
      {/* Header & Exports */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#151D3B]">
            Analitik & Laporan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Pantau performa penjualan, margin keuntungan, dan riwayat transaksi
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex w-full sm:w-auto gap-2">
          <button
            onClick={() => window.open("/api/reports/export?type=transactions", "_blank")}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-full bg-white border border-slate-200/80 text-xs font-semibold text-[#151D3B] hover:bg-[#F5F7FF] shadow-2xs transition-colors"
          >
            <FileDown className="h-4 w-4 text-[#5B5CE6] shrink-0" aria-hidden="true" />
            <span className="truncate">Export Transaksi</span>
          </button>
          <button
            onClick={() => window.open("/api/reports/export?type=debts", "_blank")}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-full bg-white border border-slate-200/80 text-xs font-semibold text-[#151D3B] hover:bg-[#F5F7FF] shadow-2xs transition-colors"
          >
            <FileDown className="h-4 w-4 text-[#5B5CE6] shrink-0" aria-hidden="true" />
            <span className="truncate">Export Utang</span>
          </button>
        </div>
      </div>

      {/* Pill Tab Filter */}
      <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto items-center gap-1 rounded-full bg-white p-1.5 border border-slate-200/70 shadow-2xs">
        {[
          { id: "daily", label: "Harian" },
          { id: "weekly", label: "Mingguan" },
          { id: "monthly", label: "Bulanan" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setRange(tab.id)}
            className={cn(
              "min-h-[40px] px-3 sm:px-5 py-2 rounded-full text-xs font-semibold transition-all text-center",
              range === tab.id
                ? "bg-[#5B5CE6] text-white shadow-[0_4px_14px_-3px_rgba(91,92,230,0.5)]"
                : "text-slate-500 hover:text-[#151D3B]"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* KPI Row + Margin Score Card (Image 1 Analytics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.title}
            className="rounded-3xl bg-white p-5 border border-slate-200/70 shadow-[0_4px_20px_-4px_rgba(91,92,230,0.06)] flex items-center gap-4"
          >
            <div
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
                card.bg,
                card.color
              )}
            >
              <card.icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 truncate">{card.title}</p>
              <p className="text-lg font-extrabold text-[#151D3B] mt-0.5 tabular-nums truncate">
                {card.value}
              </p>
            </div>
          </div>
        ))}

        {/* Profit Margin Ring Card (Image 1: Productivity Score Ring) */}
        <div className="rounded-3xl bg-white p-5 border border-slate-200/70 shadow-[0_4px_20px_-4px_rgba(91,92,230,0.06)] flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r={ringR} fill="none" stroke="#EEF0FF" strokeWidth="7" />
              <circle
                cx="40"
                cy="40"
                r={ringR}
                fill="none"
                stroke="#5B5CE6"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringC}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span className="absolute text-xs font-extrabold text-[#151D3B]">
              {profitMarginPct}%
            </span>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Margin Profit</p>
            <p className="text-sm font-bold text-[#16A34A] mt-0.5">
              {profitMarginPct > 0 ? "Sehat & Stabil" : "Belum ada data"}
            </p>
          </div>
        </div>
      </div>

      {/* Smooth Indigo Area Chart + Top Products */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Smooth Area Chart (Image 1: Task Completion purple gradient area chart) */}
        <div className="lg:col-span-7 rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
          <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-bold text-sm text-[#151D3B]">Tren Penjualan</h2>
            <span className="text-xs font-medium text-slate-400 capitalize">{range}</span>
          </div>
          <div className="p-6">
            {!summary?.dailyBreakdown || summary.dailyBreakdown.length === 0 ? (
              <div className="text-center py-14 rounded-2xl bg-[#F8F9FE] border border-dashed border-slate-200">
                <BarChart3 className="h-10 w-10 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-semibold text-slate-500">Belum ada data penjualan</p>
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={summary.dailyBreakdown}>
                    <defs>
                      <linearGradient id="kasirquArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#5B5CE6" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#5B5CE6" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#94A3B8" }}
                      tickFormatter={(v) => {
                        const d = new Date(v + "T00:00:00");
                        return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
                      }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#94A3B8" }}
                      tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "16px",
                        border: "1px solid #E2E8F0",
                        boxShadow: "0 10px 25px -5px rgba(21,29,59,0.12)",
                        fontSize: "12px",
                        fontWeight: 600,
                      }}
                      formatter={(val: any) => [formatRupiah(Number(val)), "Omzet"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="#5B5CE6"
                      strokeWidth={3}
                      fill="url(#kasirquArea)"
                      dot={{ r: 4, fill: "#FFFFFF", stroke: "#5B5CE6", strokeWidth: 2.5 }}
                      activeDot={{ r: 6, fill: "#5B5CE6", stroke: "#FFFFFF", strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Top Products Card */}
        <div className="lg:col-span-5 rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] flex flex-col overflow-hidden">
          <div className="px-6 py-4.5 border-b border-slate-100">
            <h2 className="font-bold text-sm text-[#151D3B]">Produk Terlaris</h2>
          </div>
          <div className="p-5 flex-1 overflow-y-auto max-h-[320px]">
            {!summary?.topProducts || summary.topProducts.length === 0 ? (
              <div className="text-center py-14 rounded-2xl bg-[#F8F9FE] border border-dashed border-slate-200">
                <p className="text-sm font-semibold text-slate-500">Belum ada data produk</p>
              </div>
            ) : (
              <div className="space-y-3">
                {summary.topProducts.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F8F9FE]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#5B5CE6] font-bold text-xs">
                        #{i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#151D3B] truncate">{p.name}</p>
                        <p className="text-xs text-slate-400">
                          Terjual {p.quantity} · Omzet {formatRupiah(p.revenue)}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#16A34A] tabular-nums shrink-0">
                      +{formatRupiah(p.profit)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transaction History Table */}
      <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
        <div className="px-6 py-4.5 border-b border-slate-100">
          <h2 className="font-bold text-sm text-[#151D3B]">Riwayat Transaksi Kasir</h2>
        </div>

        <div className="overflow-x-auto">
          {!summary?.recentTransactions || summary.recentTransactions.length === 0 ? (
            <div className="text-center py-14 text-slate-500 text-sm">
              Belum ada transaksi pada periode ini
            </div>
          ) : (
            <>
              {/* Mobile stacked cards */}
              <div className="grid grid-cols-1 gap-3 p-4 md:hidden">
                {summary.recentTransactions.map((tx) => (
                  <div key={tx.id} className="rounded-2xl bg-[#F8F9FE] p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#151D3B] tabular-nums">
                          {tx.invoiceNumber}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {tx.items?.slice(0, 2).map((i) => i.product?.name || "?").join(", ") || "-"}
                          {tx.items?.length > 2 && ` +${tx.items.length - 2}`}
                        </p>
                      </div>
                      {tx.status === "COMPLETED" ? (
                        <span className="inline-flex shrink-0 rounded-full bg-[#E8F8F0] text-[#16A34A] px-2.5 py-1 font-semibold text-xs">
                          Selesai
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 rounded-full bg-[#FDE8E8] text-[#EF4444] px-2.5 py-1 font-semibold text-xs">
                          Void
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-500">{formatDateTime(tx.createdAt)}</span>
                      <span className="text-sm font-bold text-[#151D3B] tabular-nums">
                        {formatRupiah(tx.total)}
                      </span>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <Dialog>
                        <DialogTrigger asChild>
                          <button
                            onClick={() => setSelectedTx(tx)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200 text-[#5B5CE6] font-semibold text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Detail
                          </button>
                        </DialogTrigger>
                        <DialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B] max-w-md">
                          <DialogHeader>
                            <DialogTitle className="font-bold text-base text-[#151D3B]">
                              Detail {tx.invoiceNumber}
                            </DialogTitle>
                          </DialogHeader>
                          <div className="space-y-2.5 pt-1 text-xs">
                            {tx.items?.map((item) => (
                              <div key={item.id} className="flex justify-between gap-2">
                                <span className="font-medium text-[#151D3B]">
                                  {item.product?.name || "?"} x{item.quantity}
                                </span>
                                <span className="font-bold tabular-nums shrink-0">
                                  {formatRupiah(item.subtotal)}
                                </span>
                              </div>
                            ))}
                            <div className="border-t border-slate-100 my-2" />
                            <div className="flex justify-between font-bold text-sm text-[#151D3B]">
                              <span>Total</span>
                              <span className="text-[#5B5CE6] tabular-nums">
                                {formatRupiah(tx.total)}
                              </span>
                            </div>
                            {tx.status === "VOID" && (
                              <div className="rounded-2xl bg-[#FDE8E8] p-3 text-xs text-[#EF4444] font-semibold">
                                Alasan Void: {tx.voidReason}
                              </div>
                            )}
                          </div>
                        </DialogContent>
                      </Dialog>
                      {tx.status === "COMPLETED" && (
                        <button
                          onClick={() => {
                            setSelectedTx(tx);
                            setIsVoidOpen(true);
                          }}
                          className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FDE8E8] text-[#EF4444] font-semibold text-xs"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          Void
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <table className="hidden md:table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F8F9FE]">
                    <th className="py-3.5 px-6 text-xs font-semibold text-slate-500">Invoice</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500">Item</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-right">Total</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-center">Status</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-right">Waktu</th>
                    <th className="py-3.5 px-6 text-xs font-semibold text-slate-500 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.recentTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#F8F9FE]/70 transition-colors">
                      <td className="py-3.5 px-6 text-xs font-bold text-[#151D3B] tabular-nums">
                        {tx.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500">
                        {tx.items?.slice(0, 2).map((i) => i.product?.name || "?").join(", ") || "-"}
                        {tx.items?.length > 2 && ` +${tx.items.length - 2}`}
                      </td>
                      <td className="py-3.5 px-4 text-sm font-bold text-[#151D3B] text-right tabular-nums">
                        {formatRupiah(tx.total)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {tx.status === "COMPLETED" ? (
                          <span className="inline-flex rounded-full bg-[#E8F8F0] text-[#16A34A] px-2.5 py-1 font-semibold text-xs">
                            Selesai
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-[#FDE8E8] text-[#EF4444] px-2.5 py-1 font-semibold text-xs">
                            Void
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 text-right tabular-nums">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Dialog>
                            <DialogTrigger asChild>
                              <button
                                onClick={() => setSelectedTx(tx)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F5F7FF] text-[#5B5CE6] hover:bg-[#EEF0FF] font-semibold text-xs"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                Detail
                              </button>
                            </DialogTrigger>
                            <DialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B] max-w-md">
                              <DialogHeader>
                                <DialogTitle className="font-bold text-base text-[#151D3B]">
                                  Detail {tx.invoiceNumber}
                                </DialogTitle>
                              </DialogHeader>
                              <div className="space-y-2.5 pt-1 text-xs">
                                {tx.items?.map((item) => (
                                  <div key={item.id} className="flex justify-between">
                                    <span className="font-medium text-[#151D3B]">
                                      {item.product?.name || "?"} x{item.quantity}
                                    </span>
                                    <span className="font-bold tabular-nums">
                                      {formatRupiah(item.subtotal)}
                                    </span>
                                  </div>
                                ))}
                                <div className="border-t border-slate-100 my-2" />
                                <div className="flex justify-between font-bold text-sm text-[#151D3B]">
                                  <span>Total</span>
                                  <span className="text-[#5B5CE6] tabular-nums">
                                    {formatRupiah(tx.total)}
                                  </span>
                                </div>
                                {tx.status === "VOID" && (
                                  <div className="rounded-2xl bg-[#FDE8E8] p-3 text-xs text-[#EF4444] font-semibold">
                                    Alasan Void: {tx.voidReason}
                                  </div>
                                )}
                              </div>
                            </DialogContent>
                          </Dialog>

                          {tx.status === "COMPLETED" && (
                            <button
                              onClick={() => {
                                setSelectedTx(tx);
                                setIsVoidOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FDE8E8] text-[#EF4444] hover:bg-red-100 font-semibold text-xs"
                            >
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                              Void
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>

      {/* Void Dialog */}
      <Dialog open={isVoidOpen} onOpenChange={setIsVoidOpen}>
        <DialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B] max-w-md">
          <DialogHeader>
            <DialogTitle className="font-bold text-lg text-[#151D3B]">Void Transaksi</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <p className="text-xs text-slate-500 leading-relaxed">
              Yakin ingin membatalkan transaksi{" "}
              <span className="font-bold text-[#151D3B]">{selectedTx?.invoiceNumber}</span>? Stok
              produk terkait akan dikembalikan otomatis.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 block">Alasan Pembatalan</label>
              <input
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Contoh: salah input item..."
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <DialogFooter className="gap-2.5 pt-2">
            <button
              onClick={() => setIsVoidOpen(false)}
              className="flex-1 py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              onClick={handleVoid}
              disabled={isVoiding || !voidReason}
              className="flex-1 py-2.5 rounded-2xl bg-[#EF4444] hover:bg-red-600 text-white font-semibold text-xs disabled:opacity-50 cursor-pointer"
            >
              {isVoiding ? "Memproses..." : "Batalkan Transaksi"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
