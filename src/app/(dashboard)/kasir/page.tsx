"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Printer,
  X,
  Coffee,
  Pizza,
  Cookie,
  ShoppingBag,
  Box,
  Activity,
  MapPin,
  ChevronRight,
  ChevronLeft,
  CreditCard,
  Tag,
  Camera,
  Smartphone,
  ScanBarcode,
} from "lucide-react";
import { formatRupiah, cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useHardwareScanner } from "@/hooks/useHardwareScanner";
import { WebcamScannerModal } from "@/components/scanner/WebcamScannerModal";
import { MobileScannerModal } from "@/components/scanner/MobileScannerModal";
import { playScanSuccessBeep, playScanErrorBeep } from "@/lib/scanner/beep";

interface Product {
  id: string;
  name: string;
  barcode?: string | null;
  unit: string;
  sellPrice: number;
  stock: number;
  minStock: number;
  category: { name: string };
  imageUrl?: string | null;
}

interface PrinterSettings {
  storeName: string;
  storeAddress?: string | null;
  storePhone?: string | null;
  receiptFooter: string;
  printerMode: "browser" | "cups" | "network";
  printerPaperWidth: number;
  autoPrintReceipt: boolean;
}

interface CartItem {
  productId: string;
  name: string;
  unit: string;
  sellPrice: number;
  quantity: number;
  discount: number;
  subtotal: number;
  imageUrl?: string | null;
  categoryName?: string;
}

interface TransactionResult {
  id: string;
  invoiceNumber: string;
  subtotal: number;
  discount: number;
  total: number;
  paidAmount: number;
  changeAmount: number;
  createdAt: string;
}

const getSoftBg = (categoryName: string) => {
  const name = categoryName.toLowerCase();
  if (name.includes("makan")) return "bg-[#FDF3E7]";
  if (name.includes("minum")) return "bg-[#EEF4FF]";
  if (name.includes("snack") || name.includes("cemil")) return "bg-[#FEF7E0]";
  if (name.includes("kebutuhan") || name.includes("sembako")) return "bg-[#ECF8F2]";
  if (name.includes("obat") || name.includes("sehat")) return "bg-[#F3EEFF]";
  return "bg-[#F4EFEA]";
};

const getProductIcon = (categoryName: string, sizeClass = "h-7 w-7") => {
  const name = categoryName.toLowerCase();
  if (name.includes("minum")) return <Coffee className={cn(sizeClass, "text-[#5B5CE6]")} />;
  if (name.includes("makan")) return <Pizza className={cn(sizeClass, "text-amber-600")} />;
  if (name.includes("snack") || name.includes("cemil"))
    return <Cookie className={cn(sizeClass, "text-amber-500")} />;
  if (name.includes("kebutuhan") || name.includes("sembako"))
    return <ShoppingBag className={cn(sizeClass, "text-emerald-600")} />;
  if (name.includes("obat") || name.includes("sehat"))
    return <Activity className={cn(sizeClass, "text-purple-600")} />;
  return <Box className={cn(sizeClass, "text-slate-500")} />;
};

