"use client";

import { useEffect, useId, useRef, useState, useCallback } from "react";
import { Camera, RefreshCw, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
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
            "Browser memblokir kamera karena halaman tidak menggunakan HTTPS atau localhost. Buka lewat http://localhost:3000."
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

      // Ensure dialog DOM element exists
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
            qrbox: { width: 280, height: 150 },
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

            // Continuous mode with 1.5s same-barcode cooldown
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
            "Kamera membutuhkan HTTPS atau localhost. Pastikan alamat browser adalah http://localhost:3000."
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
      <DialogContent className="border-[3px] border-black bg-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] rounded-none text-black max-w-xl p-5">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-black text-base uppercase tracking-wider text-black">
            <Camera className="h-5 w-5 stroke-[2.5px] text-[#1E3FCF]" />
            {title}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 pt-1">
          {/* Camera Selector */}
          {cameras.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-black uppercase text-black shrink-0">
                Kamera:
              </label>
              <select
                value={selectedCameraId}
                onChange={(e) => setSelectedCameraId(e.target.value)}
                className="flex-1 h-9 px-2.5 border-2 border-black bg-white text-black font-bold text-xs rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] focus:outline-none"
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
                className="h-9 px-2.5 border-2 border-black bg-[#FFD400] text-black font-black text-xs rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-[#ffe140] active:translate-y-[1px] active:shadow-none transition-all disabled:opacity-40 cursor-pointer"
                title="Ganti kamera"
              >
                <RefreshCw className="h-4 w-4 stroke-[2.5px]" />
              </button>
            </div>
          )}

          {/* Viewfinder */}
          <div className="relative border-[3px] border-black bg-zinc-950 overflow-hidden min-h-[260px] flex items-center justify-center">
            <div id={containerId} className="w-full" />

            {starting && !error && (
              <div className="absolute inset-0 bg-zinc-950/90 flex flex-col items-center justify-center gap-2 text-white p-4 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[#FFD400]" />
                <p className="text-xs font-black uppercase tracking-wide">
                  Menyalakan Kamera...
                </p>
              </div>
            )}

            {error && (
              <div className="absolute inset-0 bg-zinc-950 flex flex-col items-center justify-center gap-3 text-white p-5 text-center">
                <div className="p-2.5 border-2 border-black bg-[#EF4444]">
                  <AlertTriangle className="h-6 w-6 stroke-[2.5px]" />
                </div>
                <p className="text-xs font-bold leading-relaxed max-w-sm">
                  {error}
                </p>
                <p className="text-[11px] text-zinc-300 max-w-sm">
                  Pastikan browser mengizinkan kamera dan halaman dibuka lewat{" "}
                  <span className="font-mono text-[#FFD400]">
                    http://localhost:3000
                  </span>{" "}
                  atau HTTPS.
                </p>
              </div>
            )}
          </div>

          {/* Last Scanned Banner */}
          {(lastScannedLabel || lastScannedCode) && (
            <div className="flex items-center gap-2 p-2.5 border-2 border-black bg-[#22C55E] text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[2.5px]" />
              <div className="text-xs font-black uppercase truncate">
                {lastScannedLabel || `Terbaca: ${lastScannedCode}`}
              </div>
            </div>
          )}

          {/* Mode hint & Close button */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-[11px] font-bold text-zinc-600">
              {mode === "continuous"
                ? "Mode berkelanjutan: kamera tetap terbuka untuk scan banyak barang (jeda 1,5 dtk per barcode sama)."
                : "Arahkan barcode ke kotak kamera. Modal otomatis tertutup setelah terbaca."}
            </p>
            <button
              type="button"
              onClick={() => {
                void stopScanner();
                onOpenChange(false);
              }}
              className="shrink-0 px-4 py-2 border-2 border-black bg-white text-black font-black uppercase text-xs rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-zinc-100 active:translate-y-[1px] active:shadow-none transition-all cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
