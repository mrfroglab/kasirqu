"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  Save,
  Send,
  Store,
  Clock,
  Bell,
  Printer,
  RefreshCw,
  FileText,
  Wifi,
  Usb,
  Globe,
} from "lucide-react";

type PrinterMode = "browser" | "cups" | "network";

interface DetectedPrinter {
  name: string;
  status: string;
  isDefault: boolean;
}

interface SettingsData {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  receiptFooter: string;
  printerMode: PrinterMode;
  printerName: string;
  printerIp: string;
  printerPort: number;
  printerPaperWidth: number;
  autoPrintReceipt: boolean;
  autoCutPaper: boolean;
  openCashDrawer: boolean;
  telegramBotToken: string;
  telegramChatId: string;
  lowStockThresholdDefault: number;
  dailyReportTime: string;
}

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingDailyReport, setSendingDailyReport] = useState(false);
  const [testingPrinter, setTestingPrinter] = useState(false);
  const [detectingPrinters, setDetectingPrinters] = useState(false);
  const [detectedPrinters, setDetectedPrinters] = useState<DetectedPrinter[]>([]);
  const [printerPlatform, setPrinterPlatform] = useState<string>("");
  const [settings, setSettings] = useState<SettingsData>({
    storeName: "Sidomoro",
    storeAddress: "",
    storePhone: "",
    receiptFooter: "Terima kasih telah berbelanja",
    printerMode: "browser",
    printerName: "",
    printerIp: "",
    printerPort: 9100,
    printerPaperWidth: 58,
    autoPrintReceipt: false,
    autoCutPaper: true,
    openCashDrawer: false,
    telegramBotToken: "",
    telegramChatId: "",
    lowStockThresholdDefault: 5,
    dailyReportTime: "21:00",
  });

  const handleDetectPrinters = useCallback(async (silent = false) => {
    setDetectingPrinters(true);
    try {
      const res = await fetch("/api/printer/list");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mendeteksi printer");
      setPrinterPlatform(data.platform || "");
      const list = Array.isArray(data.printers) ? data.printers : [];
      setDetectedPrinters(list);
      if (!silent) {
        if (list.length > 0) {
          toast.success(`Terdeteksi ${list.length} printer lokal`);
        } else {
          toast.info("Tidak ada printer lokal terdeteksi. Anda tetap dapat mengetik nama printer manual.");
        }
      }
    } catch (err: any) {
      if (!silent) {
        toast.error(err.message || "Gagal mendeteksi printer");
      }
    } finally {
      setDetectingPrinters(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        if (data?.id) {
          const mode: PrinterMode =
            data.printerMode === "cups" || data.printerMode === "network"
              ? data.printerMode
              : "browser";
          setSettings({
            storeName: data.storeName || "Sidomoro",
            storeAddress: data.storeAddress || "",
            storePhone: data.storePhone || "",
            receiptFooter: data.receiptFooter || "Terima kasih telah berbelanja",
            printerMode: mode,
            printerName: data.printerName || "",
            printerIp: data.printerIp || "",
            printerPort: Number(data.printerPort || 9100),
            printerPaperWidth: Number(data.printerPaperWidth) === 80 ? 80 : 58,
            autoPrintReceipt: Boolean(data.autoPrintReceipt),
            autoCutPaper: data.autoCutPaper !== undefined ? Boolean(data.autoCutPaper) : true,
            openCashDrawer: Boolean(data.openCashDrawer),
            telegramBotToken: data.telegramBotToken || "",
            telegramChatId: data.telegramChatId || "",
            lowStockThresholdDefault: Number(data.lowStockThresholdDefault || 5),
            dailyReportTime: data.dailyReportTime || "21:00",
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!loading && settings.printerMode === "cups" && detectedPrinters.length === 0) {
      handleDetectPrinters(true);
    }
  }, [loading, settings.printerMode, detectedPrinters.length, handleDetectPrinters]);

  const handleSave = async () => {
    if (!settings.storeName.trim()) {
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

  const handleTestPrinter = async () => {
    setTestingPrinter(true);
    try {
      const res = await fetch("/api/printer/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName: settings.storeName,
          storeAddress: settings.storeAddress,
          storePhone: settings.storePhone,
          receiptFooter: settings.receiptFooter,
          printerMode: settings.printerMode,
          printerName: settings.printerName,
          printerIp: settings.printerIp,
          printerPort: settings.printerPort,
          printerPaperWidth: settings.printerPaperWidth,
          autoCutPaper: settings.autoCutPaper,
          openCashDrawer: settings.openCashDrawer,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal tes cetak printer");
      toast.success(data.message || "Struk tes berhasil dikirim!");
    } catch (err: any) {
      toast.error(err.message || "Gagal tes cetak printer");
    } finally {
      setTestingPrinter(false);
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
    setSendingDailyReport(true);
    try {
      const res = await fetch("/api/telegram/daily-report", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim rekap harian");
      toast.success(data.message || "Rekap harian berhasil dikirim ke Telegram!");
    } catch (err: any) {
      toast.error(err.message || "Gagal mengirim rekap harian");
    } finally {
      setSendingDailyReport(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 text-black font-sans">
        <div className="h-8 w-2/5 bg-zinc-200 animate-pulse rounded-none border border-black/10" />
        <div className="space-y-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="border-[3px] border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-none animate-pulse">
              <div className="border-b-[3px] border-black p-4 bg-zinc-50 h-16" />
              <div className="p-4 space-y-4">
                <div className="h-4 bg-zinc-200 w-1/4 rounded" />
                <div className="h-10 bg-zinc-200 rounded-none border border-black/10" />
                <div className="h-10 bg-zinc-200 rounded-none border border-black/10" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const printerModes: Array<{
    value: PrinterMode;
    label: string;
    desc: string;
    icon: typeof Globe;
  }> = [
    {
      value: "browser",
      label: "Browser Print",
      desc: "Cetak lewat dialog browser (cocok untuk semua printer / tanpa setup)",
      icon: Globe,
    },
    {
      value: "cups",
      label: "USB / Driver OS (CUPS / Windows)",
      desc: "Direct silent print ESC/POS ke printer yang terpasang di macOS/Linux/Windows",
      icon: Usb,
    },
    {
      value: "network",
      label: "LAN / WiFi Thermal (TCP 9100)",
      desc: "Direct print via IP printer jaringan (Ethernet / WiFi)",
      icon: Wifi,
    },
  ];

  return (
    <div className="space-y-6 text-black font-sans">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-widest">Pengaturan</h1>
          <p className="text-xs font-bold text-zinc-500 uppercase tracking-wide mt-1">Konfigurasi profil toko, printer thermal & integrasi bot</p>
        </div>
      </div>

      {/* Store Info Card */}
      <div className="border-[3px] border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-none">
        <div className="border-b-[3px] border-black p-4 bg-zinc-50 flex items-center gap-2.5">
          <Store className="h-5 w-5 text-black stroke-[2.5px]" />
          <div>
            <h2 className="font-black text-xs uppercase tracking-wider text-black">INFORMASI TOKO</h2>
            <p className="text-[10px] font-bold text-zinc-500 uppercase mt-0.5">Identitas toko yang dicetak pada struk & laporan</p>
          </div>
        </div>
        <div className="p-4 space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-black uppercase text-black block">Nama Toko</label>
            <input
              value={settings.storeName}
              onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
              placeholder="Contoh: Toko Sembako Makmur..."
              className="w-full p-2.5 border-2 border-black bg-white text-black font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-black uppercase text-black block">Alamat Toko</label>
            <input
              value={settings.storeAddress}
              onChange={(e) => setSettings({ ...settings, storeAddress: e.target.value })}
              placeholder="Contoh: Jl. Merdeka No. 12, Yogyakarta"
              className="w-full p-2.5 border-2 border-black bg-white text-black font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-black uppercase text-black block">Nomor Telepon</label>
              <input
                value={settings.storePhone}
                onChange={(e) => setSettings({ ...settings, storePhone: e.target.value })}
                placeholder="Contoh: 0812-3456-7890"
                className="w-full p-2.5 border-2 border-black bg-white text-black font-mono font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-black uppercase text-black block">Pesan Footer Struk</label>
              <input
                value={settings.receiptFooter}
                onChange={(e) => setSettings({ ...settings, receiptFooter: e.target.value })}
                placeholder="Terima kasih telah berbelanja"
                className="w-full p-2.5 border-2 border-black bg-white text-black font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Thermal Printer Card */}
      <div className="border-[3px] border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-none">
        <div className="border-b-[3px] border-black p-4 bg-zinc-50 flex items-center gap-2.5">
          <Printer className="h-5 w-5 text-black stroke-[2.5px]" />
          <div>
            <h2 className="font-black text-xs uppercase tracking-wider text-black">PRINTER THERMAL LOKAL</h2>
            <p className="text-[10px] font-bold text-zinc-500 uppercase mt-0.5">Konfigurasi cetak struk 58mm / 80mm (Browser, USB CUPS/Windows, LAN TCP 9100)</p>
          </div>
        </div>
        <div className="p-4 space-y-5">
          {/* Printer Mode Selector */}
          <div className="space-y-2">
            <label className="text-xs font-black uppercase text-black block">Mode Printer</label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {printerModes.map((item) => {
                const Icon = item.icon;
                const active = settings.printerMode === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setSettings({ ...settings, printerMode: item.value })}
                    className={`text-left p-3 border-2 border-black rounded-none transition-all cursor-pointer ${
                      active
                        ? "bg-[#1E3FCF] text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
                        : "bg-white text-black hover:bg-zinc-50 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className="h-4 w-4 stroke-[2.5px] shrink-0" />
                      <span className="font-black text-[11px] uppercase tracking-wide">{item.label}</span>
                    </div>
                    <p className={`text-[10px] font-bold leading-snug ${active ? "text-white/90" : "text-zinc-500"}`}>
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* CUPS / Windows Spooler Config */}
          {settings.printerMode === "cups" && (
            <div className="p-3.5 border-2 border-black bg-zinc-50 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <label className="text-xs font-black uppercase text-black block">Pilih Printer Lokal</label>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase">
                    Sistem terdeteksi: <span className="font-mono text-black">{printerPlatform || "lokal"}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDetectPrinters(false)}
                  disabled={detectingPrinters}
                  className="flex items-center justify-center gap-2 px-3 py-1.5 border-2 border-black bg-white text-black font-black uppercase text-[10px] tracking-wider rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-zinc-100 active:translate-y-[1px] active:shadow-none transition-all disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 stroke-[2.5px] ${detectingPrinters ? "animate-spin" : ""}`} />
                  {detectingPrinters ? "Mendeteksi..." : "Deteksi Printer"}
                </button>
              </div>

              {detectedPrinters.length > 0 && (
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-zinc-600 block">Printer Terdeteksi</label>
                  <select
                    value={detectedPrinters.some((p) => p.name === settings.printerName) ? settings.printerName : ""}
                    onChange={(e) => {
                      if (e.target.value) {
                        setSettings({ ...settings, printerName: e.target.value });
                      }
                    }}
                    className="w-full p-2.5 border-2 border-black bg-white text-black font-mono font-bold focus:outline-none rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
                  >
                    <option value="">-- Pilih printer terdeteksi --</option>
                    {detectedPrinters.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name} ({p.status}){p.isDefault ? " [DEFAULT]" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-zinc-600 block">Nama Printer (Manual / Fallback)</label>
                <input
                  value={settings.printerName}
                  onChange={(e) => setSettings({ ...settings, printerName: e.target.value })}
                  placeholder="Contoh: POS-58 atau EPSON_TM-T82"
                  className="w-full p-2.5 border-2 border-black bg-white text-black font-mono font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
                />
                {detectedPrinters.length === 0 && (
                  <p className="text-[10px] font-bold text-zinc-500">
                    Belum ada printer terdeteksi. Pastikan driver printer sudah terpasang di OS, lalu klik Deteksi Printer atau ketik nama antrean printer.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Network TCP 9100 Config */}
          {settings.printerMode === "network" && (
            <div className="p-3.5 border-2 border-black bg-zinc-50 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-black uppercase text-black block">IP Printer</label>
                <input
                  value={settings.printerIp}
                  onChange={(e) => setSettings({ ...settings, printerIp: e.target.value })}
                  placeholder="192.168.1.100"
                  className="w-full p-2.5 border-2 border-black bg-white text-black font-mono font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-black uppercase text-black block">Port</label>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={settings.printerPort}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      printerPort: parseInt(e.target.value, 10) || 9100,
                    })
                  }
                  placeholder="9100"
                  className="w-full p-2.5 border-2 border-black bg-white text-black font-mono font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
                />
              </div>
            </div>
          )}

          {/* Paper Width Toggle */}
          <div className="space-y-2">
            <label className="text-xs font-black uppercase text-black block">Lebar Kertas</label>
            <div className="inline-flex border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              {[58, 80].map((width) => {
                const active = settings.printerPaperWidth === width;
                return (
                  <button
                    key={width}
                    type="button"
                    onClick={() => setSettings({ ...settings, printerPaperWidth: width })}
                    className={`px-5 py-2 text-xs font-black uppercase tracking-wider transition-colors cursor-pointer ${
                      width === 80 ? "border-l-2 border-black" : ""
                    } ${active ? "bg-black text-white" : "bg-white text-black hover:bg-zinc-100"}`}
                  >
                    {width}mm ({width === 80 ? "48 char" : "32 char"})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Printer Options Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <label className="flex items-start gap-2.5 p-3 border-2 border-black bg-white cursor-pointer hover:bg-zinc-50">
              <input
                type="checkbox"
                checked={settings.autoPrintReceipt}
                onChange={(e) => setSettings({ ...settings, autoPrintReceipt: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-black border-2 border-black cursor-pointer"
              />
              <div>
                <span className="text-[11px] font-black uppercase block">Auto-cetak struk setelah bayar</span>
                <span className="text-[10px] font-bold text-zinc-500">Cetak otomatis saat transaksi selesai</span>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 border-2 border-black bg-white cursor-pointer hover:bg-zinc-50">
              <input
                type="checkbox"
                checked={settings.autoCutPaper}
                onChange={(e) => setSettings({ ...settings, autoCutPaper: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-black border-2 border-black cursor-pointer"
              />
              <div>
                <span className="text-[11px] font-black uppercase block">Auto-potong kertas (Auto-cut)</span>
                <span className="text-[10px] font-bold text-zinc-500">Kirim perintah potong parsial ESC/POS</span>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 border-2 border-black bg-white cursor-pointer hover:bg-zinc-50">
              <input
                type="checkbox"
                checked={settings.openCashDrawer}
                onChange={(e) => setSettings({ ...settings, openCashDrawer: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-black border-2 border-black cursor-pointer"
              />
              <div>
                <span className="text-[11px] font-black uppercase block">Buka laci kasir (Cash Drawer)</span>
                <span className="text-[10px] font-bold text-zinc-500">Pulsa RJ11 setelah cetak selesai</span>
              </div>
            </label>
          </div>

          {/* Test Printer Button */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2.5 border-t border-dashed border-black/10">
            <button
              type="button"
              onClick={handleTestPrinter}
              disabled={testingPrinter}
              className="flex items-center justify-center gap-2 px-4 py-2 border-2 border-black bg-white text-black font-black uppercase text-[10px] tracking-wider rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-zinc-100 active:translate-y-[1px] active:shadow-none transition-all disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              <Printer className="h-4 w-4 stroke-[2px]" />
              {testingPrinter ? "Mengirim Tes..." : "Tes Cetak Printer"}
            </button>
            <p className="text-[10px] font-bold text-zinc-400 uppercase">
              Uji cetak dengan konfigurasi saat ini (bisa dicoba sebelum menekan Simpan)
            </p>
          </div>
        </div>
      </div>

      {/* Telegram Notification Card */}
      <div className="border-[3px] border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-none">
        <div className="border-b-[3px] border-black p-4 bg-zinc-50 flex items-center gap-2.5">
          <Bell className="h-5 w-5 text-black stroke-[2.5px]" />
          <div>
            <h2 className="font-black text-xs uppercase tracking-wider text-black">NOTIFIKASI TELEGRAM</h2>
            <p className="text-[10px] font-bold text-zinc-500 uppercase mt-0.5">Laporan omzet otomatis & alert stok kritis</p>
          </div>
        </div>
        <div className="p-4 space-y-4">
          {/* Bot Token */}
          <div className="space-y-1">
            <label className="text-xs font-black uppercase text-black block">Bot Token Telegram</label>
            <input
              type="password"
              value={settings.telegramBotToken}
              onChange={(e) => setSettings({ ...settings, telegramBotToken: e.target.value })}
              placeholder="Contoh: 123456789:ABCdef..."
              className="w-full p-2.5 border-2 border-black bg-white text-black font-mono font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
            />
            <p className="text-[10px] font-bold text-zinc-400 uppercase mt-1">
              Hubungi <span className="font-mono font-black text-black">@BotFather</span> di Telegram untuk membuat bot baru
            </p>
          </div>

          {/* Chat ID */}
          <div className="space-y-1">
            <label className="text-xs font-black uppercase text-black block">Telegram Chat ID</label>
            <input
              value={settings.telegramChatId}
              onChange={(e) => setSettings({ ...settings, telegramChatId: e.target.value })}
              placeholder="Contoh: -100123456789"
              className="w-full p-2.5 border-2 border-black bg-white text-black font-mono font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
            />
            <p className="text-[10px] font-bold text-zinc-400 uppercase mt-1">
              Gunakan Chat ID group, channel, atau akun pribadi (dapatkan via <span className="font-mono font-black text-black">@userinfobot</span>)
            </p>
          </div>

          {/* Test Telegram & Manual Daily Report buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center flex-wrap gap-3 pt-2.5 border-t border-dashed border-black/10">
            <button 
              type="button"
              onClick={handleTestTelegram} 
              disabled={testing || !settings.telegramBotToken || !settings.telegramChatId}
              className="flex items-center justify-center gap-2 px-4 py-2 border-2 border-black bg-white text-black font-black uppercase text-[10px] tracking-wider rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-zinc-100 active:translate-y-[1px] active:shadow-none transition-all disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              <Send className="h-4 w-4 stroke-[2px]" />
              {testing ? "Mengirim..." : "Kirim Pesan Tes"}
            </button>
            <button
              type="button"
              onClick={handleSendDailyReport}
              disabled={sendingDailyReport || !settings.telegramBotToken || !settings.telegramChatId}
              className="flex items-center justify-center gap-2 px-4 py-2 border-2 border-black bg-yellow-300 text-black font-black uppercase text-[10px] tracking-wider rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-400 active:translate-y-[1px] active:shadow-none transition-all disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              <FileText className="h-4 w-4 stroke-[2px]" />
              {sendingDailyReport ? "Mengirim Rekap..." : "Kirim Rekap Hari Ini Sekarang"}
            </button>
            <p className="text-[10px] font-bold text-zinc-400 uppercase">
              Uji integrasi bot atau kirim rekap penjualan hari ini secara manual
            </p>
          </div>
        </div>
      </div>

      {/* Schedules and Thresholds Card */}
      <div className="border-[3px] border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] rounded-none">
        <div className="border-b-[3px] border-black p-4 bg-zinc-50 flex items-center gap-2.5">
          <Clock className="h-5 w-5 text-black stroke-[2.5px]" />
          <div>
            <h2 className="font-black text-xs uppercase tracking-wider text-black">JADWAL & AMBANG BATAS</h2>
            <p className="text-[10px] font-bold text-zinc-500 uppercase mt-0.5">Pengaturan waktu rekapitulasi & ambang stok</p>
          </div>
        </div>
        <div className="p-4 space-y-4">
          {/* Jam Laporan Harian */}
          <div className="space-y-1">
            <label className="text-xs font-black uppercase text-black block">Waktu Pengiriman Rekap Harian</label>
            <input
              type="time"
              value={settings.dailyReportTime}
              onChange={(e) => setSettings({ ...settings, dailyReportTime: e.target.value })}
              className="w-full p-2.5 border-2 border-black bg-white text-black font-mono font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
            />
            <p className="text-[10px] font-bold text-zinc-400 uppercase mt-1">
              Sistem akan otomatis mengirim rekap penjualan harian ke Telegram setiap jam ini
            </p>
          </div>

          {/* Ambang Batas Stok Minimum */}
          <div className="space-y-1">
            <label className="text-xs font-black uppercase text-black block">Ambang Batas Stok Minimum Default</label>
            <input
              type="number"
              min="0"
              value={settings.lowStockThresholdDefault}
              onChange={(e) => setSettings({ ...settings, lowStockThresholdDefault: parseFloat(e.target.value) || 0 })}
              className="w-full p-2.5 border-2 border-black bg-white text-black font-mono font-bold focus:outline-none focus:bg-zinc-50 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs"
            />
            <p className="text-[10px] font-bold text-zinc-400 uppercase mt-1">
              Ambang batas default untuk barang baru. Alert dipicu jika stok berada di bawah angka ini.
            </p>
          </div>
        </div>
      </div>

      {/* Save Settings Button */}
      <div className="flex justify-end pt-2">
        <button 
          onClick={handleSave} 
          disabled={saving} 
          className="flex items-center gap-2 px-6 py-3.5 border-[3px] border-black bg-[#1E3FCF] text-white font-black uppercase text-sm rounded-none shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer"
        >
          <Save className="h-5 w-5 stroke-[2.5px]" />
          {saving ? "Menyimpan..." : "Simpan Pengaturan"}
        </button>
      </div>

    </div>
  );
}