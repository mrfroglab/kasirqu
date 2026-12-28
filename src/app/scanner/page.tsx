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
} from "lucide-react";
import { formatRupiah } from "@/lib/utils";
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

function RemoteScannerInner() {
  const searchParams = useSearchParams();
  const initialSession = (searchParams.get("session") || "").toUpperCase();

  const [sessionInput, setSessionInput] = useState(initialSession);
  const [activeSession, setActiveSession] = useState(initialSession);
  const [deviceName] = useState("Samsung Android");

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
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [manualBarcode, setManualBarcode] = useState("");
  const [emitting, setEmitting] = useState(false);
  const [lastResult, setLastResult] = useState<ScanResultItem | null>(null);
  const [history, setHistory] = useState<ScanResultItem[]>([]);

  const scannerRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null);
  const isRunningRef = useRef(false);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const activeSessionRef = useRef(activeSession);
  activeSessionRef.current = activeSession;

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
          setStatusError("Tidak dapat menghubungi server PC");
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
      await stopCamera();
      setCameraStarting(true);
      setCameraError(null);

      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
          "html5-qrcode"
        );

        let cameraTarget: string | MediaTrackConstraints = {
          facingMode: "environment",
        };

        try {
          const list = await Html5Qrcode.getCameras();
          if (list && list.length > 0) {
            const mapped = list.map((d, idx) => ({
              id: d.id,
              label: d.label || `Kamera ${idx + 1}`,
            }));
            setCameras(mapped);

            const targetId =
              preferredCameraId && mapped.some((c) => c.id === preferredCameraId)
                ? preferredCameraId
                : mapped.find((c) =>
                    /back|rear|environment|belakang/i.test(c.label)
                  )?.id || mapped[0].id;

            setSelectedCameraId(targetId);
            cameraTarget = targetId;
          }
        } catch {
          // Fallback to facingMode: environment constraint
        }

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
            qrbox: { width: 260, height: 140 },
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
        if (typeof window !== "undefined" && !window.isSecureContext) {
          setCameraError(
            "Kamera diblokir browser karena koneksi HTTP tidak aman. Sambungkan HP via USB dan jalankan: adb reverse tcp:3000 tcp:3000 lalu buka http://localhost:3000/scanner, atau aktifkan chrome://flags/#unsafely-treat-insecure-origin-as-secure."
          );
        } else if (/notallowed|permission/i.test(msg)) {
          setCameraError(
            "Izin kamera ditolak. Buka pengaturan situs di Chrome lalu izinkan Kamera untuk halaman ini."
          );
        } else {
          setCameraError(`Gagal membuka kamera: ${msg}`);
        }
      } finally {
        setCameraStarting(false);
      }
    },
    [emitBarcode, stopCamera]
  );

  // Auto-start camera when session is connected
  useEffect(() => {
    if (activeSession && connectionState === "connected" && !cameraActive && !cameraStarting && !cameraError) {
      void startCamera();
    }
  }, [activeSession, connectionState, cameraActive, cameraStarting, cameraError, startCamera]);

  // Clean up camera on unmount
  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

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
    <div className="min-h-screen bg-[#FAF9F6] text-black font-sans p-3 pb-10 max-w-md mx-auto space-y-3">
      {/* Header Bar */}
      <header className="border-[3px] border-black bg-[#FFD400] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 border-2 border-black bg-white shrink-0">
            <ScanBarcode className="h-5 w-5 stroke-[2.5px] text-black" />
          </div>
          <div className="min-w-0">
            <h1 className="font-black text-sm uppercase tracking-wider leading-tight truncate">
              KasirQu Scanner
            </h1>
            <p className="text-[10px] font-bold uppercase text-black/75 truncate">
              Remote HP {activeSession ? `• ${activeSession}` : ""}
            </p>
          </div>
        </div>

        {connectionState === "connected" ? (
          <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 border-2 border-black bg-[#22C55E] text-white font-black uppercase text-[10px]">
            <Wifi className="h-3.5 w-3.5 stroke-[2.5px]" />
            Terhubung
          </span>
        ) : connectionState === "invalid" ? (
          <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 border-2 border-black bg-[#EF4444] text-white font-black uppercase text-[10px]">
            <WifiOff className="h-3.5 w-3.5 stroke-[2.5px]" />
            Invalid
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 border-2 border-black bg-white text-black font-black uppercase text-[10px]">
            <WifiOff className="h-3.5 w-3.5 stroke-[2.5px] text-zinc-500" />
            Offline
          </span>
        )}
      </header>

      {/* Pairing Code Input (shown when missing or invalid) */}
      {(!activeSession || connectionState === "invalid") && (
        <form
          onSubmit={handleConnectPairing}
          className="border-[3px] border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-4 space-y-3"
        >
          <div>
            <h2 className="font-black text-xs uppercase tracking-wider">
              Masukkan Kode Pairing
            </h2>
            <p className="text-[11px] font-bold text-zinc-600 mt-0.5">
              Lihat 6 karakter kode di menu Kasir → Scan HP Android di PC.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              value={sessionInput}
              onChange={(e) => setSessionInput(e.target.value.toUpperCase())}
              placeholder="Contoh: KSR842"
              maxLength={8}
              className="flex-1 h-11 px-3 border-2 border-black bg-white font-mono font-black text-base uppercase tracking-widest rounded-none focus:outline-none focus:bg-zinc-50"
            />
            <button
              type="submit"
              className="h-11 px-4 border-2 border-black bg-[#1E3FCF] text-white font-black uppercase text-xs rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-[1px] active:shadow-none cursor-pointer"
            >
              Sambung
            </button>
          </div>
          {statusError && (
            <p className="text-[11px] font-black text-red-600 flex items-center gap-1.5">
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
          <div className="flex items-center justify-between px-1 text-[11px] font-bold text-zinc-700">
            <span>
              Kasir desktop aktif:{" "}
              <strong className="font-mono text-black">{desktopCount}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                void stopCamera();
                setActiveSession("");
                setConnectionState("idle");
              }}
              className="underline font-black text-[#1E3FCF] uppercase text-[10px] cursor-pointer"
            >
              Ganti Kode
            </button>
          </div>

          {/* Camera Viewfinder Card */}
          <div className="border-[3px] border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
            <div className="relative bg-zinc-950 min-h-[240px] flex items-center justify-center">
              <div id="remote-scanner-viewport" className="w-full" />

              {cameraStarting && (
                <div className="absolute inset-0 bg-zinc-950/90 flex flex-col items-center justify-center gap-2 text-white p-4">
                  <Loader2 className="h-7 w-7 animate-spin text-[#FFD400]" />
                  <p className="text-xs font-black uppercase">
                    Membuka Kamera Belakang...
                  </p>
                </div>
              )}

              {cameraError && (
                <div className="absolute inset-0 bg-zinc-950 text-white p-4 flex flex-col items-center justify-center text-center gap-2.5">
                  <AlertTriangle className="h-7 w-7 text-[#FFD400]" />
                  <p className="text-[11px] font-bold leading-relaxed">
                    {cameraError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void startCamera(selectedCameraId)}
                    className="px-3 py-1.5 border-2 border-black bg-[#FFD400] text-black font-black uppercase text-[10px] rounded-none cursor-pointer"
                  >
                    Coba Buka Kamera Lagi
                  </button>
                </div>
              )}

              {!cameraActive && !cameraStarting && !cameraError && (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="flex items-center gap-2 px-4 py-2.5 border-2 border-black bg-[#FFD400] text-black font-black uppercase text-xs rounded-none shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
                >
                  <Camera className="h-4 w-4 stroke-[2.5px]" />
                  Aktifkan Kamera
                </button>
              )}
            </div>

            {/* Camera Controls */}
            <div className="p-2.5 border-t-[3px] border-black bg-zinc-50 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleToggleTorch()}
                disabled={!torchSupported || !cameraActive}
                className="flex-1 h-10 flex items-center justify-center gap-1.5 border-2 border-black bg-white text-black font-black uppercase text-[11px] rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-[1px] active:shadow-none disabled:opacity-40 cursor-pointer"
              >
                {torchOn ? (
                  <>
                    <FlashlightOff className="h-4 w-4 stroke-[2.5px]" />
                    Matikan Flash
                  </>
                ) : (
                  <>
                    <Flashlight className="h-4 w-4 stroke-[2.5px]" />
                    Flash
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleSwitchCamera()}
                disabled={cameras.length < 2}
                className="flex-1 h-10 flex items-center justify-center gap-1.5 border-2 border-black bg-[#FFD400] text-black font-black uppercase text-[11px] rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-[1px] active:shadow-none disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className="h-4 w-4 stroke-[2.5px]" />
                Ganti Kamera
              </button>
            </div>
          </div>

          {/* Manual / Paste Barcode Input */}
          <form
            onSubmit={handleManualSubmit}
            className="border-[3px] border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-3 space-y-2"
          >
            <label className="block text-[10px] font-black uppercase tracking-wider text-black">
              Input Manual / Paste Barcode
            </label>
            <div className="flex gap-2">
              <input
                value={manualBarcode}
                onChange={(e) => setManualBarcode(e.target.value)}
                placeholder="Ketik / tempel angka barcode..."
                className="flex-1 h-11 px-3 border-2 border-black bg-white font-mono font-bold text-sm rounded-none focus:outline-none focus:bg-zinc-50"
              />
              <button
                type="submit"
                disabled={emitting || !manualBarcode.trim()}
                className="h-11 px-4 border-2 border-black bg-[#1E3FCF] text-white font-black uppercase text-xs rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-[1px] active:shadow-none disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                <Send className="h-4 w-4 stroke-[2.5px]" />
                Kirim
              </button>
            </div>
          </form>

          {/* Last Scanned Result Card */}
          {lastResult && (
            <div
              className={`border-[3px] border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-3.5 ${
                lastResult.product ? "bg-[#22C55E] text-white" : "bg-[#FFD400] text-black"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {lastResult.product ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 stroke-[2.5px]" />
                  ) : (
                    <PackageX className="h-5 w-5 shrink-0 stroke-[2.5px]" />
                  )}
                  <span className="text-[10px] font-black uppercase tracking-wider">
                    {lastResult.product
                      ? "Terkirim ke Kasir"
                      : "Barcode Belum Terdaftar"}
                  </span>
                </div>
                <span className="font-mono text-[10px] font-black opacity-90">
                  {lastResult.timestamp}
                </span>
              </div>

              {lastResult.product ? (
                <div className="mt-2 border-2 border-black bg-white text-black p-2.5">
                  <p className="font-black text-sm uppercase leading-tight">
                    {lastResult.product.name}
                  </p>
                  <div className="flex items-center justify-between mt-1.5 font-mono text-xs font-black">
                    <span className="text-[#1E3FCF]">
                      {formatRupiah(lastResult.product.sellPrice)}
                    </span>
                    <span className="text-zinc-700">
                      Stok: {lastResult.product.stock} {lastResult.product.unit}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono text-zinc-500 mt-1">
                    {lastResult.barcode}
                  </p>
                </div>
              ) : (
                <div className="mt-2 border-2 border-black bg-white text-black p-2.5">
                  <p className="font-mono text-sm font-black">
                    {lastResult.barcode}
                  </p>
                  <p className="text-[11px] font-bold text-zinc-600 mt-0.5">
                    Barcode dikirim ke PC, tetapi belum terdaftar di database
                    produk.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Scan History */}
          {history.length > 0 && (
            <div className="border-[3px] border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-black">
                <History className="h-3.5 w-3.5 stroke-[2.5px]" />
                Riwayat Scan Terakhir ({history.length})
              </div>
              <div className="divide-y-2 divide-black/10">
                {history.map((item, idx) => (
                  <div
                    key={`${item.barcode}-${item.timestamp}-${idx}`}
                    className="py-1.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-black uppercase truncate">
                        {item.product ? item.product.name : "Belum terdaftar"}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-500">
                        {item.barcode}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {item.product ? (
                        <p className="font-mono font-black text-[#1E3FCF]">
                          {formatRupiah(item.product.sellPrice)}
                        </p>
                      ) : (
                        <span className="inline-block px-1.5 py-0.5 border border-black bg-[#FFD400] text-[9px] font-black uppercase">
                          Baru
                        </span>
                      )}
                      <p className="text-[9px] font-mono text-zinc-500">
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
    </div>
  );
}

export default function RemoteScannerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
          <Loader2 className="h-8 w-8 animate-spin text-[#1E3FCF]" />
        </div>
      }
    >
      <RemoteScannerInner />
    </Suspense>
  );
}
