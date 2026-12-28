"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Camera,
  Flashlight,
  FlashlightOff,
  RefreshCw,
  Send,
  Wifi,
  WifiOff,
  AlertTriangle,
  CheckCircle2,
  PackageX,
  ScanBarcode,
  Loader2,
  History,
  ShieldCheck,
  ImagePlus,
} from "lucide-react";
import { formatRupiah, cn } from "@/lib/utils";
import {
  playScanErrorBeep,
  playScanSuccessBeep,
} from "@/lib/scanner/beep";

interface ScannedProduct {
  id: string;
  name: string;
  sellPrice: number;
  stock: number;
  unit: string;
  barcode?: string | null;
}

interface ScanResultItem {
  barcode: string;
  product: ScannedProduct | null;
  desktopNotified: number;
  timestamp: string;
}

interface CameraOption {
  id: string;
  label: string;
}

function detectDeviceName(): string {
  if (typeof navigator === "undefined") return "HP Scanner";
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Samsung|SM-/i.test(ua)) return "Samsung";
  if (/Android/i.test(ua)) return "Android";
  return "HP Scanner";
}

function isLocalHttpLan(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.protocol !== "http:") return false;
  const host = window.location.hostname.toLowerCase();
  return host !== "localhost" && host !== "127.0.0.1" && host !== "::1";
}

function enforceInlineVideo(containerId: string) {
  const container = document.getElementById(containerId);
  const video = container?.querySelector("video");
  if (!video) return;
  video.setAttribute("playsinline", "true");
  video.setAttribute("webkit-playsinline", "true");
  video.muted = true;
  video.autoplay = true;
  void video.play().catch(() => {
    // Some browsers require direct user gesture
  });
}

