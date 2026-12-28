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
import { Plus, Wallet, Search, CheckCircle2, Clock, AlertCircle } from "lucide-react";

interface Debt {
  id: string;
  customerName: string;
  customerPhone: string | null;
  amount: number;
  paidAmount: number;
  status: string;
  note: string | null;
  createdAt: string;
  transaction: { invoiceNumber: string } | null;
}

export default function BonPage() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [payingDebt, setPayingDebt] = useState<Debt | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [formData, setFormData] = useState({
    customerName: "",
    customerPhone: "",
    amount: "",
    note: "",
  });
  const [paymentAmount, setPaymentAmount] = useState("");

  const fetchDebts = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/debts");
      const data = await res.json();
      setDebts(data.debts || []);
    } catch {
      toast.error("Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDebts();
  }, []);

  const filteredDebts = debts.filter((d) => {
    const matchSearch = d.customerName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || d.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalPiutang = debts.reduce((s, d) => s + Number(d.amount), 0);
  const totalPaid = debts.reduce((s, d) => s + Number(d.paidAmount || 0), 0);
  const totalOutstanding = debts
    .filter((d) => d.status !== "PAID")
    .reduce((sum, d) => sum + (Number(d.amount) - Number(d.paidAmount || 0)), 0);

  const handleAdd = async () => {
    if (!formData.customerName || !formData.amount) {
      toast.error("Nama pelanggan dan jumlah wajib diisi");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/debts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: formData.customerName,
          customerPhone: formData.customerPhone || undefined,
          amount: parseFloat(formData.amount),
          note: formData.note || undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Gagal");
      toast.success("Bon berhasil dicatat");
      setIsAddOpen(false);
      setFormData({ customerName: "", customerPhone: "", amount: "", note: "" });
      fetchDebts();
    } catch (err: any) {
      toast.error(err.message || "Gagal mencatat bon");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePay = async () => {
    if (!payingDebt || !paymentAmount) return;
    setIsPaying(true);
    try {
      const res = await fetch(`/api/debts/${payingDebt.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: parseFloat(paymentAmount) }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Gagal bayar");
      toast.success("Pembayaran berhasil");
      setIsPayOpen(false);
      setPaymentAmount("");
      setPayingDebt(null);
      fetchDebts();
    } catch (err: any) {
      toast.error(err.message || "Gagal");
    } finally {
      setIsPaying(false);
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "UNPAID":
        return (
          <span className="inline-flex items-center rounded-full bg-[#FDE8E8] text-[#EF4444] px-2.5 py-1 font-semibold text-xs">
            Belum Dibayar
          </span>
        );
      case "PARTIAL":
        return (
          <span className="inline-flex items-center rounded-full bg-[#FEF5E7] text-[#D97706] px-2.5 py-1 font-semibold text-xs">
            Angsuran
          </span>
        );
      case "PAID":
        return (
          <span className="inline-flex items-center rounded-full bg-[#E8F8F0] text-[#16A34A] px-2.5 py-1 font-semibold text-xs">
            Lunas
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center rounded-full bg-slate-100 text-slate-600 px-2.5 py-1 font-semibold text-xs">
            {status}
          </span>
        );
    }
  };

  const statusTabs = [
    { id: "all", label: "Semua" },
    { id: "UNPAID", label: "Belum Bayar" },
    { id: "PARTIAL", label: "Angsuran" },
    { id: "PAID", label: "Lunas" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#151D3B]">
            Bon & Utang
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Pantau piutang pelanggan dan catat pembayaran angsuran
          </p>
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <button className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white font-semibold text-xs shadow-md transition-all">
              <Plus className="h-4 w-4" />
              Catat Bon Baru
            </button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B] max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-[#151D3B]">Catat Bon Baru</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">
                  Nama Pelanggan *
                </label>
                <input
                  value={formData.customerName}
                  onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  placeholder="Nama pelanggan..."
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">
                  No. HP (Opsional)
                </label>
                <input
                  value={formData.customerPhone}
                  onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                  placeholder="08123456789"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">
                  Jumlah Utang *
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-bold tabular-nums text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">
                  Catatan (Opsional)
                </label>
                <input
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  placeholder="Contoh: bon beras 5kg..."
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <DialogFooter className="gap-2.5 pt-2">
              <button
                onClick={() => setIsAddOpen(false)}
                className="flex-1 py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleAdd}
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? "Menyimpan..." : "Simpan"}
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-white p-5 border border-slate-200/70 shadow-[0_4px_20px_-4px_rgba(91,92,230,0.06)] flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#5B5CE6]">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Piutang</p>
            <p className="text-lg font-extrabold text-[#151D3B] tabular-nums mt-0.5">
              {formatRupiah(totalPiutang)}
            </p>
          </div>
        </div>

        <div className="rounded-3xl bg-white p-5 border border-slate-200/70 shadow-[0_4px_20px_-4px_rgba(91,92,230,0.06)] flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E8F8F0] text-[#16A34A]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Sudah Dibayar</p>
            <p className="text-lg font-extrabold text-[#16A34A] tabular-nums mt-0.5">
              {formatRupiah(totalPaid)}
            </p>
          </div>
        </div>

        <div className="rounded-3xl bg-white p-5 border border-slate-200/70 shadow-[0_4px_20px_-4px_rgba(91,92,230,0.06)] flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FDE8E8] text-[#EF4444]">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Sisa Belum Dibayar</p>
            <p className="text-lg font-extrabold text-[#EF4444] tabular-nums mt-0.5">
              {formatRupiah(totalOutstanding)}
            </p>
          </div>
        </div>
      </div>

      {/* Main List Card (inspired by Image 1's "My Tasks" pill tabs + list) */}
      <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Cari nama pelanggan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full pl-10 pr-4 rounded-2xl bg-[#F8F9FE] border border-slate-200/80 text-xs font-medium text-[#151D3B] placeholder:text-slate-400 focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                  statusFilter === tab.id
                    ? "bg-[#5B5CE6] text-white shadow-sm"
                    : "bg-[#F5F7FF] text-slate-600 hover:bg-[#EEF0FF]"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-14 rounded-2xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : filteredDebts.length === 0 ? (
            <div className="text-center py-16 px-6">
              <Clock className="h-12 w-12 mx-auto text-slate-300 mb-3" />
              <p className="text-sm font-bold text-slate-500">
                {debts.length === 0 ? "Belum ada catatan bon" : "Tidak ada bon yang cocok"}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 p-4 md:hidden">
                {filteredDebts.map((debt) => {
                  const remaining = Number(debt.amount) - Number(debt.paidAmount || 0);
                  return (
                    <div key={debt.id} className="rounded-2xl bg-[#F8F9FE] p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm text-[#151D3B]">{debt.customerName}</p>
                          <p className="text-xs text-slate-500">{debt.customerPhone || "Tanpa No. HP"}</p>
                        </div>
                        {statusBadge(debt.status)}
                      </div>
                      <div className="grid grid-cols-3 gap-2 py-2.5 px-3 rounded-xl bg-white text-center">
                        <div>
                          <p className="text-[10px] text-slate-500">Total</p>
                          <p className="text-xs font-semibold text-slate-700 tabular-nums">
                            {formatRupiah(Number(debt.amount))}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500">Dibayar</p>
                          <p className="text-xs font-semibold text-[#16A34A] tabular-nums">
                            {formatRupiah(Number(debt.paidAmount || 0))}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500">Sisa</p>
                          <p
                            className={cn(
                              "text-xs font-bold tabular-nums",
                              remaining > 0 ? "text-[#EF4444]" : "text-[#16A34A]"
                            )}
                          >
                            {formatRupiah(remaining)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          {formatDateTime(debt.createdAt)}
                        </span>
                        {debt.status !== "PAID" && (
                          <button
                            onClick={() => {
                              setPayingDebt(debt);
                              setPaymentAmount("");
                              setIsPayOpen(true);
                            }}
                            className="min-h-[44px] px-5 py-2 rounded-full bg-[#5B5CE6] text-white font-semibold text-xs"
                          >
                            Bayar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <table className="hidden md:table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F8F9FE]">
                    <th className="py-3.5 px-6 text-xs font-semibold text-slate-500">Pelanggan</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-right">Total Utang</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-right">Dibayar</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-right">Sisa</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500">Status</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-right">Tanggal</th>
                    <th className="py-3.5 px-6 text-xs font-semibold text-slate-500 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDebts.map((debt) => {
                    const remaining = Number(debt.amount) - Number(debt.paidAmount || 0);
                    return (
                      <tr key={debt.id} className="hover:bg-[#F8F9FE]/70 transition-colors">
                        <td className="py-3.5 px-6">
                          <p className="font-semibold text-sm text-[#151D3B]">{debt.customerName}</p>
                          <p className="text-xs text-slate-500">
                            {debt.customerPhone || debt.transaction?.invoiceNumber || "-"}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-slate-600 text-right tabular-nums">
                          {formatRupiah(Number(debt.amount))}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-[#16A34A] text-right tabular-nums">
                          {formatRupiah(Number(debt.paidAmount || 0))}
                        </td>
                        <td className="py-3.5 px-4 text-sm font-bold text-right tabular-nums">
                          <span className={remaining > 0 ? "text-[#EF4444]" : "text-[#16A34A]"}>
                            {formatRupiah(remaining)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">{statusBadge(debt.status)}</td>
                        <td className="py-3.5 px-4 text-xs text-slate-500 text-right tabular-nums">
                          {formatDateTime(debt.createdAt)}
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          {debt.status !== "PAID" && (
                            <button
                              onClick={() => {
                                setPayingDebt(debt);
                                setPaymentAmount("");
                                setIsPayOpen(true);
                              }}
                              className="px-4 py-1.5 rounded-full bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs transition-colors cursor-pointer"
                            >
                              Bayar
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>

      {/* Pay Debt Dialog */}
      <Dialog open={isPayOpen} onOpenChange={setIsPayOpen}>
        <DialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#151D3B]">
              Bayar Angsuran Utang
            </DialogTitle>
          </DialogHeader>
          {payingDebt && (
            <div className="space-y-4 pt-1">
              <div className="rounded-2xl bg-[#F5F7FF] p-4 space-y-2">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Pelanggan</span>
                  <span className="font-bold text-[#151D3B]">{payingDebt.customerName}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Sisa Tagihan</span>
                  <span className="font-bold text-[#EF4444] tabular-nums">
                    {formatRupiah(Number(payingDebt.amount) - Number(payingDebt.paidAmount || 0))}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">
                  Jumlah Pembayaran
                </label>
                <input
                  type="number"
                  min="0"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-sm font-bold tabular-nums text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                  autoFocus
                />
              </div>

              {paymentAmount && (
                <div className="flex justify-between text-xs font-semibold text-slate-600 pt-1">
                  <span>Sisa Setelah Bayar</span>
                  <span className="font-bold text-[#5B5CE6] tabular-nums">
                    {formatRupiah(
                      Math.max(
                        0,
                        Number(payingDebt.amount) -
                          Number(payingDebt.paidAmount || 0) -
                          parseFloat(paymentAmount)
                      )
                    )}
                  </span>
                </div>
              )}
            </div>
          )}
          <DialogFooter className="gap-2.5 pt-2">
            <button
              onClick={() => setIsPayOpen(false)}
              className="flex-1 py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              onClick={handlePay}
              disabled={isPaying || !paymentAmount}
              className="flex-1 py-2.5 rounded-2xl bg-[#16A34A] hover:bg-emerald-600 text-white font-semibold text-xs disabled:opacity-50 cursor-pointer"
            >
              {isPaying ? "Memproses..." : "Bayar Sekarang"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