export default function KasirPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [storeName, setStoreName] = useState("KasirQu Store");
  const [printerSettings, setPrinterSettings] = useState<PrinterSettings>({
    storeName: "KasirQu Store",
    storeAddress: "",
    storePhone: "",
    receiptFooter: "Terima kasih telah berbelanja",
    printerMode: "browser",
    printerPaperWidth: 58,
    autoPrintReceipt: false,
  });
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [transaction, setTransaction] = useState<TransactionResult | null>(null);
  const [receiptItems, setReceiptItems] = useState<CartItem[]>([]);
  const [paidAmount, setPaidAmount] = useState("");
  const [discount, setDiscount] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [createDebt, setCreateDebt] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [isWebcamOpen, setIsWebcamOpen] = useState(false);
  const [isMobileScannerOpen, setIsMobileScannerOpen] = useState(false);
  const [scannerSessionId, setScannerSessionId] = useState<string | null>(null);
  const [lastScannedLabel, setLastScannedLabel] = useState<string | null>(null);
  const [mobileConnected, setMobileConnected] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  useEffect(() => {
    Promise.all([
      fetch("/api/products?limit=500").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()).catch(() => null),
    ])
      .then(([productsData, categoriesData, settingsData]) => {
        setProducts(productsData.products || []);
        setCategories(categoriesData.categories || categoriesData || []);
        if (settingsData?.storeName) {
          setStoreName(settingsData.storeName);
          setPrinterSettings({
            storeName: settingsData.storeName || "KasirQu Store",
            storeAddress: settingsData.storeAddress || "",
            storePhone: settingsData.storePhone || "",
            receiptFooter: settingsData.receiptFooter || "Terima kasih telah berbelanja",
            printerMode: settingsData.printerMode || "browser",
            printerPaperWidth: Number(settingsData.printerPaperWidth || 58),
            autoPrintReceipt: Boolean(settingsData.autoPrintReceipt),
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsPaymentOpen(false);
        setIsReceiptOpen(false);
        setMobileCartOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "F9") {
        e.preventDefault();
        if (cart.length > 0) setIsPaymentOpen(true);
      }
      if (e.key === "F7") {
        e.preventDefault();
        if (transaction) handlePrint();
        else toast.error("Belum ada transaksi selesai untuk dicetak");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cart, transaction]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter]);

  const filteredProducts = products.filter((p) => {
    const q = search.toLowerCase();
    const matchSearch =
      p.name.toLowerCase().includes(q) ||
      Boolean(p.barcode && p.barcode.toLowerCase().includes(q));
    const matchCategory = categoryFilter === "all" || p.category.name === categoryFilter;
    return matchSearch && matchCategory;
  });

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage) || 1;
  const indexOfLastProduct = currentPage * itemsPerPage;
  const indexOfFirstProduct = indexOfLastProduct - itemsPerPage;
  const currentProducts = filteredProducts.slice(indexOfFirstProduct, indexOfLastProduct);

  const addToCart = useCallback((product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.stock) {
          toast.error(`Stok ${product.name} tidak cukup`);
          return prev;
        }
        return prev.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                subtotal: (item.quantity + 1) * item.sellPrice - item.discount,
              }
            : item
        );
      }
      if (product.stock < 1) {
        toast.error(`Stok ${product.name} habis`);
        return prev;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unit: product.unit,
          sellPrice: Number(product.sellPrice),
          quantity: 1,
          discount: 0,
          subtotal: Number(product.sellPrice),
          imageUrl: product.imageUrl,
          categoryName: product.category?.name,
        },
      ];
    });
  }, []);

  const updateQuantity = (productId: string, newQty: number) => {
    if (newQty <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    const product = products.find((p) => p.id === productId);
    if (product && newQty > product.stock) {
      toast.error(`Stok ${product.name} tidak cukup`);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: newQty, subtotal: newQty * item.sellPrice - item.discount }
          : item
      )
    );
  };

  const updateDiscount = (productId: string, disc: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, discount: disc, subtotal: Math.max(0, item.quantity * item.sellPrice - disc) }
          : item
      )
    );
  };

  const removeItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const totalDiscount = parseFloat(discount || "0");
  const total = Math.max(0, subtotal - totalDiscount);
  const paid = parseFloat(paidAmount || "0");
  const change = paid - total;

  const handlePayment = async () => {
    if (cart.length === 0) return;
    if (!createDebt && (!paidAmount || paid < total)) {
      toast.error("Uang diterima kurang");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            discount: item.discount,
          })),
          discount: totalDiscount,
          paidAmount: paid,
          customerName: customerName || undefined,
          createDebt: createDebt && !customerName ? false : createDebt,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Gagal");
      const data = await res.json();
      setTransaction(data);
      setReceiptItems([...cart]);
      setIsPaymentOpen(false);
      setIsReceiptOpen(true);
      setMobileCartOpen(false);
      setCart([]);
      setPaidAmount("");
      setDiscount("");
      setCustomerName("");
      setCreateDebt(false);

      const productsRes = await fetch("/api/products?limit=500");
      const productsData = await productsRes.json();
      setProducts(productsData.products || []);
      toast.success(`Transaksi ${data.invoiceNumber} berhasil`);
      if (printerSettings.autoPrintReceipt) {
        void handlePrint(data);
      }
    } catch (err: any) {
      toast.error(err.message || "Transaksi gagal");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBarcodeScanned = useCallback(
    async (rawCode: string, source: "usb" | "webcam" | "mobile") => {
      const code = rawCode.trim();
      if (!code) return;

      let matched = products.find((p) => p.barcode === code);
      if (!matched) {
        try {
          const res = await fetch(`/api/products?barcode=${encodeURIComponent(code)}`);
          if (res.ok) {
            const data = await res.json();
            matched = data.product || data.products?.[0];
          }
        } catch {
          // ignore network error
        }
      }

      if (matched) {
        addToCart(matched);
        playScanSuccessBeep();
        const label = `✓ ${matched.name} (${formatRupiah(matched.sellPrice)})`;
        setLastScannedLabel(label);
        const srcTag = source === "mobile" ? "HP" : source === "webcam" ? "Webcam" : "USB";
        toast.success(`[${srcTag}] +1 ${matched.name}`);
      } else {
        playScanErrorBeep();
        setLastScannedLabel(`✗ Barcode ${code} tidak ditemukan`);
        toast.error(`Barcode ${code} belum terdaftar di Produk`);
      }
    },
    [products, addToCart]
  );

  useHardwareScanner({
    onScan: (code) => {
      void handleBarcodeScanned(code, "usb");
    },
    enabled: !isPaymentOpen,
  });

  useEffect(() => {
    fetch("/api/scanner/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.sessionId) {
          setScannerSessionId(data.sessionId);
          setMobileConnected(Boolean(data.status?.mobileConnected));
        }
      })
      .catch(() => null);
  }, []);

  const handleBarcodeScannedRef = useRef(handleBarcodeScanned);
  useEffect(() => {
    handleBarcodeScannedRef.current = handleBarcodeScanned;
  }, [handleBarcodeScanned]);

  useEffect(() => {
    if (!scannerSessionId) return;
    const es = new EventSource(`/api/scanner/stream?session=${encodeURIComponent(scannerSessionId)}`);
    es.addEventListener("connected", (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data);
        setMobileConnected(Boolean(data?.mobileConnected));
      } catch {
        // ignore
      }
    });
    es.addEventListener("scan", (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data);
        if (data?.barcode) {
          setMobileConnected(true);
          void handleBarcodeScannedRef.current(String(data.barcode), "mobile");
        }
      } catch {
        // ignore
      }
    });
    return () => {
      es.close();
    };
  }, [scannerSessionId]);

  const handlePrint = async (tx?: TransactionResult) => {
    const targetTx = tx || transaction;
    if (
      targetTx &&
      (printerSettings.printerMode === "cups" || printerSettings.printerMode === "network")
    ) {
      try {
        const res = await fetch("/api/printer/print", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transactionId: targetTx.id }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal mencetak");
        if (data.useBrowserPrint) {
          window.print();
          return;
        }
        toast.success(data.message || "Struk berhasil dicetak ke printer thermal");
      } catch (err: any) {
        toast.error(`${err.message || "Printer thermal gagal"}: membuka cetak browser`);
        window.print();
      }
      return;
    }
    window.print();
  };

  const quickCashAmounts = [total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, 100000].filter(
    (v, i, arr) => v >= total && arr.indexOf(v) === i
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#5B5CE6] shadow-md border border-slate-200/70">
          Memuat katalog kasir...
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col xl:flex-row gap-6 h-auto xl:h-[calc(100dvh-4.5rem)] overflow-visible xl:overflow-hidden pb-36 md:pb-24 xl:pb-0">
      {/* Left: Product Catalog */}
      <div className="flex-1 flex flex-col gap-4 min-w-0">
        {/* Top Search Bar + Scanner Toolbar */}
        <div className="flex flex-col lg:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4.5 w-4.5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              ref={searchRef}
              type="text"
              aria-label="Cari produk atau scan barcode"
              placeholder="Cari produk atau scan barcode... (Ctrl+K)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-[44px] pl-11 pr-4 py-3 rounded-2xl bg-white border border-slate-200/80 text-sm font-medium text-[#151D3B] placeholder:text-slate-400 shadow-[0_4px_16px_-4px_rgba(91,92,230,0.06)] focus:border-[#5B5CE6] focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10 transition-all"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsWebcamOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white border border-slate-200/80 text-xs font-semibold text-[#151D3B] hover:bg-[#EEF0FF] hover:text-[#5B5CE6] hover:border-[#5B5CE6]/30 shadow-[0_4px_16px_-4px_rgba(91,92,230,0.06)] transition-all whitespace-nowrap"
            >
              <Camera className="h-4 w-4 text-[#5B5CE6]" aria-hidden="true" />
              Webcam
            </button>
            <button
              type="button"
              onClick={() => setIsMobileScannerOpen(true)}
              className="relative inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white border border-slate-200/80 text-xs font-semibold text-[#151D3B] hover:bg-[#EEF0FF] hover:text-[#5B5CE6] hover:border-[#5B5CE6]/30 shadow-[0_4px_16px_-4px_rgba(91,92,230,0.06)] transition-all whitespace-nowrap"
            >
              <Smartphone className="h-4 w-4 text-[#5B5CE6]" aria-hidden="true" />
              Scan HP
              {mobileConnected && (
                <span className="h-2 w-2 rounded-full bg-emerald-500" title="HP Terhubung" aria-label="HP Terhubung" />
              )}
            </button>
            <span
              className="hidden 2xl:inline-flex min-h-[44px] items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#ECF8F2] text-emerald-700 text-[11px] font-semibold whitespace-nowrap"
              title="USB / Bluetooth HID Scanner siap digunakan"
            >
              <ScanBarcode className="h-3.5 w-3.5" aria-hidden="true" />
              USB Siap
            </span>
          </div>
        </div>

        {/* Category Pill Chips */}
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            onClick={() => setCategoryFilter("all")}
            className={cn(
              "min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap",
              categoryFilter === "all"
                ? "bg-[#5B5CE6] text-white shadow-[0_6px_16px_-4px_rgba(91,92,230,0.45)]"
                : "bg-white text-slate-600 border border-slate-200/80 hover:bg-[#EEF0FF] hover:text-[#5B5CE6]"
            )}
          >
            Semua
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.name)}
              className={cn(
                "min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap",
                categoryFilter === cat.name
                  ? "bg-[#5B5CE6] text-white shadow-[0_6px_16px_-4px_rgba(91,92,230,0.45)]"
                  : "bg-white text-slate-600 border border-slate-200/80 hover:bg-[#EEF0FF] hover:text-[#5B5CE6]"
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto pr-1">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {currentProducts.map((product) => {
              const softBg = getSoftBg(product.category?.name || "");
              const isLowStock = product.stock <= Number(product.minStock || 5);
              const isOut = product.stock <= 0;
              const inCartQty = cart.find((c) => c.productId === product.id)?.quantity || 0;

              return (
                <button
                  key={product.id}
                  onClick={() => addToCart(product)}
                  disabled={isOut}
                  className={cn(
                    "group relative flex flex-col rounded-3xl bg-white p-3 text-left border border-slate-200/70 shadow-[0_4px_20px_-6px_rgba(21,29,59,0.07)] transition-all select-none",
                    isOut
                      ? "opacity-55 cursor-not-allowed"
                      : "cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-8px_rgba(91,92,230,0.16)] hover:border-[#5B5CE6]/30 active:scale-[0.98]"
                  )}
                >
                  {/* In-cart badge */}
                  {inCartQty > 0 && (
                    <span className="absolute top-4.5 right-4.5 z-10 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#5B5CE6] px-1.5 text-[11px] font-bold text-white shadow-md">
                      {inCartQty}
                    </span>
                  )}

                  {/* Warm-neutral rounded thumbnail (inspired by Image 2) */}
                  <div
                    className={cn(
                      "h-28 w-full rounded-2xl overflow-hidden flex items-center justify-center shrink-0 mb-3",
                      product.imageUrl ? "bg-[#F4EFEA]" : softBg
                    )}
                  >
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        width={200}
                        height={112}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      getProductIcon(product.category?.name || "", "h-9 w-9")
                    )}
                  </div>

                  {/* Product Info */}
                  <div className="flex-1 flex flex-col justify-between px-0.5">
                    <div>
                      <p className="font-semibold text-xs sm:text-[13px] text-[#151D3B] line-clamp-2 leading-snug">
                        {product.name}
                      </p>
                      <p
                        className={cn(
                          "text-[11px] font-medium mt-1",
                          isOut
                            ? "text-[#EF4444]"
                            : isLowStock
                              ? "text-amber-700"
                              : "text-slate-500"
                        )}
                      >
                        {isOut ? "Stok habis" : `${product.stock} ${product.unit}`}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
                      <span className="font-extrabold text-xs sm:text-sm text-[#151D3B] tabular-nums">
                        {formatRupiah(product.sellPrice)}
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F7FF] text-[#5B5CE6] group-hover:bg-[#5B5CE6] group-hover:text-white transition-colors">
                        <Plus className="h-3.5 w-3.5 stroke-[2.5px]" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
            {filteredProducts.length === 0 && (
              <div className="col-span-full rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <p className="text-sm font-semibold text-slate-500">Produk tidak ditemukan</p>
                <p className="text-xs text-slate-400 mt-1">Coba kata kunci atau kategori lain</p>
              </div>
            )}
          </div>
        </div>

        {/* Clean Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-2.5 border border-slate-200/70 shadow-2xs">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#F5F7FF] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Prev
            </button>
            <div className="flex gap-1.5">
              {Array.from({ length: totalPages }).map((_, i) => {
                const pageNum = i + 1;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={cn(
                      "min-h-[40px] min-w-[40px] rounded-full text-xs font-bold transition-all",
                      currentPage === pageNum
                        ? "bg-[#5B5CE6] text-white shadow-sm"
                        : "text-slate-600 hover:bg-[#F5F7FF]"
                    )}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#F5F7FF] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Mobile/Tablet Floating Cart Pill */}
      {cart.length > 0 && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5 left-4 md:left-[268px] right-4 md:right-6 z-30 xl:hidden">
          <button
            onClick={() => setMobileCartOpen(true)}
            className="w-full min-h-[48px] flex items-center justify-between px-5 py-3.5 rounded-2xl bg-[#111827] text-white font-semibold text-sm shadow-[0_12px_28px_-6px_rgba(17,24,39,0.5)] active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#5B5CE6] px-1.5 text-xs font-bold">
                {totalItems}
              </span>
              <span>Keranjang</span>
            </div>
            <span className="font-bold tabular-nums">{formatRupiah(total)}</span>
          </button>
        </div>
      )}

      {/* Mobile Cart Backdrop */}
      {mobileCartOpen && (
        <div
          className="fixed inset-0 z-45 bg-[#151D3B]/45 backdrop-blur-xs xl:hidden"
          onClick={() => setMobileCartOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Right: Cart Panel */}
      <div
        className={cn(
          "w-full xl:w-[410px] flex flex-col bg-[#F8F8FA] xl:bg-white rounded-t-[32px] xl:rounded-[30px] border border-slate-200/80 shadow-[0_12px_40px_-10px_rgba(21,29,59,0.12)] h-[86dvh] pb-[env(safe-area-inset-bottom)] xl:pb-0 xl:h-full overflow-hidden transition-transform duration-200",
          "fixed inset-x-0 bottom-0 z-50 xl:static xl:z-auto",
          mobileCartOpen ? "translate-y-0" : "translate-y-full xl:translate-y-0"
        )}
      >
        {/* Cart Header */}
        <div className="px-6 pt-5 pb-3 flex items-center justify-between shrink-0 bg-white">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-xl font-bold tracking-tight text-[#111827]">Keranjang</h2>
            <span className="text-sm font-medium text-slate-500">
              {totalItems} item
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {cart.length > 0 && (
              <button
                onClick={() => setCart([])}
                title="Kosongkan keranjang"
                className="min-h-[36px] px-2.5 py-1 rounded-full text-xs font-semibold text-slate-500 hover:bg-[#FDE8E8] hover:text-[#EF4444] transition-colors"
              >
                Hapus semua
              </button>
            )}
            <button
              onClick={() => setMobileCartOpen(false)}
              className="xl:hidden flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              aria-label="Tutup keranjang"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Store Location Pill (inspired by "Nikolskaya 24" pill in Image 2) */}
        <div className="px-5 pb-3 bg-white">
          <div className="flex items-center gap-2.5 rounded-2xl bg-[#F6F6F9] px-4 py-2.5 text-sm font-medium text-[#151D3B]">
            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
            <span className="truncate">{storeName}</span>
            <span className="ml-auto text-[11px] font-semibold text-[#5B5CE6] bg-[#EEF0FF] px-2 py-0.5 rounded-full">
              Kasir Aktif
            </span>
          </div>
        </div>

        {/* Cart Items List (Image 2 style cards + soft coral delete block) */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3 bg-[#F7F7FA]">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 rounded-3xl bg-white/80 border border-dashed border-slate-200">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#5B5CE6] mb-3">
                <ShoppingCart className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-[#151D3B]">Keranjang masih kosong</p>
              <p className="text-xs text-slate-400 mt-1 max-w-[200px]">
                Pilih produk di katalog untuk mulai menambahkan pesanan
              </p>
            </div>
          ) : (
            cart.map((item) => {
              const originalLineTotal = item.sellPrice * item.quantity;
              return (
                <div key={item.productId} className="flex items-stretch gap-2">
                  {/* Main White Item Card */}
                  <div className="flex-1 min-w-0 rounded-2xl bg-white p-3 shadow-[0_2px_12px_-4px_rgba(17,24,39,0.06)] border border-slate-100">
                    <div className="flex gap-3">
                      {/* Rounded Square Thumbnail */}
                      <div
                        className={cn(
                          "h-14 w-14 sm:h-16 sm:w-16 rounded-xl overflow-hidden shrink-0 flex items-center justify-center",
                          item.imageUrl ? "bg-[#F4EFEA]" : getSoftBg(item.categoryName || "")
                        )}
                      >
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            width={64}
                            height={64}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getProductIcon(item.categoryName || "", "h-6 w-6")
                        )}
                      </div>

                      {/* Title, Unit, Stepper & Price */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-xs sm:text-[13px] text-[#111827] leading-snug line-clamp-2">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {formatRupiah(item.sellPrice)} / {item.unit}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-bold text-xs sm:text-sm text-[#111827] tabular-nums">
                              {formatRupiah(item.subtotal)}
                            </p>
                            {item.discount > 0 && (
                              <p className="text-[11px] text-slate-400 line-through tabular-nums">
                                {formatRupiah(originalLineTotal)}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Pill Quantity Stepper (- 2 +) + Optional Discount */}
                        <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
                          <div className="inline-flex items-center rounded-xl bg-[#F3F4F6] px-1 py-0.5 shrink-0">
                            <button
                              onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#111827] hover:bg-white transition-colors"
                              aria-label="Kurangi jumlah"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="w-7 text-center text-xs font-bold text-[#111827] tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#111827] hover:bg-white transition-colors"
                              aria-label="Tambah jumlah"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1 min-w-0">
                            <Tag className="h-3 w-3 text-slate-500 shrink-0" aria-hidden="true" />
                            <input
                              type="number"
                              min="0"
                              aria-label={`Diskon ${item.name}`}
                              value={item.discount || ""}
                              onChange={(e) =>
                                updateDiscount(item.productId, parseFloat(e.target.value) || 0)
                              }
                              className="h-8 w-20 min-w-0 rounded-lg bg-[#F8F9FE] border border-slate-200 px-2 text-[11px] text-right font-medium text-[#151D3B] tabular-nums focus:border-[#5B5CE6] focus:outline-none"
                              placeholder="Diskon"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Soft Coral Delete Block (Reference Image 2!) */}
                  <button
                    onClick={() => removeItem(item.productId)}
                    aria-label={`Hapus ${item.name}`}
                    className="w-11 shrink-0 rounded-2xl bg-[#FDE2E2] hover:bg-[#FCA5A5]/40 text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Checkout Area (Reference Image 2: Payment row + Dark Pill Pay CTA) */}
        <div className="bg-white border-t border-slate-100 px-5 pt-3.5 pb-5 space-y-3 shrink-0">
          {/* Global Discount Row */}
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Diskon Tambahan</span>
            <input
              type="number"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="h-8 w-28 rounded-xl bg-[#F6F6F9] border border-slate-200/80 px-2.5 text-xs text-right font-semibold text-[#151D3B] tabular-nums focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
              placeholder="Rp 0"
            />
          </div>

          {/* Payment Method Info Row (Image 2 style) */}
          <button
            type="button"
            onClick={() => cart.length > 0 && setIsPaymentOpen(true)}
            disabled={cart.length === 0}
            className="w-full flex items-center justify-between py-2 text-sm font-semibold text-[#111827] hover:text-[#5B5CE6] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-slate-400" />
              <span>Pembayaran Tunai / Bon</span>
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          {/* Bold Dark Pill "Pay / Bayar" CTA (Reference Image 2!) */}
          <button
            onClick={() => setIsPaymentOpen(true)}
            disabled={cart.length === 0}
            className="w-full flex items-center justify-between px-6 py-4 rounded-2xl bg-[#111827] hover:bg-[#1E293B] text-white font-semibold text-sm shadow-[0_10px_24px_-6px_rgba(17,24,39,0.45)] active:scale-[0.99] transition-all disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            <span>Bayar</span>
            <span className="text-base font-bold tabular-nums">{formatRupiah(total)}</span>
          </button>

          {transaction && (
            <button
              onClick={() => void handlePrint()}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-[#5B5CE6] bg-[#EEF0FF] hover:bg-[#E0E3FF] transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak Struk Terakhir ({transaction.invoiceNumber})
            </button>
          )}
        </div>
      </div>

      {/* Payment Dialog */}
      <Dialog open={isPaymentOpen} onOpenChange={setIsPaymentOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B]">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#151D3B]">Pembayaran</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Konfirmasi total belanja dan masukkan uang diterima
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            {/* Summary Box */}
            <div className="rounded-2xl bg-[#F5F7FF] p-4 space-y-2">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Subtotal</span>
                <span className="font-semibold text-[#151D3B] tabular-nums">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between text-xs text-[#EF4444]">
                  <span>Diskon</span>
                  <span className="font-semibold tabular-nums">-{formatRupiah(totalDiscount)}</span>
                </div>
              )}
              <div className="border-t border-slate-200/80 my-1.5" />
              <div className="flex justify-between items-center font-bold text-sm text-[#151D3B]">
                <span>Total Bayar</span>
                <span className="text-lg font-extrabold text-[#5B5CE6] tabular-nums">
                  {formatRupiah(total)}
                </span>
              </div>
            </div>

            {/* Paid Amount Input */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600 block">Uang Diterima</label>
              <input
                type="number"
                min="0"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                placeholder="0"
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-[#151D3B] font-bold text-base tabular-nums focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10"
                autoFocus
              />
              {/* Quick Cash Chips */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {quickCashAmounts.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setPaidAmount(String(amt))}
                    className="px-3 py-1.5 rounded-full bg-[#F5F7FF] hover:bg-[#EEF0FF] text-[#5B5CE6] text-xs font-semibold tabular-nums transition-colors cursor-pointer"
                  >
                    {formatRupiah(amt)}
                  </button>
                ))}
              </div>
            </div>

            {/* Change Box */}
            {paid > 0 && (
              <div className="rounded-2xl bg-[#F8F9FE] border border-slate-200/70 px-4 py-3 flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-500">
                  {change >= 0 ? "Kembalian" : "Kurang"}
                </span>
                <span
                  className={cn(
                    "font-extrabold text-sm tabular-nums",
                    change >= 0 ? "text-[#16A34A]" : "text-[#EF4444]"
                  )}
                >
                  {formatRupiah(Math.abs(change))}
                </span>
              </div>
            )}

            {/* Optional Customer Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 block">
                Nama Pelanggan (Opsional)
              </label>
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Masukkan nama pelanggan..."
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
              />
            </div>

            {customerName && change < 0 && (
              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#151D3B] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={createDebt}
                  onChange={(e) => setCreateDebt(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#5B5CE6] cursor-pointer"
                />
                Catat sisa sebagai utang (Bon)
              </label>
            )}
          </div>

          <DialogFooter className="gap-2.5 pt-3">
            <button
              onClick={() => setIsPaymentOpen(false)}
              className="flex-1 py-3 rounded-2xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              onClick={handlePayment}
              disabled={isSubmitting || (!createDebt && paid < total)}
              className="flex-1 py-3 rounded-2xl bg-[#111827] hover:bg-[#1E293B] text-white font-semibold text-xs shadow-md transition-all disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
            >
              {isSubmitting ? "Memproses..." : "Selesaikan Pembayaran"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt Dialog */}
      <Dialog open={isReceiptOpen} onOpenChange={setIsReceiptOpen}>
        <DialogContent className="sm:max-w-sm rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B]">
          <DialogHeader>
            <DialogTitle className="text-center font-bold text-base text-[#151D3B]">
              Struk Pembayaran
            </DialogTitle>
          </DialogHeader>

          {transaction && (
            <div
              id="thermal-receipt"
              className={cn(
                "space-y-3.5 text-xs font-mono printable-receipt",
                printerSettings.printerPaperWidth === 80 && "paper-80mm"
              )}
            >
              <div className="text-center space-y-1 pb-2 border-b border-dashed border-slate-200">
                <p className="font-bold text-sm uppercase">{printerSettings.storeName || storeName}</p>
                {printerSettings.storeAddress && (
                  <p className="text-slate-500 text-[10px]">{printerSettings.storeAddress}</p>
                )}
                {printerSettings.storePhone && (
                  <p className="text-slate-500 text-[10px]">{printerSettings.storePhone}</p>
                )}
                <p className="text-slate-500">{transaction.invoiceNumber}</p>
                <p className="text-slate-400 text-[10px]">
                  {new Date(transaction.createdAt).toLocaleString("id-ID")}
                </p>
              </div>

              <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1 receipt-items-scroll">
                {(receiptItems.length > 0 ? receiptItems : cart).map((item, i) => (
                  <div key={i} className="flex justify-between items-start gap-2">
                    <span className="flex-1 text-[#151D3B] font-semibold text-[11px]">
                      {item.name} ×{item.quantity}
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatRupiah(item.sellPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-dashed border-slate-200 pt-2.5 space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatRupiah(transaction.subtotal)}</span>
                </div>
                {transaction.discount > 0 && (
                  <div className="flex justify-between text-[#EF4444]">
                    <span>Diskon</span>
                    <span>-{formatRupiah(transaction.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-[#151D3B] pt-1">
                  <span>Total</span>
                  <span>{formatRupiah(transaction.total)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Tunai</span>
                  <span>{formatRupiah(transaction.paidAmount)}</span>
                </div>
                <div className="flex justify-between text-[#16A34A] font-bold">
                  <span>Kembalian</span>
                  <span>{formatRupiah(transaction.changeAmount)}</span>
                </div>
              </div>

              <div className="text-center border-t border-dashed border-slate-200 pt-3 text-[10px] text-slate-400">
                <p>{printerSettings.receiptFooter || "Terima kasih telah berbelanja"}</p>
                <p>KasirQu Smart POS</p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2.5 pt-2">
            <button
              onClick={() => void handlePrint()}
              className="flex-1 py-2.5 rounded-2xl border border-slate-200 bg-white text-[#151D3B] font-semibold text-xs hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Cetak
            </button>
            <button
              onClick={() => setIsReceiptOpen(false)}
              className="flex-1 py-2.5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs cursor-pointer"
            >
              Selesai
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <WebcamScannerModal
        open={isWebcamOpen}
        onOpenChange={setIsWebcamOpen}
        onScan={(code) => void handleBarcodeScanned(code, "webcam")}
        mode="continuous"
        title="Scan Barcode (Webcam)"
        lastScannedLabel={lastScannedLabel}
      />

      <MobileScannerModal
        open={isMobileScannerOpen}
        onOpenChange={setIsMobileScannerOpen}
        onSessionChange={(sid) => setScannerSessionId(sid)}
      />
    </div>
  );
}
