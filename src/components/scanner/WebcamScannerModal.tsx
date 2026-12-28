"use client";

import { useEffect, useId, useRef, useState, useCallback } from "react";
import { Camera, RefreshCw, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { playScanSuccessBeep } from "@/lib/scanner/beep";

export interface WebcamScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScan: (barcode: string) => void;
  mode?: "continuous" | "single";
  title?: string;
  lastScannedLabel?: string | null;
}

interface CameraOption {
  id: string;
  label: string;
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
    // ignore
  });
}

export function WebcamScannerModal({
  open,
  onOpenChange,
  onScan,
  mode = "single",
  title = "Scan Barcode via Webcam",
  lastScannedLabel = null,
}: WebcamScannerModalProps) {
  const reactId = useId();
  const containerId = `webcam-scanner-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  const html5QrRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null);
  const isRunningRef = useRef(false);
  const lastCodeRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const hasCompletedSingleRef = useRef(false);

  const [cameras, setCameras] = useState<CameraOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);

  const stopScanner = useCallback(async () => {
    const instance = html5QrRef.current;
    html5QrRef.current = null;
    if (!instance) {
      isRunningRef.current = false;
      return;
    }

    try {
      if (isRunningRef.current) {
        await instance.stop();
      }
    } catch {
      // Ignore stop errors if already stopped
    } finally {
      isRunningRef.current = false;
      try {
        instance.clear();
      } catch {
        // Ignore clear errors
      }
    }
  }, []);

  // Load camera list when modal opens
  useEffect(() => {
    if (!open) {
      hasCompletedSingleRef.current = false;
      setLastScannedCode(null);
      setError(null);
      void stopScanner();
      return;
    }

    let cancelled = false;
    setStarting(true);
    setError(null);

    const loadCameras = async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const devices = await Html5Qrcode.getCameras();
        if (cancelled) return;

        if (!devices || devices.length === 0) {
          setCameras([]);
          setError(
            "Kamera tidak ditemukan. Pastikan webcam terhubung dan tidak sedang dipakai aplikasi lain."
          );
          setStarting(false);
          return;
        }

        const mapped = devices.map((d, idx) => ({
          id: d.id,
          label: d.label || `Kamera ${idx + 1}`,
        }));
        setCameras(mapped);
        setSelectedCameraId((prev) =>
          prev && mapped.some((c) => c.id === prev) ? prev : mapped[0].id
        );
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (/notallowed|permission/i.test(msg)) {
          setError(
            "Izin kamera ditolak browser. Klik ikon gembok/kamera di address bar lalu izinkan akses kamera."
          );
        } else if (typeof window !== "undefined" && !window.isSecureContext) {
          setError(
            "Browser memblokir kamera karena halaman tidak menggunakan HTTPS atau localhost. Buka lewat http://localhost:3000 atau https://."
          );
        } else {
          setError(`Gagal mengakses daftar kamera: ${msg}`);
        }
        setStarting(false);
      }
    };

    void loadCameras();

    return () => {
      cancelled = true;
    };
  }, [open, stopScanner]);

  // Start/restart scanner when selectedCameraId changes while open
  useEffect(() => {
    if (!open || !selectedCameraId) return;

    let cancelled = false;
    hasCompletedSingleRef.current = false;

    const start = async () => {
      await stopScanner();
      if (cancelled) return;

      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (cancelled) return;

      const el = document.getElementById(containerId);
      if (!el) return;

      setStarting(true);
      setError(null);

      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
          "html5-qrcode"
        );
        if (cancelled) return;

        const scanner = new Html5Qrcode(containerId, {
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
        html5QrRef.current = scanner;

        await scanner.start(
          selectedCameraId,
          {
            fps: 12,
            qrbox: (viewfinderWidth: number, viewfinderHeight: number) => ({
              width: Math.max(180, Math.min(300, Math.floor(viewfinderWidth * 0.72))),
              height: Math.max(110, Math.min(170, Math.floor(viewfinderHeight * 0.48))),
            }),
            aspectRatio: 16 / 9,
          },
          (decodedText) => {
            const code = decodedText.trim();
            if (!code) return;

            if (mode === "single") {
              if (hasCompletedSingleRef.current) return;
              hasCompletedSingleRef.current = true;
              playScanSuccessBeep();
              setLastScannedCode(code);
              onScanRef.current(code);
              void stopScanner().finally(() => {
                onOpenChangeRef.current(false);
              });
              return;
            }

            const now = Date.now();
            if (
              lastCodeRef.current.code === code &&
              now - lastCodeRef.current.at < 1500
            ) {
              return;
            }
            lastCodeRef.current = { code, at: now };
            playScanSuccessBeep();
            setLastScannedCode(code);
            onScanRef.current(code);
          },
          () => {
            // Ignore frame decode misses
          }
        );

        isRunningRef.current = true;
        enforceInlineVideo(containerId);
        if (!cancelled) {
          setStarting(false);
        } else {
          await stopScanner();
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (/notallowed|permission/i.test(msg)) {
          setError(
            "Izin kamera ditolak. Berikan izin kamera di pengaturan browser lalu coba lagi."
          );
        } else if (typeof window !== "undefined" && !window.isSecureContext) {
          setError(
            "Kamera membutuhkan HTTPS atau localhost. Pastikan alamat browser adalah http://localhost:3000 atau https://."
          );
        } else {
          setError(`Gagal menyalakan kamera: ${msg}`);
        }
        setStarting(false);
      }
    };

    void start();

    return () => {
      cancelled = true;
      void stopScanner();
    };
  }, [open, selectedCameraId, containerId, mode, stopScanner]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          void stopScanner();
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-xl p-4 sm:p-6 max-h-[90dvh] overflow-y-auto overflow-x-hidden text-[#151D3B]">
        <DialogHeader className="text-left pr-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#5B5CE6] shrink-0">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-[#151D3B]">
                {title}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                {mode === "continuous"
                  ? "Mode berkelanjutan untuk scan banyak barang sekaligus"
                  : "Arahkan barcode ke kotak kamera untuk mengisi otomatis"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3.5 pt-1">
          {/* Camera Selector */}
          {cameras.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="webcam-camera-select" className="text-xs font-semibold text-slate-600 shrink-0">
                Kamera:
              </label>
              <select
                id="webcam-camera-select"
                value={selectedCameraId}
                onChange={(e) => setSelectedCameraId(e.target.value)}
                className="w-0 min-w-0 flex-1 h-11 px-3.5 rounded-2xl border border-slate-200 bg-[#F8F9FE] text-[#151D3B] font-medium text-xs focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10"
              >
                {cameras.map((cam) => (
                  <option key={cam.id} value={cam.id}>
                    {cam.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const idx = cameras.findIndex((c) => c.id === selectedCameraId);
                  const next = cameras[(idx + 1) % cameras.length];
                  if (next) setSelectedCameraId(next.id);
                }}
                disabled={cameras.length < 2}
                className="h-11 w-11 shrink-0 flex items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#5B5CE6] hover:bg-[#E0E3FF] transition-colors disabled:opacity-40"
                aria-label="Ganti kamera"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Viewfinder */}
          <div className="relative rounded-2xl border border-slate-200 bg-[#0F172A] overflow-hidden min-h-[260px] flex items-center justify-center">
            <div id={containerId} className="w-full" />

            {starting && !error && (
              <div className="absolute inset-0 bg-[#0F172A]/90 flex flex-col items-center justify-center gap-2.5 text-white p-4 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[#818CF8]" />
                <p className="text-xs font-semibold">Menyalakan Kamera...</p>
              </div>
            )}

            {error && (
              <div className="absolute inset-0 bg-[#151D3B] flex flex-col items-center justify-center gap-3 text-white p-5 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EF4444]/20 text-rose-300">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <p className="text-xs font-medium leading-relaxed max-w-sm text-slate-200">
                  {error}
                </p>
                <p className="text-[11px] text-slate-400 max-w-sm">
                  Pastikan browser mengizinkan kamera dan halaman dibuka lewat{" "}
                  <span className="font-mono text-indigo-300">
                    http://localhost:3000
                  </span>{" "}
                  atau HTTPS.
                </p>
              </div>
            )}
          </div>

          {/* Last Scanned Banner */}
          {(lastScannedLabel || lastScannedCode) && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-[#E8F8F0] border border-[#16A34A]/20 text-[#16A34A]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <div className="text-xs font-semibold truncate">
                {lastScannedLabel || `Terbaca: ${lastScannedCode}`}
              </div>
            </div>
          )}

          {/* Mode hint & Close button */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {mode === "continuous"
                ? "Kamera tetap terbuka untuk scan banyak barang (jeda 1,5 dtk per barcode sama)."
                : "Modal otomatis tertutup setelah barcode terbaca."}
            </p>
            <button
              type="button"
              onClick={() => {
                void stopScanner();
                onOpenChange(false);
              }}
              className="shrink-0 min-h-[44px] rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white px-5 py-2 text-xs font-semibold transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
