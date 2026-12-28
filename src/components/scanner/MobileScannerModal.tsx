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
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export interface MobileScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ScannerSessionPayload {
  sessionId: string;
  lanIps: string[];
  wifiUrl: string;
  adbUrl: string;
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
}: MobileScannerModalProps) {
  const [data, setData] = useState<ScannerSessionPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchSession = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch("/api/scanner/session", { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat sesi pairing");
      const json = (await res.json()) as ScannerSessionPayload;
      setData(json);
    } catch {
      if (showSpinner) {
        toast.error("Gagal memuat sesi scanner HP");
      }
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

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
      <DialogContent className="border-[3px] border-black bg-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] rounded-none text-black max-w-xl p-5 max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-black text-base uppercase tracking-wider text-black">
            <Smartphone className="h-5 w-5 stroke-[2.5px] text-[#1E3FCF]" />
            Hubungkan Scanner HP Android
          </DialogTitle>
        </DialogHeader>

        {loading && !data ? (
          <div className="py-14 flex flex-col items-center justify-center gap-2">
            <Loader2 className="h-7 w-7 animate-spin text-[#1E3FCF]" />
            <p className="text-xs font-black uppercase text-zinc-600">
              Menyiapkan kode pairing...
            </p>
          </div>
        ) : data ? (
          <div className="space-y-4 pt-1">
            {/* Pairing Code + Status Header */}
            <div className="border-2 border-black bg-[#FFD400] p-3 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-black/80">
                  Kode Pairing Aktif
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-2xl font-black tracking-[0.22em] text-black">
                    {data.sessionId}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(data.sessionId, "code", "Kode pairing")
                    }
                    className="p-1.5 border-2 border-black bg-white text-black hover:bg-zinc-100 rounded-none cursor-pointer"
                    title="Salin kode"
                  >
                    {copiedKey === "code" ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.5px] text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 stroke-[2.5px]" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {data.status.mobileConnected ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border-2 border-black bg-[#22C55E] text-white font-black uppercase text-[10px]">
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                    HP Terhubung (
                    {data.status.mobileDevices[0]?.deviceName || "Android"})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border-2 border-black bg-white text-black font-black uppercase text-[10px]">
                    <Radio className="h-3.5 w-3.5 text-zinc-400" />
                    Menunggu HP...
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleRotate}
                  disabled={rotating}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border-2 border-black bg-white text-black font-black uppercase text-[10px] rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-zinc-100 active:translate-y-[1px] active:shadow-none transition-all disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 stroke-[2.5px] ${rotating ? "animate-spin" : ""}`}
                  />
                  Ganti Kode
                </button>
              </div>
            </div>

            <div className="text-[11px] font-bold text-zinc-600 flex items-center justify-between px-0.5">
              <span>
                Tab Kasir/Desktop tersambung:{" "}
                <span className="font-mono font-black text-black">
                  {data.status.desktopCount}
                </span>
              </span>
              <span className="text-zinc-500">Auto-refresh tiap 4 detik</span>
            </div>

            {/* Connection Mode Tabs */}
            <Tabs defaultValue="usb" className="w-full">
              <TabsList className="grid w-full grid-cols-2 h-auto p-1 border-2 border-black bg-zinc-100 rounded-none">
                <TabsTrigger
                  value="usb"
                  className="flex items-center justify-center gap-1.5 py-2 text-[11px] font-black uppercase rounded-none data-[state=active]:bg-[#1E3FCF] data-[state=active]:text-white data-[state=active]:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                >
                  <Usb className="h-3.5 w-3.5 stroke-[2.5px]" />
                  USB Samsung (Termudah)
                </TabsTrigger>
                <TabsTrigger
                  value="wifi"
                  className="flex items-center justify-center gap-1.5 py-2 text-[11px] font-black uppercase rounded-none data-[state=active]:bg-[#1E3FCF] data-[state=active]:text-white data-[state=active]:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                >
                  <Wifi className="h-3.5 w-3.5 stroke-[2.5px]" />
                  WiFi LAN
                </TabsTrigger>
              </TabsList>

              {/* USB ADB Reverse Tab */}
              <TabsContent value="usb" className="mt-3 space-y-3">
                <div className="border-2 border-black bg-zinc-50 p-3 flex flex-col sm:flex-row items-center gap-4">
                  <div className="border-2 border-black bg-white p-2 shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={data.qrAdbDataUrl}
                      alt="QR Scanner USB Samsung"
                      className="w-36 h-36 block"
                    />
                  </div>
                  <div className="space-y-2 text-xs min-w-0 flex-1 w-full">
                    <p className="font-black uppercase text-[#1E3FCF]">
                      Kamera Langsung Jalan di Chrome Android!
                    </p>
                    <p className="font-bold text-zinc-700 leading-relaxed">
                      Chrome Android mengizinkan akses kamera di{" "}
                      <span className="font-mono text-black">http://localhost</span>{" "}
                      tanpa sertifikat HTTPS.
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-[11px] font-bold text-zinc-700">
                      <li>Colok HP Samsung pakai kabel USB (USB Debugging aktif).</li>
                      <li>Jalankan perintah ini di terminal PC:</li>
                    </ol>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 px-2 py-1.5 border-2 border-black bg-black text-[#FFD400] font-mono text-[11px] truncate">
                        {ADB_COMMAND}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(ADB_COMMAND, "adb", "Perintah ADB")
                        }
                        className="shrink-0 p-1.5 border-2 border-black bg-[#FFD400] text-black hover:bg-[#ffe140] cursor-pointer"
                        title="Salin perintah"
                      >
                        {copiedKey === "adb" ? (
                          <Check className="h-4 w-4 stroke-[2.5px]" />
                        ) : (
                          <Copy className="h-4 w-4 stroke-[2.5px]" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={data.adbUrl}
                    className="flex-1 h-9 px-2.5 border-2 border-black bg-white font-mono font-bold text-[11px] text-black rounded-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(data.adbUrl, "adbUrl", "URL USB")
                    }
                    className="h-9 px-3 border-2 border-black bg-white text-black font-black uppercase text-[10px] rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-zinc-100 cursor-pointer flex items-center gap-1"
                  >
                    {copiedKey === "adbUrl" ? (
                      <Check className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Salin
                  </button>
                  <a
                    href={data.adbUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-9 px-2.5 border-2 border-black bg-[#1E3FCF] text-white font-black uppercase text-[10px] rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-blue-700 flex items-center"
                    title="Buka halaman scanner"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </TabsContent>

              {/* WiFi LAN Tab */}
              <TabsContent value="wifi" className="mt-3 space-y-3">
                <div className="border-2 border-black bg-zinc-50 p-3 flex flex-col sm:flex-row items-center gap-4">
                  <div className="border-2 border-black bg-white p-2 shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={data.qrWifiDataUrl}
                      alt="QR Scanner WiFi LAN"
                      className="w-36 h-36 block"
                    />
                  </div>
                  <div className="space-y-2 text-xs min-w-0 flex-1 w-full">
                    <p className="font-black uppercase text-black">
                      Satu Jaringan WiFi dengan PC
                    </p>
                    <p className="text-[11px] font-bold text-zinc-700 leading-relaxed">
                      Scan QR di samping menggunakan HP Samsung yang terhubung ke
                      WiFi yang sama.
                    </p>
                    {data.lanIps.length > 0 && (
                      <p className="text-[11px] font-bold text-zinc-600">
                        IP terdeteksi:{" "}
                        <span className="font-mono text-black">
                          {data.lanIps.join(", ")}
                        </span>
                      </p>
                    )}
                    <div className="p-2 border border-black bg-amber-50 text-[10px] font-bold text-amber-950 leading-relaxed">
                      Jika Chrome memblokir kamera karena HTTP, buka{" "}
                      <span className="font-mono">
                        chrome://flags/#unsafely-treat-insecure-origin-as-secure
                      </span>{" "}
                      dan tambahkan IP di bawah, atau tetap pakai input manual di
                      halaman scanner.
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={data.wifiUrl}
                    className="flex-1 h-9 px-2.5 border-2 border-black bg-white font-mono font-bold text-[11px] text-black rounded-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(data.wifiUrl, "wifiUrl", "URL WiFi")
                    }
                    className="h-9 px-3 border-2 border-black bg-white text-black font-black uppercase text-[10px] rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-zinc-100 cursor-pointer flex items-center gap-1"
                  >
                    {copiedKey === "wifiUrl" ? (
                      <Check className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Salin
                  </button>
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="px-5 py-2 border-2 border-black bg-white text-black font-black uppercase text-xs rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-zinc-100 active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center space-y-3">
            <p className="text-xs font-bold text-red-600">
              Gagal memuat informasi sesi pairing.
            </p>
            <button
              type="button"
              onClick={() => void fetchSession(true)}
              className="px-4 py-2 border-2 border-black bg-[#FFD400] text-black font-black uppercase text-xs rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
