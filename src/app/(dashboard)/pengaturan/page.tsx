"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Save, Send, Store, Clock, Bell, ShieldCheck } from "lucide-react";

interface SettingsData {
  storeName: string;
  telegramBotToken: string;
  telegramChatId: string;
  lowStockThresholdDefault: number;
  dailyReportTime: string;
}

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [settings, setSettings] = useState<SettingsData>({
    storeName: "KasirQu Store",
    telegramBotToken: "",
    telegramChatId: "",
    lowStockThresholdDefault: 5,
    dailyReportTime: "21:00",
  });

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        if (data?.id) {
          setSettings({
            storeName: data.storeName || "KasirQu Store",
            telegramBotToken: data.telegramBotToken || "",
            telegramChatId: data.telegramChatId || "",
            lowStockThresholdDefault: Number(data.lowStockThresholdDefault || 5),
            dailyReportTime: data.dailyReportTime || "21:00",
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

        {/* 3-Column Stats Strip (Reference Image 1) */}
        <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="rounded-2xl bg-white/8 px-4 py-3 text-center">
            <p className="text-lg font-extrabold tabular-nums">
              {settings.lowStockThresholdDefault}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5">Min. Stok Default</p>
          </div>
          <div className="rounded-2xl bg-white/8 px-4 py-3 text-center">
            <p className="text-lg font-extrabold tabular-nums">{settings.dailyReportTime}</p>
            <p className="text-[11px] text-slate-300 mt-0.5">Jam Rekap</p>
          </div>
          <div className="rounded-2xl bg-white/8 px-4 py-3 text-center">
            <p className="text-lg font-extrabold">{botConfigured ? "Aktif" : "Off"}</p>
            <p className="text-[11px] text-slate-300 mt-0.5">Bot Telegram</p>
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
            <p className="text-xs text-slate-400">Nama toko yang ditampilkan pada struk & laporan</p>
          </div>
        </div>
        <div className="p-6">
          <label className="text-xs font-semibold text-slate-600 block mb-1.5">Nama Toko</label>
          <input
            value={settings.storeName}
            onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
            placeholder="Contoh: Toko Sembako Makmur"
            className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-sm font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10"
          />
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
            <p className="text-xs text-slate-400">Rekap omzet harian otomatis & alert stok menipis</p>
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
            <p className="text-[11px] text-slate-400">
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

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              onClick={handleTestTelegram}
              disabled={testing || !botConfigured}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#EEF0FF] text-[#5B5CE6] hover:bg-[#E0E3FF] font-semibold text-xs disabled:opacity-45 cursor-pointer transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              {testing ? "Mengirim..." : "Kirim Pesan Tes"}
            </button>
            <p className="text-xs text-slate-400">
              Uji koneksi bot Telegram sebelum menyimpan jadwal.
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
            <p className="text-xs text-slate-400">Waktu rekap harian & batas minimum stok default</p>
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
          className="inline-flex items-center gap-2 rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white font-semibold text-sm px-7 py-3.5 shadow-[0_10px_24px_-6px_rgba(21,29,59,0.45)] active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? "Menyimpan..." : "Simpan Pengaturan"}
        </button>
      </div>
    </div>
  );
}
