"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { Plus, Boxes, ArrowDown, ArrowUp, Settings2, Search, ChevronDown, Check } from "lucide-react";
import { formatDateTime, cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

interface Product {
  id: string;
  name: string;
  unit: string;
  stock: number;
  minStock: number;
}

interface StockLog {
  id: string;
  type: string;
  quantity: number;
  note: string | null;
  createdAt: string;
  product: { name: string; unit: string };
}

export default function StockPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [stockLogs, setStockLogs] = useState<StockLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const productBoxRef = useRef<HTMLDivElement>(null);
  const productSearchRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    productId: "",
    type: "IN",
    quantity: "",
    note: "",
  });

  const selectedProduct = products.find((p) => p.id === formData.productId);
  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, productQuery]);

  useEffect(() => {
    if (!productOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (productBoxRef.current && !productBoxRef.current.contains(e.target as Node)) {
        setProductOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [productOpen]);

  useEffect(() => {
    if (productOpen) {
      requestAnimationFrame(() => productSearchRef.current?.focus());
    }
  }, [productOpen]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [productsRes, logsRes] = await Promise.all([
        fetch("/api/products?limit=200"),
        fetch("/api/stock?limit=50"),
      ]);
      const productsData = await productsRes.json();
      const logsData = await logsRes.json();
      setProducts(productsData.products || []);
      setStockLogs(logsData.stockLogs || logsData || []);
    } catch {
      toast.error("Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async () => {
    if (!formData.productId || !formData.quantity) {
      toast.error("Lengkapi form");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: formData.productId,
          type: formData.type,
          quantity: parseFloat(formData.quantity),
          note: formData.note || undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Gagal");
      toast.success("Stok berhasil dicatat");
      setIsDialogOpen(false);
      setProductOpen(false);
      setProductQuery("");
      setFormData({ productId: "", type: "IN", quantity: "", note: "" });
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Gagal mencatat stok");
    } finally {
      setIsSubmitting(false);
    }
  };

  const typeBadge = (type: string) => {
    switch (type) {
      case "IN":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8F0] text-[#16A34A] px-2.5 py-1 font-semibold text-xs">
            <ArrowDown className="h-3 w-3" />
            Masuk
          </span>
        );
      case "OUT":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FDE8E8] text-[#EF4444] px-2.5 py-1 font-semibold text-xs">
            <ArrowUp className="h-3 w-3" />
            Keluar
          </span>
        );
      case "ADJUSTMENT":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF0FF] text-[#5B5CE6] px-2.5 py-1 font-semibold text-xs">
            <Settings2 className="h-3 w-3" />
            Adjust
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center rounded-full bg-slate-100 text-slate-600 px-2.5 py-1 font-semibold text-xs">
            {type}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#151D3B]">
            Mutasi Stok
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Catat barang masuk, keluar, dan penyesuaian stok gudang
          </p>
        </div>

        <Dialog
          open={isDialogOpen}
          onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) {
              setProductOpen(false);
              setProductQuery("");
            }
          }}
        >
          <DialogTrigger asChild>
            <button className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white font-semibold text-xs shadow-md transition-all cursor-pointer">
              <Plus className="h-4 w-4" />
              Catat Stok
            </button>
          </DialogTrigger>
          <DialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B] max-w-md overflow-visible">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-[#151D3B]">
                Catat Mutasi Stok
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">Pilih Produk</label>
                <div className="relative" ref={productBoxRef}>
                  <button
                    type="button"
                    onClick={() => setProductOpen((v) => !v)}
                    className="flex h-10 w-full items-center justify-between rounded-2xl border border-slate-200 bg-[#F8F9FE] px-3.5 text-left text-xs font-medium text-[#151D3B] hover:bg-white cursor-pointer"
                  >
                    <span className={cn("truncate", !selectedProduct && "text-slate-400")}>
                      {selectedProduct
                        ? `${selectedProduct.name} (Stok: ${selectedProduct.stock} ${selectedProduct.unit})`
                        : "Pilih produk..."}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-slate-400 transition-transform",
                        productOpen && "rotate-180"
                      )}
                    />
                  </button>

                  {productOpen && (
                    <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
                      <div className="relative border-b border-slate-100 p-2">
                        <Search className="pointer-events-none absolute left-4.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          ref={productSearchRef}
                          value={productQuery}
                          onChange={(e) => setProductQuery(e.target.value)}
                          placeholder="Cari nama produk..."
                          className="h-9 w-full rounded-xl bg-[#F8F9FE] pl-8 pr-2 text-xs font-medium text-[#151D3B] focus:outline-none"
                        />
                      </div>
                      <div className="max-h-48 overflow-y-auto p-1">
                        {filteredProducts.length === 0 ? (
                          <p className="px-3 py-4 text-center text-xs text-slate-400">
                            Produk tidak ditemukan
                          </p>
                        ) : (
                          filteredProducts.map((p) => {
                            const active = formData.productId === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setFormData({ ...formData, productId: p.id });
                                  setProductOpen(false);
                                  setProductQuery("");
                                }}
                                className={cn(
                                  "flex w-full items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-[#F5F7FF] cursor-pointer",
                                  active && "bg-[#EEF0FF] text-[#5B5CE6] font-semibold"
                                )}
                              >
                                <span className="truncate">
                                  {p.name}{" "}
                                  <span className="text-slate-400 font-normal">
                                    ({p.stock} {p.unit})
                                  </span>
                                </span>
                                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">Tipe Pencatatan</label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger className="w-full h-10 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B]">
                    <SelectValue placeholder="Pilih tipe..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border border-slate-200 bg-white shadow-lg">
                    <SelectItem value="IN" className="text-xs rounded-xl">Stok Masuk</SelectItem>
                    <SelectItem value="OUT" className="text-xs rounded-xl">Stok Keluar</SelectItem>
                    <SelectItem value="ADJUSTMENT" className="text-xs rounded-xl">
                      Penyesuaian (Adjustment)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">Jumlah</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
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
                  placeholder="Contoh: restock supplier, barang rusak..."
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <DialogFooter className="gap-2.5 pt-2">
              <button
                onClick={() => setIsDialogOpen(false)}
                className="flex-1 py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? "Menyimpan..." : "Simpan Catatan"}
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stock Logs Card */}
      <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
        <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-sm text-[#151D3B]">Riwayat Mutasi Stok</h2>
          <span className="text-xs text-slate-400">{stockLogs.length} catatan terbaru</span>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-12 rounded-2xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : stockLogs.length === 0 ? (
            <div className="text-center py-16 px-6">
              <Boxes className="h-12 w-12 mx-auto text-slate-300 mb-3" />
              <p className="text-sm font-bold text-slate-500">Belum ada riwayat stok</p>
              <p className="text-xs text-slate-400 mt-1">
                Klik &ldquo;Catat Stok&rdquo; untuk menginput mutasi barang
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 p-4 md:hidden">
                {stockLogs.map((log) => (
                  <div key={log.id} className="rounded-2xl bg-[#F8F9FE] p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-sm text-[#151D3B]">{log.product.name}</p>
                      {typeBadge(log.type)}
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-400">Jumlah</span>
                      <span className="font-bold text-[#151D3B] tabular-nums">
                        {log.quantity} {log.product.unit}
                      </span>
                    </div>
                    {log.note && (
                      <p className="text-xs text-slate-500 bg-white rounded-xl p-2.5">
                        {log.note}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400 text-right">
                      {formatDateTime(log.createdAt)}
                    </p>
                  </div>
                ))}
              </div>

              <table className="hidden md:table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F8F9FE]">
                    <th className="py-3.5 px-6 text-xs font-semibold text-slate-500">Produk</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500">Tipe</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-right">Jumlah</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500">Catatan</th>
                    <th className="py-3.5 px-6 text-xs font-semibold text-slate-500 text-right">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F8F9FE]/70 transition-colors">
                      <td className="py-3.5 px-6 text-sm font-semibold text-[#151D3B]">
                        {log.product.name}
                      </td>
                      <td className="py-3.5 px-4">{typeBadge(log.type)}</td>
                      <td className="py-3.5 px-4 text-sm font-bold text-[#151D3B] text-right tabular-nums">
                        {log.quantity} {log.product.unit}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500">{log.note || "—"}</td>
                      <td className="py-3.5 px-6 text-xs text-slate-400 text-right tabular-nums">
                        {formatDateTime(log.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
