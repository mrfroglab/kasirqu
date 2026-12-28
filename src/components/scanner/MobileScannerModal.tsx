"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Smartphone,
  Wifi,
  Usb,
  RefreshCw,
  Copy,
  Check,
  Radio,
  Loader2,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export interface MobileScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSessionChange?: (sessionId: string) => void;
}

interface ScannerSessionPayload {
  sessionId: string;
  lanIps: string[];
  isProductionHttps?: boolean;
  httpsPort?: number;
  httpsUrl: string;
  wifiUrl: string;
  adbUrl: string;
  qrHttpsDataUrl: string;
  qrWifiDataUrl: string;
  qrAdbDataUrl: string;
  status: {
    active: boolean;
    sessionId: string;
    desktopCount: number;
    mobileConnected: boolean;
    mobileDevices: Array<{ deviceName: string; lastSeenAt: string }>;
    createdAt: string;
    lastActivityAt: string;
  };
}

const ADB_COMMAND = "adb reverse tcp:3000 tcp:3000";

export function MobileScannerModal({
  open,
  onOpenChange,
  onSessionChange,
}: MobileScannerModalProps) {
  const [data, setData] = useState<ScannerSessionPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchSession = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) setLoading(true);
      try {
        const res = await fetch("/api/scanner/session", { cache: "no-store" });
        if (!res.ok) throw new Error("Gagal memuat sesi pairing");
        const json = (await res.json()) as ScannerSessionPayload;
        setData(json);
        onSessionChange?.(json.sessionId);
      } catch {
        if (showSpinner) {
          toast.error("Gagal memuat sesi scanner HP");
        }
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [onSessionChange]
  );

  useEffect(() => {
    if (!open) return;
    void fetchSession(true);
    const interval = setInterval(() => {
      void fetchSession(false);
    }, 4000);
    return () => clearInterval(interval);
  }, [open, fetchSession]);

  const handleRotate = async () => {
    setRotating(true);
    try {
      const res = await fetch("/api/scanner/session", { method: "POST" });
      if (!res.ok) throw new Error("Gagal mereset kode");
      const json = (await res.json()) as ScannerSessionPayload;
      setData(json);
      onSessionChange?.(json.sessionId);
      toast.success(`Kode pairing baru: ${json.sessionId}`);
    } catch {
      toast.error("Gagal membuat kode pairing baru");
    } finally {
      setRotating(false);
    }
  };

  const handleCopy = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} disalin`);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      toast.error("Gagal menyalin ke clipboard");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-xl p-4 sm:p-6 max-h-[90dvh] overflow-y-auto overflow-x-hidden text-[#151D3B]">
        <DialogHeader className="text-left pr-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#5B5CE6] shrink-0">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-[#151D3B]">
                Hubungkan Scanner HP
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                Scan barcode langsung dari iPhone atau HP Android
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading && !data ? (
          <div className="py-14 flex flex-col items-center justify-center gap-2.5">
            <Loader2 className="h-7 w-7 animate-spin text-[#5B5CE6]" />
            <p className="text-xs font-medium text-slate-500">
              Menyiapkan kode pairing...
            </p>
          </div>
        ) : data ? (
          <div className="space-y-4 pt-1 min-w-0 max-w-full">
            {/* Dark Navy Pairing Code Card */}
            <div className="rounded-2xl bg-gradient-to-br from-[#151D3B] via-[#1B254B] to-[#232F5E] text-white p-3.5 sm:p-4 shadow-[0_12px_28px_-10px_rgba(21,29,59,0.45)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0 max-w-full">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-300">
                  Kode Pairing Aktif
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-mono text-xl sm:text-2xl font-extrabold tracking-[0.16em] sm:tracking-[0.22em]">
                    {data.sessionId}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(data.sessionId, "code", "Kode pairing")
                    }
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                    aria-label="Salin kode pairing"
                  >
                    {copiedKey === "code" ? (
                      <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {data.status.mobileConnected ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-semibold text-[11px]">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                    Terhubung ({data.status.mobileDevices[0]?.deviceName || "HP"})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-slate-200 border border-white/15 font-semibold text-[11px]">
                    <Radio className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                    Menunggu HP...
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleRotate}
                  disabled={rotating}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold text-[11px] transition-colors disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`}
                  />
                  Ganti Kode
                </button>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 flex items-center justify-between px-1">
              <span>
                Tab kasir aktif:{" "}
                <span className="font-semibold text-[#151D3B] tabular-nums">
                  {data.status.desktopCount}
                </span>
              </span>
              <span>Auto-refresh tiap 4 detik</span>
            </div>

            {/* Connection Mode Tabs */}
            <Tabs defaultValue="wifi" className="w-full min-w-0 max-w-full">
              {!data.isProductionHttps && (
                <TabsList className="grid w-full grid-cols-2 h-auto p-1 gap-1 rounded-2xl bg-[#F5F7FF] border border-slate-200/70">
                  <TabsTrigger
                    value="wifi"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 px-2 py-2 text-[11px] sm:text-xs font-semibold rounded-xl text-center leading-tight whitespace-normal text-slate-600 data-[state=active]:bg-[#5B5CE6] data-[state=active]:text-white data-[state=active]:shadow-sm"
                  >
                    <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>WiFi HTTPS</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="usb"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 px-2 py-2 text-[11px] sm:text-xs font-semibold rounded-xl text-center leading-tight whitespace-normal text-slate-600 data-[state=active]:bg-[#5B5CE6] data-[state=active]:text-white data-[state=active]:shadow-sm"
                  >
                    <Usb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>USB Android</span>
                  </TabsTrigger>
                </TabsList>
              )}

              {/* WiFi / Production HTTPS Tab */}
              <TabsContent value="wifi" className="mt-3 space-y-3 min-w-0 max-w-full">
                <div className="rounded-2xl bg-[#F8F9FE] border border-slate-200/70 p-3.5 sm:p-4 flex flex-col sm:flex-row items-center gap-3.5 sm:gap-4 min-w-0">
                  <div className="rounded-2xl bg-white p-2.5 border border-slate-200/80 shadow-sm shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={data.qrHttpsDataUrl || data.qrWifiDataUrl}
                      alt="QR Scanner HTTPS"
                      width={144}
                      height={144}
                      className="w-32 h-32 sm:w-36 sm:h-36 block"
                    />
                  </div>
                  <div className="space-y-2 text-xs min-w-0 flex-1 w-full">
                    <div className="inline-flex items-center gap-1.5 text-[#5B5CE6] font-bold">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      {data.isProductionHttps
                        ? "HTTPS Siap Pakai"
                        : "Kamera Live Aktif di iPhone & Samsung"}
                    </div>
                    {data.isProductionHttps ? (
                      <p className="text-slate-600 leading-relaxed">
                        Scan QR dengan kamera iPhone atau Android lalu izinkan
                        akses kamera untuk langsung mulai scan.
                      </p>
                    ) : (
                      <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600 leading-relaxed">
                        <li>Pastikan HP &amp; PC di WiFi yang sama, lalu scan QR.</li>
                        <li>
                          Jika muncul peringatan sertifikat lokal (sekali saja),
                          pilih <strong>Lanjutan / Show Details</strong> lalu{" "}
                          <strong>Lanjutkan / Visit this website</strong>.
                        </li>
                        <li>Izinkan kamera, langsung siap scan!</li>
                      </ol>
                    )}
                    {data.lanIps.length > 0 && !data.isProductionHttps && (
                      <p className="text-[11px] text-slate-500">
                        IP terdeteksi:{" "}
                        <span className="font-mono font-semibold text-[#151D3B]">
                          {data.lanIps.join(", ")}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 min-w-0 w-full">
                  <input
                    readOnly
                    aria-label="URL Scanner HTTPS"
                    value={data.httpsUrl || data.wifiUrl}
                    className="w-0 min-w-0 flex-1 h-11 px-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] font-mono text-[11px] text-[#151D3B]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        data.httpsUrl || data.wifiUrl,
                        "httpsUrl",
                        "URL HTTPS"
                      )
                    }
                    className="h-11 px-3.5 shrink-0 rounded-2xl border border-slate-200 bg-white text-[#151D3B] hover:bg-[#EEF0FF] hover:text-[#5B5CE6] font-semibold text-xs transition-colors inline-flex items-center gap-1.5"
                  >
                    {copiedKey === "httpsUrl" ? (
                      <Check className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Salin
                  </button>
                  <a
                    href={data.httpsUrl || data.wifiUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-11 w-11 shrink-0 rounded-2xl bg-[#EEF0FF] text-[#5B5CE6] hover:bg-[#E0E3FF] inline-flex items-center justify-center transition-colors"
                    aria-label="Buka halaman scanner HTTPS"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>

                {!data.isProductionHttps && data.wifiUrl !== data.httpsUrl && (
                  <div className="rounded-2xl bg-[#FEF5E7] border border-[#D97706]/20 px-3 py-2 text-[11px] text-[#92400E] flex items-center justify-between gap-2 min-w-0 max-w-full overflow-hidden">
                    <span className="min-w-0 flex-1 truncate">
                      Alternatif HTTP (Foto/Manual):{" "}
                      <span className="font-mono">{data.wifiUrl}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(data.wifiUrl, "wifiUrl", "URL HTTP")
                      }
                      className="min-h-[36px] px-2 font-semibold text-[#B45309] hover:underline shrink-0 whitespace-nowrap"
                    >
                      {copiedKey === "wifiUrl" ? "Disalin!" : "Salin HTTP"}
                    </button>
                  </div>
                )}
              </TabsContent>

              {/* USB ADB Reverse Tab */}
              {!data.isProductionHttps && (
                <TabsContent value="usb" className="mt-3 space-y-3 min-w-0 max-w-full">
                  <div className="rounded-2xl bg-[#F8F9FE] border border-slate-200/70 p-3.5 sm:p-4 flex flex-col sm:flex-row items-center gap-3.5 sm:gap-4 min-w-0">
                    <div className="rounded-2xl bg-white p-2.5 border border-slate-200/80 shadow-sm shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={data.qrAdbDataUrl}
                        alt="QR Scanner USB Android"
                        width={144}
                        height={144}
                        className="w-32 h-32 sm:w-36 sm:h-36 block"
                      />
                    </div>
                    <div className="space-y-2 text-xs min-w-0 flex-1 w-full">
                      <p className="font-bold text-[#5B5CE6]">
                        Tanpa Sertifikat di Chrome Android
                      </p>
                      <p className="text-slate-600 leading-relaxed text-[11px]">
                        Chrome Android mengizinkan kamera langsung di{" "}
                        <span className="font-mono font-semibold text-[#151D3B]">
                          http://localhost
                        </span>
                        .
                      </p>
                      <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600">
                        <li>Colok HP Android via USB (USB Debugging aktif).</li>
                        <li>Jalankan perintah ini di terminal PC:</li>
                      </ol>
                      <div className="flex items-center gap-1.5">
                        <code className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-[#151D3B] text-emerald-300 font-mono text-[11px] truncate">
                          {ADB_COMMAND}
                        </code>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(ADB_COMMAND, "adb", "Perintah ADB")
                          }
                          className="shrink-0 h-11 w-11 flex items-center justify-center rounded-xl bg-[#EEF0FF] text-[#5B5CE6] hover:bg-[#E0E3FF] transition-colors"
                          aria-label="Salin perintah ADB"
                        >
                          {copiedKey === "adb" ? (
                            <Check className="h-4 w-4 text-[#16A34A]" aria-hidden="true" />
                          ) : (
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 min-w-0 w-full">
                    <input
                      readOnly
                      aria-label="URL Scanner USB"
                      value={data.adbUrl}
                      className="w-0 min-w-0 flex-1 h-11 px-3 rounded-2xl border border-slate-200 bg-[#F8F9FE] font-mono text-[11px] text-[#151D3B]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(data.adbUrl, "adbUrl", "URL USB")
                      }
                      className="h-11 px-3.5 shrink-0 rounded-2xl border border-slate-200 bg-white text-[#151D3B] hover:bg-[#EEF0FF] hover:text-[#5B5CE6] font-semibold text-xs transition-colors inline-flex items-center gap-1.5"
                    >
                      {copiedKey === "adbUrl" ? (
                        <Check className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Salin
                    </button>
                    <a
                      href={data.adbUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="h-11 w-11 shrink-0 rounded-2xl bg-[#EEF0FF] text-[#5B5CE6] hover:bg-[#E0E3FF] inline-flex items-center justify-center transition-colors"
                      aria-label="Buka halaman scanner USB"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                </TabsContent>
              )}
            </Tabs>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="min-h-[44px] rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white px-6 py-2.5 text-xs font-semibold transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <div className="py-10 text-center space-y-3">
            <p className="text-xs font-medium text-[#EF4444]">
              Gagal memuat informasi sesi pairing.
            </p>
            <button
              type="button"
              onClick={() => void fetchSession(true)}
              className="rounded-full bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white px-5 py-2 text-xs font-semibold cursor-pointer transition-colors"
            >
              Coba Lagi
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
