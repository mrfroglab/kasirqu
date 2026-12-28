"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Save, Send, Store, Clock, Bell, ShieldCheck, Printer, RefreshCw, FileText } from "lucide-react";

interface SettingsData {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  receiptFooter: string;
  telegramBotToken: string;
  telegramChatId: string;
  lowStockThresholdDefault: number;
  dailyReportTime: string;
  printerMode: "browser" | "cups" | "network";
  printerName: string;
  printerIp: string;
  printerPort: number;
  printerPaperWidth: number;
  autoPrintReceipt: boolean;
  autoCutPaper: boolean;
  openCashDrawer: boolean;
}

interface DetectedPrinter {
  name: string;
  status: string;
  isDefault: boolean;
}

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingReport, setSendingReport] = useState(false);
  const [detectingPrinters, setDetectingPrinters] = useState(false);
  const [testingPrinter, setTestingPrinter] = useState(false);
  const [detectedPrinters, setDetectedPrinters] = useState<DetectedPrinter[]>([]);
  const [settings, setSettings] = useState<SettingsData>({
    storeName: "KasirQu Store",
    storeAddress: "",
    storePhone: "",
    receiptFooter: "Terima kasih telah berbelanja",
    telegramBotToken: "",
    telegramChatId: "",
    lowStockThresholdDefault: 5,
    dailyReportTime: "21:00",
    printerMode: "browser",
    printerName: "",
    printerIp: "",
    printerPort: 9100,
    printerPaperWidth: 58,
    autoPrintReceipt: false,
    autoCutPaper: true,
    openCashDrawer: false,
  });

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        if (data?.id) {
          setSettings({
            storeName: data.storeName || "KasirQu Store",
            storeAddress: data.storeAddress || "",
            storePhone: data.storePhone || "",
            receiptFooter: data.receiptFooter || "Terima kasih telah berbelanja",
            telegramBotToken: data.telegramBotToken || "",
            telegramChatId: data.telegramChatId || "",
            lowStockThresholdDefault: Number(data.lowStockThresholdDefault || 5),
            dailyReportTime: data.dailyReportTime || "21:00",
            printerMode: data.printerMode || "browser",
            printerName: data.printerName || "",
            printerIp: data.printerIp || "",
            printerPort: Number(data.printerPort || 9100),
            printerPaperWidth: Number(data.printerPaperWidth || 58),
            autoPrintReceipt: Boolean(data.autoPrintReceipt),
            autoCutPaper: data.autoCutPaper !== false,
            openCashDrawer: Boolean(data.openCashDrawer),
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!settings.storeName) {
      toast.error("Nama toko wajib diisi");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Gagal simpan");
      toast.success("Pengaturan berhasil disimpan");
    } catch (err: any) {
      toast.error(err.message || "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/telegram/send", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal");
      toast.success("Pesan tes terkirim! Cek Telegram Anda.");
    } catch (err: any) {
      toast.error(err.message || "Gagal kirim tes");
    } finally {
      setTesting(false);
    }
  };

  const handleSendDailyReport = async () => {
    setSendingReport(true);
    try {
      const res = await fetch("/api/telegram/daily-report", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim rekap");
      toast.success(data.message || "Rekap hari ini berhasil dikirim ke Telegram!");
    } catch (err: any) {
      toast.error(err.message || "Gagal kirim rekap harian");
    } finally {
      setSendingReport(false);
    }
  };

  const handleDetectPrinters = async () => {
    setDetectingPrinters(true);
    try {
      const res = await fetch("/api/printer/list");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mendeteksi printer");
      const list = Array.isArray(data.printers) ? data.printers : [];
      setDetectedPrinters(list);
      if (list.length === 0) {
        toast.info("Belum ada printer OS/CUPS yang terdeteksi");
      } else {
        toast.success(`Ditemukan ${list.length} printer`);
        if (!settings.printerName) {
          const def = list.find((p: DetectedPrinter) => p.isDefault) || list[0];
          setSettings((prev) => ({ ...prev, printerName: def.name }));
        }
      }
    } catch (err: any) {
      toast.error(err.message || "Gagal mendeteksi printer");
    } finally {
      setDetectingPrinters(false);
    }
  };

  const handleTestPrinter = async () => {
    setTestingPrinter(true);
    try {
      const res = await fetch("/api/printer/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: settings.printerMode,
          printerName: settings.printerName,
          printerIp: settings.printerIp,
          printerPort: settings.printerPort,
          paperWidth: settings.printerPaperWidth,
          autoCutPaper: settings.autoCutPaper,
          openCashDrawer: settings.openCashDrawer,
          storeName: settings.storeName,
          storeAddress: settings.storeAddress,
          storePhone: settings.storePhone,
          receiptFooter: settings.receiptFooter,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tes cetak gagal");
      toast.success(data.message || "Struk tes berhasil dikirim!");
    } catch (err: any) {
      toast.error(err.message || "Gagal tes cetak printer");
    } finally {
      setTestingPrinter(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-44 rounded-[30px] bg-[#151D3B]/15 animate-pulse" />
        <div className="h-56 rounded-[28px] bg-white animate-pulse" />
      </div>
    );
  }

  const botConfigured = Boolean(settings.telegramBotToken && settings.telegramChatId);

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Dark Navy Profile Hero Card (Reference Image 1 Profile Screen) */}
      <div className="rounded-[30px] bg-gradient-to-br from-[#151D3B] via-[#1B254B] to-[#232F5E] p-6 sm:p-8 text-white shadow-[0_18px_40px_-12px_rgba(21,29,59,0.45)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#5B5CE6] text-white shadow-lg ring-4 ring-white/10 shrink-0">
              <Store className="h-8 w-8" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {settings.storeName || "KasirQu Store"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                Pengaturan identitas toko, jadwal rekap, & notifikasi Telegram
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            Sistem Aktif
          </span>
        </div>

        {/* 3-Column Stats Strip */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="rounded-2xl bg-white/8 px-2.5 sm:px-4 py-3 text-center min-w-0">
            <p className="text-base sm:text-lg font-extrabold tabular-nums truncate">
              {settings.lowStockThresholdDefault}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">Min. Stok</p>
          </div>
          <div className="rounded-2xl bg-white/8 px-2.5 sm:px-4 py-3 text-center min-w-0">
            <p className="text-base sm:text-lg font-extrabold tabular-nums truncate">{settings.dailyReportTime}</p>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">Jam Rekap</p>
          </div>
          <div className="rounded-2xl bg-white/8 px-2.5 sm:px-4 py-3 text-center min-w-0">
            <p className="text-base sm:text-lg font-extrabold truncate">{botConfigured ? "Aktif" : "Off"}</p>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">Telegram</p>
          </div>
        </div>
      </div>

      {/* Store Info Card */}
      <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
        <div className="px-6 py-4.5 border-b border-slate-100 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#5B5CE6]">
            <Store className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-bold text-sm text-[#151D3B]">Informasi Toko</h2>
            <p className="text-xs text-slate-500">Nama toko yang ditampilkan pada struk & laporan</p>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 block">Nama Toko</label>
            <input
              value={settings.storeName}
              onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
              placeholder="Contoh: Toko Sembako Makmur"
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-sm font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 block">Alamat Toko (Opsional)</label>
              <input
                value={settings.storeAddress}
                onChange={(e) => setSettings({ ...settings, storeAddress: e.target.value })}
                placeholder="Jl. Merdeka No. 123"
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-sm font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 block">Nomor Telepon (Opsional)</label>
              <input
                value={settings.storePhone}
                onChange={(e) => setSettings({ ...settings, storePhone: e.target.value })}
                placeholder="0812-3456-7890"
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-sm font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 block">Pesan Footer Struk</label>
            <input
              value={settings.receiptFooter}
              onChange={(e) => setSettings({ ...settings, receiptFooter: e.target.value })}
              placeholder="Terima kasih telah berbelanja"
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-sm font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10"
            />
          </div>
        </div>
      </div>

      {/* Thermal Printer Card */}
      <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
        <div className="px-6 py-4.5 border-b border-slate-100 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF0FF] text-[#5B5CE6]">
            <Printer className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-bold text-sm text-[#151D3B]">Printer Thermal Lokal</h2>
            <p className="text-xs text-slate-500">Browser Print, USB/Driver OS (CUPS/Windows), atau LAN TCP 9100</p>
          </div>
        </div>
        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-600 block">Mode Printer</label>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {[
                { id: "browser", label: "Browser Print", desc: "Dialog cetak standar" },
                { id: "cups", label: "USB / Driver OS", desc: "ESC/POS CUPS / Windows" },
                { id: "network", label: "LAN / WiFi", desc: "TCP Port 9100" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, printerMode: m.id as SettingsData["printerMode"] })}
                  className={`min-h-[44px] rounded-2xl border p-3.5 text-left transition-all ${
                    settings.printerMode === m.id
                      ? "border-[#5B5CE6] bg-[#EEF0FF] text-[#151D3B] ring-2 ring-[#5B5CE6]/20"
                      : "border-slate-200 bg-[#F8F9FE] text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <p className="text-xs font-bold">{m.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{m.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {settings.printerMode === "cups" && (
            <div className="space-y-3 rounded-2xl bg-[#F8F9FE] border border-slate-200/80 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-600">Nama Printer OS / CUPS</label>
                <button
                  type="button"
                  onClick={handleDetectPrinters}
                  disabled={detectingPrinters}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-[#5B5CE6] hover:bg-[#EEF0FF] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${detectingPrinters ? "animate-spin" : ""}`} />
                  {detectingPrinters ? "Mendeteksi..." : "Deteksi Printer"}
                </button>
              </div>
              {detectedPrinters.length > 0 && (
                <select
                  value={settings.printerName}
                  onChange={(e) => setSettings({ ...settings, printerName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#151D3B] focus:border-[#5B5CE6] focus:outline-none"
                >
                  <option value="">-- Pilih printer --</option>
                  {detectedPrinters.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} {p.isDefault ? "(Default)" : ""} - {p.status}
                    </option>
                  ))}
                </select>
              )}
              <input
                value={settings.printerName}
                onChange={(e) => setSettings({ ...settings, printerName: e.target.value })}
                placeholder="Atau ketik manual nama printer..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono text-[#151D3B] focus:border-[#5B5CE6] focus:outline-none"
              />
            </div>
          )}

          {settings.printerMode === "network" && (
            <div className="grid gap-3 sm:grid-cols-3 rounded-2xl bg-[#F8F9FE] border border-slate-200/80 p-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">IP Printer</label>
                <input
                  value={settings.printerIp}
                  onChange={(e) => setSettings({ ...settings, printerIp: e.target.value })}
                  placeholder="192.168.1.100"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono text-[#151D3B] focus:border-[#5B5CE6] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">Port</label>
                <input
                  type="number"
                  value={settings.printerPort}
                  onChange={(e) => setSettings({ ...settings, printerPort: parseInt(e.target.value, 10) || 9100 })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono text-[#151D3B] focus:border-[#5B5CE6] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 block">Lebar Kertas</label>
              <div className="inline-flex rounded-full bg-[#F8F9FE] p-1 border border-slate-200">
                {[58, 80].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setSettings({ ...settings, printerPaperWidth: w })}
                    className={`min-h-[44px] px-5 py-2 rounded-full text-xs font-semibold transition-colors ${
                      settings.printerPaperWidth === w
                        ? "bg-[#151D3B] text-white"
                        : "text-slate-600 hover:text-[#151D3B]"
                    }`}
                  >
                    {w}mm
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-4 pt-2 sm:pt-5 text-xs font-medium text-[#151D3B]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoPrintReceipt}
                  onChange={(e) => setSettings({ ...settings, autoPrintReceipt: e.target.checked })}
                  className="h-4 w-4 rounded accent-[#5B5CE6]"
                />
                Auto-cetak setelah bayar
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoCutPaper}
                  onChange={(e) => setSettings({ ...settings, autoCutPaper: e.target.checked })}
                  className="h-4 w-4 rounded accent-[#5B5CE6]"
                />
                Auto-cut kertas
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.openCashDrawer}
                  onChange={(e) => setSettings({ ...settings, openCashDrawer: e.target.checked })}
                  className="h-4 w-4 rounded accent-[#5B5CE6]"
                />
                Buka laci kasir
              </label>
            </div>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleTestPrinter}
              disabled={testingPrinter}
              className="inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 rounded-full bg-[#EEF0FF] text-[#5B5CE6] hover:bg-[#E0E3FF] font-semibold text-xs disabled:opacity-45 transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              {testingPrinter ? "Mengirim Tes..." : "Tes Cetak Printer"}
            </button>
          </div>
        </div>
      </div>

      {/* Telegram Notification Card */}
      <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
        <div className="px-6 py-4.5 border-b border-slate-100 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF5E7] text-[#D97706]">
            <Bell className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-bold text-sm text-[#151D3B]">Notifikasi Telegram</h2>
            <p className="text-xs text-slate-500">Rekap omzet harian otomatis & alert stok menipis</p>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 block">Bot Token Telegram</label>
            <input
              type="password"
              value={settings.telegramBotToken}
              onChange={(e) => setSettings({ ...settings, telegramBotToken: e.target.value })}
              placeholder="123456789:ABCdef..."
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-mono text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">
              Buat bot baru melalui <span className="font-semibold text-[#151D3B]">@BotFather</span> di Telegram.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 block">Telegram Chat ID</label>
            <input
              value={settings.telegramChatId}
              onChange={(e) => setSettings({ ...settings, telegramChatId: e.target.value })}
              placeholder="-100123456789"
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-xs font-mono text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleTestTelegram}
              disabled={testing || !botConfigured}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#EEF0FF] text-[#5B5CE6] hover:bg-[#E0E3FF] font-semibold text-xs disabled:opacity-45 transition-colors"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {testing ? "Mengirim..." : "Kirim Pesan Tes"}
            </button>
            <button
              type="button"
              onClick={handleSendDailyReport}
              disabled={sendingReport || !botConfigured}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#151D3B] text-white hover:bg-[#1E293B] font-semibold text-xs disabled:opacity-45 transition-colors"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              {sendingReport ? "Mengirim Rekap..." : "Kirim Rekap Hari Ini Sekarang"}
            </button>
            <p className="text-xs text-slate-500">
              Uji koneksi bot Telegram atau kirim rekap manual.
            </p>
          </div>
        </div>
      </div>

      {/* Schedules & Thresholds */}
      <div className="rounded-[28px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
        <div className="px-6 py-4.5 border-b border-slate-100 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F8F0] text-[#16A34A]">
            <Clock className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-bold text-sm text-[#151D3B]">Jadwal & Ambang Batas</h2>
            <p className="text-xs text-slate-500">Waktu rekap harian & batas minimum stok default</p>
          </div>
        </div>
        <div className="p-6 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 block">
              Waktu Rekap Harian
            </label>
            <input
              type="time"
              value={settings.dailyReportTime}
              onChange={(e) => setSettings({ ...settings, dailyReportTime: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-sm font-semibold tabular-nums text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 block">
              Ambang Batas Stok Minimum
            </label>
            <input
              type="number"
              min="0"
              value={settings.lowStockThresholdDefault}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  lowStockThresholdDefault: parseFloat(e.target.value) || 0,
                })
              }
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-sm font-semibold tabular-nums text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white font-semibold text-sm px-7 py-3.5 shadow-[0_10px_24px_-6px_rgba(21,29,59,0.45)] active:scale-[0.98] transition-all disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Menyimpan..." : "Simpan Pengaturan"}
        </button>
      </div>
    </div>
  );
}
