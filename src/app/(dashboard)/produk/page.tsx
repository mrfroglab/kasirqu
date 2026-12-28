"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  AlertTriangle,
  Package,
  Tags,
  FileDown,
  FileUp,
  Upload,
  Loader2,
  Trash,
  Camera,
} from "lucide-react";
import { WebcamScannerModal } from "@/components/scanner/WebcamScannerModal";
import { useHardwareScanner } from "@/hooks/useHardwareScanner";
import { playScanSuccessBeep } from "@/lib/scanner/beep";
import { formatRupiah, cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

const UNITS = ["pcs", "kg", "liter", "dus", "pack", "botol", "kaleng", "meter", "rim"] as const;

const productSchema = z.object({
  name: z.string().min(1, "Nama produk wajib diisi"),
  barcode: z.string().trim().optional().nullable(),
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
  unit: z.string().min(1, "Satuan wajib diisi"),
  buyPrice: z.coerce.number().min(0, "Harga beli tidak boleh negatif"),
  sellPrice: z.coerce.number().min(0, "Harga jual tidak boleh negatif"),
  stock: z.coerce.number().min(0, "Stok tidak boleh negatif"),
  minStock: z.coerce.number().min(0, "Min stok tidak boleh negatif"),
  imageUrl: z.string().optional().nullable(),
});

type ProductForm = z.infer<typeof productSchema>;

interface Product {
  id: string;
  name: string;
  barcode?: string | null;
  unit: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  category: { id: string; name: string };
  imageUrl?: string | null;
}

interface Category {
  id: string;
  name: string;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deleteCategoryId, setDeleteCategoryId] = useState<string | null>(null);

  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDownloadTemplate = () => {
    window.open("/api/products/template", "_blank");
  };

  const handleImportCsv = async () => {
    if (!csvFile) {
      toast.error("Pilih file CSV terlebih dahulu");
      return;
    }

    setIsImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", csvFile);

      const res = await fetch("/api/products/import", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengimpor produk");

      toast.success(`Berhasil mengimpor ${data.importedCount} produk`);
      if (data.failedCount > 0) {
        toast.warning(`${data.failedCount} baris gagal/dilewati`);
      }

      setIsImportDialogOpen(false);
      setCsvFile(null);
      fetchProducts();
      fetchCategories();
    } catch (err: any) {
      toast.error(err.message || "Gagal mengimpor file CSV");
    } finally {
      setIsImporting(false);
    }
  };

  const form = useForm<ProductForm>({
    resolver: zodResolver(productSchema) as any,
    defaultValues: {
      name: "",
      barcode: "",
      categoryId: "",
      unit: "pcs",
      buyPrice: 0,
      sellPrice: 0,
      stock: 0,
      minStock: 5,
      imageUrl: "",
    },
  });

  useHardwareScanner({
    onScan: (code) => {
      form.setValue("barcode", code.trim());
      playScanSuccessBeep();
      toast.success(`Barcode terisi: ${code.trim()}`);
    },
    enabled: isDialogOpen,
  });

  const watchedUnit = form.watch("unit");
  const step = useMemo(() => (watchedUnit === "kg" ? 0.5 : 1), [watchedUnit]);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const uploadImage = async (file: File) => {
    setUploadingImage(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload/product-image", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Upload gagal");
      }
      const data = await res.json();
      setImagePreview(data.url);
      form.setValue("imageUrl", data.url);
      toast.success("Gambar berhasil diupload");
    } catch (error: any) {
      setUploadError(error.message || "Gagal upload gambar");
      toast.error(error.message || "Gagal upload gambar");
    } finally {
      setUploadingImage(false);
    }
  };

  const removeImage = () => {
    setImagePreview(null);
    form.setValue("imageUrl", "");
    toast.success("Gambar dihapus");
  };

  const handleImageDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) uploadImage(file);
  }, []);

  const handleImageChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadImage(file);
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (categoryFilter && categoryFilter !== "all") params.set("categoryId", categoryFilter);
      const res = await fetch(`/api/products?${params.toString()}`);
      const data = await res.json();
      setProducts(data.products || []);
    } catch {
      toast.error("Gagal memuat produk");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories");
      const data = await res.json();
      setCategories(data || []);
    } catch {
      toast.error("Gagal memuat kategori");
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [search, categoryFilter]);

  const onSubmit = async (data: ProductForm) => {
    setIsSubmitting(true);
    try {
      const url = editingProduct ? `/api/products/${editingProduct.id}` : "/api/products";
      const method = editingProduct ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Gagal menyimpan");
      toast.success(editingProduct ? "Produk diperbarui" : "Produk ditambahkan");
      setIsDialogOpen(false);
      setEditingProduct(null);
      setImagePreview(null);
      form.reset({
        name: "",
        categoryId: "",
        unit: "pcs",
        buyPrice: 0,
        sellPrice: 0,
        stock: 0,
        minStock: 5,
        imageUrl: "",
      });
      fetchProducts();
    } catch {
      toast.error(editingProduct ? "Gagal memperbarui produk" : "Gagal menambah produk");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    form.setValue("name", product.name);
    form.setValue("barcode", product.barcode || "");
    form.setValue("categoryId", product.category.id);
    form.setValue("unit", product.unit);
    form.setValue("buyPrice", product.buyPrice);
    form.setValue("sellPrice", product.sellPrice);
    form.setValue("stock", product.stock);
    form.setValue("minStock", product.minStock);
    form.setValue("imageUrl", product.imageUrl || "");
    setImagePreview(product.imageUrl || null);
    setIsDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      const res = await fetch(`/api/products/${deleteId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus");
      toast.success("Produk dihapus");
      setDeleteId(null);
      fetchProducts();
    } catch {
      toast.error("Gagal menghapus produk");
    }
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCategoryName.trim() }),
      });
      if (!res.ok) throw new Error("Gagal");
      toast.success("Kategori ditambahkan");
      setNewCategoryName("");
      fetchCategories();
    } catch {
      toast.error("Gagal menambah kategori");
    }
  };

  const handleUpdateCategory = async () => {
    if (!editingCategory || !newCategoryName.trim()) return;
    try {
      const res = await fetch(`/api/categories/${editingCategory.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCategoryName.trim() }),
      });
      if (!res.ok) throw new Error("Gagal");
      toast.success("Kategori diperbarui");
      setNewCategoryName("");
      setEditingCategory(null);
      fetchCategories();
    } catch {
      toast.error("Gagal memperbarui kategori");
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCategoryId) return;
    try {
      const res = await fetch(`/api/categories/${deleteCategoryId}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Gagal");
      }
      toast.success("Kategori dihapus");
      setDeleteCategoryId(null);
      fetchCategories();
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus kategori");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#151D3B]">
            Produk
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Kelola katalog barang, harga jual, dan kategori toko
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => window.open("/api/reports/export?type=products", "_blank")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200/80 text-xs font-semibold text-[#151D3B] hover:bg-[#F5F7FF] shadow-2xs transition-colors cursor-pointer"
          >
            <FileDown className="h-4 w-4 text-slate-500" />
            Export
          </button>

          {/* Import CSV */}
          <Dialog
            open={isImportDialogOpen}
            onOpenChange={(open) => {
              setIsImportDialogOpen(open);
              if (!open) setCsvFile(null);
            }}
          >
            <DialogTrigger asChild>
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200/80 text-xs font-semibold text-[#151D3B] hover:bg-[#F5F7FF] shadow-2xs transition-colors cursor-pointer">
                <FileUp className="h-4 w-4 text-slate-500" />
                Import CSV
              </button>
            </DialogTrigger>
            <DialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B] max-w-md">
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-[#151D3B]">
                  Import Produk dari CSV
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-1">
                <div className="p-4 rounded-2xl bg-[#F5F7FF] border border-[#5B5CE6]/15 flex items-center justify-between gap-3">
                  <div className="text-xs">
                    <p className="font-bold text-[#151D3B]">Belum punya format?</p>
                    <p className="text-slate-500 mt-0.5">Unduh template CSV standar.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#5B5CE6] text-white font-semibold text-xs hover:bg-[#4C4DD4] transition-colors cursor-pointer"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Template
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 block">Pilih File CSV</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setCsvFile(file);
                    }}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#EEF0FF] file:text-[#5B5CE6] file:font-semibold file:text-xs file:cursor-pointer cursor-pointer rounded-2xl border border-slate-200 p-2 bg-[#F8F9FE]"
                  />
                  {csvFile && (
                    <p className="text-xs text-slate-500">
                      Terpilih: <span className="font-semibold text-[#151D3B]">{csvFile.name}</span> (
                      {(csvFile.size / 1024).toFixed(1)} KB)
                    </p>
                  )}
                </div>

                <div className="p-3.5 rounded-2xl bg-[#F8F9FE] border border-slate-200/70 text-xs text-slate-600 space-y-1">
                  <p className="font-semibold text-[#151D3B]">Petunjuk Kolom:</p>
                  <p>• Header: nama, kategori, satuan, harga_beli, harga_jual, stok, min_stok</p>
                  <p>• Kategori baru otomatis dibuatkan</p>
                </div>
              </div>
              <DialogFooter className="gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsImportDialogOpen(false)}
                  disabled={isImporting}
                  className="flex-1 py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleImportCsv}
                  disabled={!csvFile || isImporting}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs disabled:opacity-50 cursor-pointer"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Mengimpor...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Mulai Import
                    </>
                  )}
                </button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Categories Dialog */}
          <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
            <DialogTrigger asChild>
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#EEF0FF] text-[#5B5CE6] font-semibold text-xs hover:bg-[#E0E3FF] transition-colors cursor-pointer">
                <Tags className="h-4 w-4" />
                Kategori
              </button>
            </DialogTrigger>
            <DialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B] max-w-md">
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-[#151D3B]">
                  {editingCategory ? "Edit Kategori" : "Kelola Kategori"}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-1">
                <div className="flex gap-2">
                  <input
                    placeholder={editingCategory ? "Nama kategori baru..." : "Nama kategori..."}
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        editingCategory ? handleUpdateCategory() : handleAddCategory();
                      }
                    }}
                    className="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                  />
                  <button
                    onClick={editingCategory ? handleUpdateCategory : handleAddCategory}
                    className="px-4 py-2.5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs transition-colors cursor-pointer"
                  >
                    {editingCategory ? "Simpan" : "Tambah"}
                  </button>
                  {editingCategory && (
                    <button
                      onClick={() => {
                        setEditingCategory(null);
                        setNewCategoryName("");
                      }}
                      className="px-3 py-2.5 rounded-2xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                  {categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#F8F9FE]"
                    >
                      <span className="font-semibold text-xs text-[#151D3B]">{cat.name}</span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => {
                            setEditingCategory(cat);
                            setNewCategoryName(cat.name);
                          }}
                          className="p-1.5 rounded-xl bg-white text-slate-600 hover:text-[#5B5CE6] shadow-2xs cursor-pointer"
                          aria-label="Edit"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteCategoryId(cat.id)}
                          className="p-1.5 rounded-xl bg-[#FDE8E8] text-[#EF4444] hover:bg-red-100 cursor-pointer"
                          aria-label="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <DialogFooter className="pt-2">
                <button
                  onClick={() => setIsCategoryDialogOpen(false)}
                  className="w-full py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                >
                  Tutup
                </button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Add Product Dialog */}
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) {
                setEditingProduct(null);
                setImagePreview(null);
                setUploadError(null);
                form.reset({
                  name: "",
                  barcode: "",
                  categoryId: "",
                  unit: "pcs",
                  buyPrice: 0,
                  sellPrice: 0,
                  stock: 0,
                  minStock: 5,
                  imageUrl: "",
                });
              }
            }}
          >
            <DialogTrigger asChild>
              <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white font-semibold text-xs shadow-md transition-all cursor-pointer">
                <Plus className="h-4 w-4" />
                Tambah Produk
              </button>
            </DialogTrigger>
            <DialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B] max-w-lg max-h-[88dvh] overflow-y-auto overflow-x-hidden">
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-[#151D3B]">
                  {editingProduct ? "Edit Produk" : "Tambah Produk Baru"}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-1">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 block">Nama Produk</label>
                  <input
                    {...form.register("name")}
                    placeholder="Contoh: Beras Ramos 5kg"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                  />
                  {form.formState.errors.name && (
                    <p className="text-xs text-red-500">{form.formState.errors.name.message as string}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 block">
                    Barcode / SKU (Opsional)
                  </label>
                  <div className="flex gap-2 min-w-0">
                    <input
                      {...form.register("barcode")}
                      placeholder="Contoh: 8999999000011"
                      className="w-0 min-w-0 flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-mono font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setIsBarcodeScannerOpen(true)}
                      className="shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#EEF0FF] text-[#5B5CE6] hover:bg-[#E0E3FF] text-xs font-semibold whitespace-nowrap"
                    >
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      Scan
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 block">Kategori</label>
                  <Controller
                    name="categoryId"
                    control={form.control}
                    render={({ field }) => (
                      <Select value={field.value || ""} onValueChange={field.onChange}>
                        <SelectTrigger className="w-full h-10 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B]">
                          <SelectValue placeholder="Pilih kategori..." />
                        </SelectTrigger>
                        <SelectContent className="rounded-2xl border border-slate-200 bg-white shadow-lg">
                          {categories.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id} className="text-xs rounded-xl">
                              {cat.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {form.formState.errors.categoryId && (
                    <p className="text-xs text-red-500">
                      {form.formState.errors.categoryId.message as string}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 block">Satuan</label>
                    <Controller
                      name="unit"
                      control={form.control}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="w-full h-10 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-medium text-[#151D3B]">
                            <SelectValue placeholder="Satuan" />
                          </SelectTrigger>
                          <SelectContent className="rounded-2xl border border-slate-200 bg-white shadow-lg">
                            {UNITS.map((u) => (
                              <SelectItem key={u} value={u} className="text-xs rounded-xl">
                                {u}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 block">Min. Stok</label>
                    <input
                      type="number"
                      min="0"
                      step={step}
                      {...form.register("minStock")}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-semibold tabular-nums text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 block">Harga Beli</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      {...form.register("buyPrice")}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-semibold tabular-nums text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600 block">Harga Jual</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      {...form.register("sellPrice")}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-semibold tabular-nums text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 block">Stok Awal</label>
                  <input
                    type="number"
                    min="0"
                    step={step}
                    {...form.register("stock")}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-semibold tabular-nums text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 block">
                    Gambar Produk (Opsional)
                  </label>
                  <div className="relative">
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={handleImageDrop}
                      className={cn(
                        "rounded-2xl border-2 border-dashed border-slate-200 bg-[#F8F9FE] p-5 text-center cursor-pointer transition-colors hover:border-[#5B5CE6]/50",
                        uploadingImage && "opacity-50 pointer-events-none",
                        imagePreview && "border-solid bg-white"
                      )}
                    >
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        disabled={uploadingImage}
                      />
                      {!imagePreview ? (
                        <>
                          <Upload className="h-7 w-7 mx-auto text-slate-400 mb-2" />
                          <p className="text-xs font-semibold text-slate-600">
                            Seret gambar ke sini atau klik untuk upload
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">Maks 2MB · JPG, PNG, WebP</p>
                        </>
                      ) : (
                        <div className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imagePreview}
                            alt="Preview"
                            className="max-h-32 mx-auto rounded-xl object-contain"
                          />
                          <div className="flex justify-center gap-2 mt-3 relative z-10">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                removeImage();
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FDE8E8] text-[#EF4444] font-semibold text-xs cursor-pointer"
                            >
                              <Trash className="h-3 w-3" />
                              Hapus
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    {uploadingImage && (
                      <div className="absolute inset-0 bg-white/80 flex items-center justify-center rounded-2xl z-10">
                        <Loader2 className="h-6 w-6 animate-spin text-[#5B5CE6]" />
                      </div>
                    )}
                    {uploadError && <p className="text-xs text-red-500 mt-1">{uploadError}</p>}
                  </div>
                </div>

                <DialogFooter className="gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDialogOpen(false);
                      setImagePreview(null);
                    }}
                    className="flex-1 py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-600 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-2.5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? "Menyimpan..." : "Simpan Produk"}
                  </button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
        {/* Search & Pill Category Filter */}
        <div className="p-5 border-b border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                placeholder="Cari nama atau barcode produk..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 w-full pl-10 pr-4 rounded-2xl bg-[#F8F9FE] border border-slate-200/80 text-xs font-medium text-[#151D3B] placeholder:text-slate-400 focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              <button
                onClick={() => setCategoryFilter("all")}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                  categoryFilter === "all"
                    ? "bg-[#5B5CE6] text-white shadow-sm"
                    : "bg-[#F5F7FF] text-slate-600 hover:bg-[#EEF0FF]"
                )}
              >
                Semua
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                    categoryFilter === cat.id
                      ? "bg-[#5B5CE6] text-white shadow-sm"
                      : "bg-[#F5F7FF] text-slate-600 hover:bg-[#EEF0FF]"
                  )}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* List / Table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-14 rounded-2xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-16 px-6">
              <Package className="h-12 w-12 mx-auto text-slate-300 mb-3" />
              <p className="text-sm font-bold text-slate-500">Belum ada produk</p>
              <p className="text-xs text-slate-500 mt-1">Klik &ldquo;Tambah Produk&rdquo; untuk mulai menginput</p>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="grid grid-cols-1 gap-3 p-4 md:hidden">
                {products.map((product) => {
                  const isLow = Number(product.stock) < Number(product.minStock);
                  return (
                    <div
                      key={product.id}
                      className="rounded-2xl bg-[#F8F9FE] p-4 flex flex-col gap-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {product.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              width={48}
                              height={48}
                              className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#F4EFEA]"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-[#EEF0FF] text-[#5B5CE6] flex items-center justify-center shrink-0">
                              <Package className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-[#151D3B] truncate">
                              {product.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="inline-block px-2.5 py-0.5 rounded-full bg-white text-slate-500 font-medium text-[11px]">
                                {product.category.name}
                              </span>
                              {product.barcode && (
                                <span className="inline-block font-mono text-[11px] text-slate-500">
                                  {product.barcode}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FDE8E8] text-[#EF4444] px-2.5 py-1 font-semibold text-[11px] shrink-0">
                            <AlertTriangle className="h-3 w-3" />
                            Menipis
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#E8F8F0] text-[#16A34A] px-2.5 py-1 font-semibold text-[11px] shrink-0">
                            Aman
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 py-2.5 px-3 rounded-xl bg-white text-center">
                        <div>
                          <p className="text-[10px] text-slate-500 font-medium">Beli</p>
                          <p className="text-xs font-semibold text-slate-600 tabular-nums">
                            {formatRupiah(product.buyPrice)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500 font-medium">Jual</p>
                          <p className="text-xs font-bold text-[#5B5CE6] tabular-nums">
                            {formatRupiah(product.sellPrice)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-500 font-medium">Stok</p>
                          <p className="text-xs font-bold text-[#151D3B] tabular-nums">
                            {product.stock} {product.unit}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleEdit(product)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#151D3B] font-semibold text-xs border border-slate-200"
                        >
                          <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          onClick={() => setDeleteId(product.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-full bg-[#FDE8E8] text-[#EF4444] font-semibold text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Hapus
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <table className="hidden md:table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F8F9FE]">
                    <th className="py-3.5 px-5 text-xs font-semibold text-slate-500">Produk</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500">Kategori</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-right">Harga Beli</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-right">Harga Jual</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-center">Stok</th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-500 text-center">Status</th>
                    <th className="py-3.5 px-5 text-xs font-semibold text-slate-500 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((product) => {
                    const isLow = Number(product.stock) < Number(product.minStock);
                    return (
                      <tr key={product.id} className="hover:bg-[#F8F9FE]/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            {product.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                width={40}
                                height={40}
                                className="w-10 h-10 rounded-xl object-cover shrink-0 bg-[#F4EFEA]"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-[#EEF0FF] text-[#5B5CE6] flex items-center justify-center shrink-0">
                                <Package className="h-4.5 w-4.5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <span className="font-semibold text-sm text-[#151D3B] block">
                                {product.name}
                              </span>
                              {product.barcode && (
                                <span className="font-mono text-[11px] text-slate-500 block">
                                  {product.barcode}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-block px-2.5 py-1 rounded-full bg-[#F5F7FF] text-slate-600 font-medium text-xs">
                            {product.category.name}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-slate-500 text-right tabular-nums">
                          {formatRupiah(product.buyPrice)}
                        </td>
                        <td className="py-3.5 px-4 text-sm font-bold text-[#151D3B] text-right tabular-nums">
                          {formatRupiah(product.sellPrice)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="text-xs font-bold text-[#151D3B] tabular-nums">
                            {product.stock} {product.unit}
                          </span>
                          <span className="block text-[10px] text-slate-500">
                            Min {product.minStock}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {isLow ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDE8E8] text-[#EF4444] px-2.5 py-1 font-semibold text-xs">
                              Menipis
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-[#E8F8F0] text-[#16A34A] px-2.5 py-1 font-semibold text-xs">
                              Aman
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleEdit(product)}
                              className="p-2 rounded-xl bg-[#F5F7FF] text-slate-600 hover:bg-[#EEF0FF] hover:text-[#5B5CE6] transition-colors cursor-pointer"
                              aria-label="Edit"
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteId(product.id)}
                              className="p-2 rounded-xl bg-[#FDE8E8] text-[#EF4444] hover:bg-red-100 transition-colors cursor-pointer"
                              aria-label="Hapus"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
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

      {/* Delete Product Confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B]">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-bold text-lg text-[#151D3B]">
              Hapus Produk?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500">
              Tindakan ini tidak dapat dibatalkan. Data produk akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-2xl border border-slate-200 text-xs font-semibold cursor-pointer">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="rounded-2xl bg-[#EF4444] hover:bg-red-600 text-white text-xs font-semibold cursor-pointer"
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Category Confirm */}
      <AlertDialog
        open={!!deleteCategoryId}
        onOpenChange={(open) => !open && setDeleteCategoryId(null)}
      >
        <AlertDialogContent className="rounded-3xl border border-slate-200/80 bg-white shadow-2xl text-[#151D3B]">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-bold text-lg text-[#151D3B]">
              Hapus Kategori?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500">
              Kategori yang masih memiliki produk tidak dapat dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-2xl border border-slate-200 text-xs font-semibold cursor-pointer">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteCategory}
              className="rounded-2xl bg-[#EF4444] hover:bg-red-600 text-white text-xs font-semibold cursor-pointer"
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <WebcamScannerModal
        open={isBarcodeScannerOpen}
        onOpenChange={setIsBarcodeScannerOpen}
        onScan={(code) => {
          form.setValue("barcode", code.trim());
          toast.success(`Barcode terisi: ${code.trim()}`);
        }}
        mode="single"
        title="Scan Barcode Produk"
      />
    </div>
  );
}