function RemoteScannerInner() {
  const searchParams = useSearchParams();
  const initialSession = (searchParams.get("session") || "").toUpperCase();

  const [sessionInput, setSessionInput] = useState(initialSession);
  const [activeSession, setActiveSession] = useState(initialSession);
  const [deviceName, setDeviceName] = useState("HP Scanner");
  const [hasLiveCameraApi, setHasLiveCameraApi] = useState<boolean | null>(null);
  const [httpsUpgradeUrl, setHttpsUpgradeUrl] = useState<string | null>(null);

  const [connectionState, setConnectionState] = useState<
    "idle" | "connecting" | "connected" | "invalid"
  >(initialSession ? "connecting" : "idle");
  const [desktopCount, setDesktopCount] = useState(0);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [cameras, setCameras] = useState<CameraOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [photoScanning, setPhotoScanning] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [manualBarcode, setManualBarcode] = useState("");
  const [emitting, setEmitting] = useState(false);
  const [lastResult, setLastResult] = useState<ScanResultItem | null>(null);
  const [history, setHistory] = useState<ScanResultItem[]>([]);

  const scannerRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const isRunningRef = useRef(false);
  const autoAttemptedRef = useRef(false);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const activeSessionRef = useRef(activeSession);
  activeSessionRef.current = activeSession;

  useEffect(() => {
    setDeviceName(detectDeviceName());
    const secureLive =
      typeof window !== "undefined" &&
      window.isSecureContext &&
      Boolean(navigator.mediaDevices?.getUserMedia);
    setHasLiveCameraApi(secureLive);

    if (!secureLive && isLocalHttpLan()) {
      const target = new URL(window.location.href);
      target.protocol = "https:";
      target.port = "3443";
      setHttpsUpgradeUrl(target.toString());
    } else {
      setHttpsUpgradeUrl(null);
    }
  }, [activeSession]);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (!instance) {
      isRunningRef.current = false;
      setCameraActive(false);
      setTorchOn(false);
      setTorchSupported(false);
      return;
    }

    try {
      if (isRunningRef.current) {
        await instance.stop();
      }
    } catch {
      // Ignore stop errors
    } finally {
      isRunningRef.current = false;
      setCameraActive(false);
      setTorchOn(false);
      setTorchSupported(false);
      try {
        instance.clear();
      } catch {
        // Ignore clear errors
      }
    }
  }, []);

  const emitBarcode = useCallback(
    async (rawBarcode: string) => {
      const barcode = rawBarcode.trim();
      const sessionId = activeSessionRef.current.trim();
      if (!barcode || !sessionId) return;

      setEmitting(true);
      try {
        const res = await fetch("/api/scanner/emit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            barcode,
            deviceName,
          }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          barcode?: string;
          desktopNotified?: number;
          product?: ScannedProduct | null;
        };

        if (res.status === 401) {
          setConnectionState("invalid");
          setStatusError(
            data.error || "Kode pairing tidak valid atau sudah kedaluwarsa"
          );
          playScanErrorBeep();
          return;
        }

        if (!res.ok || !data.ok) {
          playScanErrorBeep();
          setStatusError(data.error || "Gagal mengirim barcode");
          return;
        }

        const entry: ScanResultItem = {
          barcode: data.barcode || barcode,
          product: data.product ?? null,
          desktopNotified: data.desktopNotified ?? 0,
          timestamp: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
        };

        setLastResult(entry);
        setHistory((prev) => [entry, ...prev].slice(0, 5));
        setConnectionState("connected");
        setStatusError(null);
        setDesktopCount(entry.desktopNotified);

        if (typeof navigator !== "undefined" && navigator.vibrate) {
          navigator.vibrate(80);
        }

        if (entry.product) {
          playScanSuccessBeep();
        } else {
          playScanErrorBeep();
        }
      } catch {
        playScanErrorBeep();
        setStatusError("Gagal terhubung ke server kasir");
      } finally {
        setEmitting(false);
      }
    },
    [deviceName]
  );

  // Heartbeat loop every 8 seconds
  useEffect(() => {
    if (!activeSession) {
      setConnectionState("idle");
      return;
    }

    let cancelled = false;
    const sendHeartbeat = async () => {
      try {
        const params = new URLSearchParams({
          session: activeSession,
          device: deviceName,
        });
        const res = await fetch(`/api/scanner/emit?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          ok?: boolean;
          desktopCount?: number;
          error?: string;
        };
        if (cancelled) return;

        if (!res.ok || !data.ok) {
          setConnectionState("invalid");
          setStatusError(
            data.error || "Kode pairing tidak valid atau sudah kedaluwarsa"
          );
          setDesktopCount(0);
          return;
        }

        setConnectionState("connected");
        setDesktopCount(data.desktopCount ?? 0);
        setStatusError(null);
      } catch {
        if (!cancelled) {
          setStatusError("Tidak dapat menghubungi server kasir");
        }
      }
    };

    setConnectionState("connecting");
    void sendHeartbeat();
    const timer = setInterval(() => {
      void sendHeartbeat();
    }, 8_000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeSession, deviceName]);

  const startCamera = useCallback(
    async (preferredCameraId?: string) => {
      if (typeof window === "undefined" || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Browser memblokir live kamera di koneksi HTTP biasa. Buka lewat Mode HTTPS atau gunakan tombol Scan via Foto Kamera di bawah."
        );
        return;
      }

      await stopCamera();
      setCameraStarting(true);
      setCameraError(null);

      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
          "html5-qrcode"
        );

        const cameraTarget: string | MediaTrackConstraints = preferredCameraId
          ? preferredCameraId
          : { facingMode: "environment" };

        const scanner = new Html5Qrcode("remote-scanner-viewport", {
          verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.ITF,
          ],
        });
        scannerRef.current = scanner;

        await scanner.start(
          cameraTarget,
          {
            fps: 12,
            qrbox: (viewfinderWidth: number, viewfinderHeight: number) => ({
              width: Math.max(180, Math.min(280, Math.floor(viewfinderWidth * 0.78))),
              height: Math.max(110, Math.min(165, Math.floor(viewfinderHeight * 0.45))),
            }),
          },
          (decodedText) => {
            const code = decodedText.trim();
            if (!code) return;
            const now = Date.now();
            if (
              lastScanRef.current.code === code &&
              now - lastScanRef.current.at < 1500
            ) {
              return;
            }
            lastScanRef.current = { code, at: now };
            void emitBarcode(code);
          },
          () => {
            // Ignore frame decode misses
          }
        );

        isRunningRef.current = true;
        setCameraActive(true);
        enforceInlineVideo("remote-scanner-viewport");

        // Lazily populate camera list after permission is granted
        try {
          const list = await Html5Qrcode.getCameras();
          if (list && list.length > 0) {
            const mapped = list.map((d, idx) => ({
              id: d.id,
              label: d.label || `Kamera ${idx + 1}`,
            }));
            setCameras(mapped);
            if (preferredCameraId) {
              setSelectedCameraId(preferredCameraId);
            } else {
              const rear = mapped.find((c) =>
                /back|rear|environment|belakang/i.test(c.label)
              );
              setSelectedCameraId(rear?.id || mapped[0].id);
            }
          }
        } catch {
          // Switching cameras is optional
        }

        // Check flashlight / torch capability safely
        try {
          const caps = scanner.getRunningTrackCameraCapabilities();
          const torchFeature = caps?.torchFeature?.();
          setTorchSupported(Boolean(torchFeature?.isSupported?.()));
        } catch {
          setTorchSupported(false);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/notallowed|permission/i.test(msg)) {
          setCameraError(
            "Izin kamera ditolak. Buka pengaturan situs di browser HP lalu izinkan Kamera untuk halaman ini."
          );
        } else if (/notfound|devicenotfound/i.test(msg)) {
          setCameraError("Kamera tidak ditemukan pada perangkat ini.");
        } else {
          setCameraError(
            `Kamera belum bisa dibuka (${msg}). Ketuk tombol di bawah untuk mencoba lagi atau gunakan Scan via Foto Kamera.`
          );
        }
      } finally {
        setCameraStarting(false);
      }
    },
    [emitBarcode, stopCamera]
  );

  // Attempt auto-start once when connected in a secure context
  useEffect(() => {
    if (
      activeSession &&
      connectionState === "connected" &&
      hasLiveCameraApi === true &&
      !autoAttemptedRef.current &&
      !cameraActive &&
      !cameraStarting
    ) {
      autoAttemptedRef.current = true;
      void startCamera();
    }
  }, [activeSession, connectionState, hasLiveCameraApi, cameraActive, cameraStarting, startCamera]);

  // Clean up camera on unmount
  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const handlePhotoScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setPhotoScanning(true);
    setCameraError(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const tempScanner = new Html5Qrcode("photo-scanner-temp", { verbose: false });
      try {
        const decodedText = await tempScanner.scanFile(file, false);
        if (decodedText?.trim()) {
          await emitBarcode(decodedText.trim());
        } else {
          playScanErrorBeep();
          setStatusError("Barcode tidak terbaca dari foto. Coba foto lebih dekat dan terang.");
        }
      } finally {
        try {
          tempScanner.clear();
        } catch {
          // ignore
        }
      }
    } catch {
      playScanErrorBeep();
      setStatusError(
        "Barcode tidak terdeteksi di foto. Pastikan fokus jelas, tidak silau, dan coba lagi."
      );
    } finally {
      setPhotoScanning(false);
    }
  };

  const handleToggleTorch = async () => {
    const instance = scannerRef.current;
    if (!instance || !torchSupported) return;
    try {
      const next = !torchOn;
      await instance.applyVideoConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleSwitchCamera = async () => {
    if (cameras.length < 2) return;
    const idx = cameras.findIndex((c) => c.id === selectedCameraId);
    const next = cameras[(idx + 1) % cameras.length];
    if (next) {
      await startCamera(next.id);
    }
  };

  const handleConnectPairing = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sessionInput.trim().toUpperCase();
    if (!cleaned) return;
    autoAttemptedRef.current = false;
    setCameraError(null);
    setActiveSession(cleaned);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBarcode.trim()) return;
    void emitBarcode(manualBarcode);
    setManualBarcode("");
  };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-[#F5F7FF] text-[#151D3B] font-sans px-3.5 py-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] max-w-md mx-auto space-y-3.5">
      {/* Hidden temp mount for photo barcode decoding */}
      <div id="photo-scanner-temp" className="hidden" aria-hidden="true" />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoScan}
        className="hidden"
      />

      {/* Dark Navy Header Card */}
      <header className="rounded-[26px] bg-gradient-to-br from-[#151D3B] via-[#1B254B] to-[#232F5E] text-white p-4 shadow-[0_14px_34px_-12px_rgba(21,29,59,0.45)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5B5CE6] text-white shadow-md ring-2 ring-white/15 shrink-0">
            <ScanBarcode className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-extrabold text-sm tracking-tight leading-tight truncate">
              KasirQu Scanner
            </h1>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">
              {deviceName} {activeSession ? `• ${activeSession}` : ""}
            </p>
          </div>
        </div>

        {connectionState === "connected" ? (
          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-semibold text-[11px]">
            <Wifi className="h-3.5 w-3.5" />
            Terhubung
          </span>
        ) : connectionState === "connecting" ? (
          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 font-semibold text-[11px]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Menyambung...
          </span>
        ) : connectionState === "invalid" ? (
          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30 font-semibold text-[11px]">
            <WifiOff className="h-3.5 w-3.5" />
            Kode Salah
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-slate-200 border border-white/15 font-semibold text-[11px]">
            <WifiOff className="h-3.5 w-3.5" />
            Belum Terhubung
          </span>
        )}
      </header>

      {/* Pairing Code Input (shown when missing or invalid) */}
      <main className="space-y-3.5 min-w-0">
      {(!activeSession || connectionState === "invalid") && (
        <form
          onSubmit={handleConnectPairing}
          className="rounded-[24px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] p-4 sm:p-5 space-y-3.5 min-w-0"
        >
          <div>
            <h2 className="font-bold text-sm text-[#151D3B]">
              Masukkan Kode Pairing
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lihat 6 karakter kode di menu Kasir → Scan HP pada komputer.
            </p>
          </div>
          <div className="flex gap-2 min-w-0">
            <input
              value={sessionInput}
              onChange={(e) => setSessionInput(e.target.value.toUpperCase())}
              placeholder="Contoh: KSR842"
              maxLength={8}
              className="w-0 min-w-0 flex-1 h-12 px-3.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] font-mono font-bold text-base uppercase tracking-wider sm:tracking-widest text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10"
            />
            <button
              type="submit"
              className="shrink-0 h-12 px-5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs shadow-[0_8px_18px_-6px_rgba(91,92,230,0.5)] active:scale-[0.98] transition-all cursor-pointer"
            >
              Sambung
            </button>
          </div>
          {statusError && (
            <p className="text-xs font-medium text-[#EF4444] flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {statusError}
            </p>
          )}
        </form>
      )}

      {/* Active Scanner UI */}
      {activeSession && connectionState !== "invalid" && (
        <>
          {/* Connection Meta */}
          <div className="flex items-center justify-between px-1.5 text-xs text-slate-500">
            <span>
              Kasir desktop aktif:{" "}
              <strong className="font-semibold text-[#151D3B] tabular-nums">
                {desktopCount}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                void stopCamera();
                autoAttemptedRef.current = false;
                setCameraError(null);
                setActiveSession("");
                setConnectionState("idle");
              }}
              className="min-h-[44px] px-2 font-semibold text-[#5B5CE6] hover:underline"
            >
              Ganti Kode
            </button>
          </div>

          {statusError && (
            <div className="rounded-2xl bg-[#FDE8E8] border border-[#EF4444]/20 px-4 py-2.5 text-xs font-medium text-[#EF4444] flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{statusError}</span>
            </div>
          )}

          {/* Camera Viewfinder Card */}
          <div className="rounded-[24px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] overflow-hidden">
            <div className="p-3 pb-0">
              <div className="relative rounded-2xl bg-[#0F172A] min-h-[260px] overflow-hidden flex items-center justify-center">
                <div id="remote-scanner-viewport" className="w-full h-full min-h-[260px]" />

                {hasLiveCameraApi === false && (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#151D3B] to-[#1E293B] text-white p-5 flex flex-col items-center justify-center text-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5B5CE6]/25 text-[#A5B4FC]">
                      <ShieldCheck className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-bold">
                        Mode HTTPS Diperlukan untuk Kamera Live
                      </p>
                      <p className="text-[11px] text-slate-300 leading-relaxed max-w-xs">
                        Browser HP (iPhone &amp; Samsung) memblokir video kamera
                        pada alamat <span className="font-mono">http://</span>.
                        Pilih salah satu opsi di bawah:
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 w-full max-w-xs pt-1">
                      {httpsUpgradeUrl && (
                        <a
                          href={httpsUpgradeUrl}
                          className="w-full min-h-[44px] inline-flex items-center justify-center py-2.5 px-4 rounded-full bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white text-xs font-semibold transition-colors"
                        >
                          Buka Mode HTTPS (Kamera Live)
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        disabled={photoScanning}
                        className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        {photoScanning ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ImagePlus className="h-4 w-4" />
                        )}
                        {photoScanning ? "Membaca Foto..." : "Scan via Foto Kamera"}
                      </button>
                    </div>
                  </div>
                )}

                {hasLiveCameraApi !== false && cameraStarting && (
                  <div className="absolute inset-0 bg-[#0F172A]/90 flex flex-col items-center justify-center gap-2.5 text-white p-4">
                    <Loader2 className="h-7 w-7 animate-spin text-[#818CF8]" />
                    <p className="text-xs font-semibold">
                      Membuka Kamera Belakang...
                    </p>
                  </div>
                )}

                {hasLiveCameraApi !== false && cameraError && !cameraStarting && (
                  <div className="absolute inset-0 bg-[#151D3B] text-white p-5 flex flex-col items-center justify-center text-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
                      <AlertTriangle className="h-5 w-5" />
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed max-w-xs">
                      {cameraError}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void startCamera(selectedCameraId || undefined)}
                        className="min-h-[44px] px-4 py-2 rounded-full bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs transition-colors"
                      >
                        Ketuk untuk Aktifkan Kamera
                      </button>
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        disabled={photoScanning}
                        className="min-h-[44px] px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-colors"
                      >
                        Scan via Foto
                      </button>
                    </div>
                  </div>
                )}

                {hasLiveCameraApi === true &&
                  !cameraActive &&
                  !cameraStarting &&
                  !cameraError && (
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#5B5CE6] hover:bg-[#4C4DD4] text-white font-semibold text-xs shadow-lg cursor-pointer transition-all active:scale-[0.98]"
                    >
                      <Camera className="h-4 w-4" />
                      Ketuk untuk Aktifkan Kamera
                    </button>
                  )}
              </div>
            </div>

            {/* Camera Controls */}
            <div className="p-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void handleToggleTorch()}
                disabled={!torchSupported || !cameraActive}
                className={cn(
                  "h-11 flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-40",
                  torchOn
                    ? "bg-[#FEF5E7] text-[#D97706] border border-[#D97706]/30"
                    : "bg-[#F8F9FE] text-[#151D3B] border border-slate-200 hover:bg-[#EEF0FF]"
                )}
              >
                {torchOn ? (
                  <FlashlightOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Flashlight className="h-4 w-4" aria-hidden="true" />
                )}
                Flash
              </button>

              <button
                type="button"
                onClick={() => void handleSwitchCamera()}
                disabled={cameras.length < 2}
                className="h-11 flex items-center justify-center gap-1.5 rounded-xl bg-[#F8F9FE] border border-slate-200 text-[#151D3B] hover:bg-[#EEF0FF] font-semibold text-xs transition-all disabled:opacity-40"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Kamera
              </button>

              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={photoScanning}
                className="h-11 flex items-center justify-center gap-1.5 rounded-xl bg-[#EEF0FF] text-[#5B5CE6] hover:bg-[#E0E3FF] font-semibold text-xs transition-all disabled:opacity-50"
              >
                {photoScanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                )}
                Foto
              </button>
            </div>
          </div>

          {/* Manual / Paste Barcode Input */}
          <form
            onSubmit={handleManualSubmit}
            className="rounded-[24px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] p-4 space-y-2.5 min-w-0"
          >
            <label className="block text-xs font-semibold text-slate-600">
              Input Manual / Paste Barcode
            </label>
            <div className="flex gap-2 min-w-0">
              <input
                value={manualBarcode}
                onChange={(e) => setManualBarcode(e.target.value)}
                placeholder="Ketik / paste barcode..."
                className="w-0 min-w-0 flex-1 h-11 px-3.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] font-mono text-sm font-medium text-[#151D3B] focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10"
              />
              <button
                type="submit"
                disabled={emitting || !manualBarcode.trim()}
                className="shrink-0 h-11 px-4 rounded-2xl bg-[#151D3B] hover:bg-[#1E293B] text-white font-semibold text-xs disabled:opacity-45 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                Kirim
              </button>
            </div>
          </form>

          {/* Last Scanned Result Card */}
          {lastResult && (
            <div
              className={cn(
                "rounded-[24px] border p-4 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)]",
                lastResult.product
                  ? "bg-[#E8F8F0] border-[#16A34A]/20"
                  : "bg-[#FEF5E7] border-[#D97706]/25"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={cn(
                    "inline-flex items-center gap-1.5 text-xs font-bold",
                    lastResult.product ? "text-[#16A34A]" : "text-[#D97706]"
                  )}
                >
                  {lastResult.product ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <PackageX className="h-4 w-4 shrink-0" />
                  )}
                  {lastResult.product
                    ? "Terkirim ke Kasir"
                    : "Barcode Belum Terdaftar"}
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  {lastResult.timestamp}
                </span>
              </div>

              {lastResult.product ? (
                <div className="mt-2.5 rounded-2xl bg-white p-3.5 border border-slate-100">
                  <p className="font-bold text-sm text-[#151D3B] leading-snug">
                    {lastResult.product.name}
                  </p>
                  <div className="flex items-center justify-between mt-1.5 text-xs">
                    <span className="font-bold text-[#5B5CE6] tabular-nums">
                      {formatRupiah(lastResult.product.sellPrice)}
                    </span>
                    <span className="text-slate-500">
                      Stok: {lastResult.product.stock} {lastResult.product.unit}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-500 mt-1">
                    {lastResult.barcode}
                  </p>
                </div>
              ) : (
                <div className="mt-2.5 rounded-2xl bg-white p-3.5 border border-slate-100">
                  <p className="font-mono text-sm font-bold text-[#151D3B]">
                    {lastResult.barcode}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Barcode dikirim ke komputer, tetapi belum terdaftar di Produk.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Scan History */}
          {history.length > 0 && (
            <div className="rounded-[24px] bg-white border border-slate-200/70 shadow-[0_6px_24px_-6px_rgba(91,92,230,0.08)] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#151D3B]">
                <History className="h-4 w-4 text-[#5B5CE6]" />
                Riwayat Scan Terakhir ({history.length})
              </div>
              <div className="divide-y divide-slate-100">
                {history.map((item, idx) => (
                  <div
                    key={`${item.barcode}-${item.timestamp}-${idx}`}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#151D3B] truncate">
                        {item.product ? item.product.name : "Belum terdaftar"}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {item.barcode}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {item.product ? (
                        <p className="font-bold text-[#5B5CE6] tabular-nums">
                          {formatRupiah(item.product.sellPrice)}
                        </p>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[#FEF5E7] text-[#B45309] text-[10px] font-semibold">
                          Baru
                        </span>
                      )}
                      <p className="text-[10px] font-mono text-slate-500">
                        {item.timestamp}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      </main>
    </div>
  );
}

export default function RemoteScannerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-[#F5F7FF] flex items-center justify-center p-6">
          <Loader2 className="h-8 w-8 animate-spin text-[#5B5CE6]" />
        </div>
      }
    >
      <RemoteScannerInner />
    </Suspense>
  );
}
