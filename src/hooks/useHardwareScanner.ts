"use client";

import { useEffect, useRef } from "react";

export interface UseHardwareScannerOptions {
  onScan: (barcode: string) => void;
  enabled?: boolean;
  minLength?: number;
  maxIntervalMs?: number;
}

function stripLeakedSuffixFromActiveInput(barcode: string) {
  const active = document.activeElement;
  if (
    !(active instanceof HTMLInputElement) &&
    !(active instanceof HTMLTextAreaElement)
  ) {
    return;
  }

  const currentVal = active.value;
  if (!currentVal.endsWith(barcode)) {
    return;
  }

  const nextVal = currentVal.slice(0, currentVal.length - barcode.length);
  const proto =
    active instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;

  if (nativeSetter) {
    nativeSetter.call(active, nextVal);
  } else {
    active.value = nextVal;
  }

  active.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Listens for USB / Bluetooth HID keyboard-wedge barcode scanners.
 * Distinguishes rapid scanner bursts (< maxIntervalMs average between keys)
 * from normal human typing so standard inputs keep working seamlessly.
 */
export function useHardwareScanner({
  onScan,
  enabled = true,
  minLength = 4,
  maxIntervalMs = 65,
}: UseHardwareScannerOptions) {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const bufferRef = useRef<string>("");
  const timestampsRef = useRef<number[]>([]);
  const lastKeyTimeRef = useRef<number>(0);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      return;
    }

    const resetBuffer = () => {
      bufferRef.current = "";
      timestampsRef.current = [];
      lastKeyTimeRef.current = 0;
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
    };

    const scheduleReset = () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = setTimeout(resetBuffer, Math.max(180, maxIntervalMs * 3));
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const now = performance.now();

      if (e.key === "Enter" || e.key === "Tab") {
        const buffer = bufferRef.current.trim();
        const timestamps = timestampsRef.current;

        if (buffer.length >= minLength && timestamps.length >= 2) {
          let totalDiff = 0;
          for (let i = 1; i < timestamps.length; i++) {
            totalDiff += timestamps[i] - timestamps[i - 1];
          }
          const avgInterval = totalDiff / (timestamps.length - 1);
          const timeSinceLastChar = now - lastKeyTimeRef.current;

          if (avgInterval < maxIntervalMs && timeSinceLastChar < maxIntervalMs * 3) {
            e.preventDefault();
            e.stopPropagation();
            stripLeakedSuffixFromActiveInput(buffer);
            resetBuffer();
            onScanRef.current(buffer);
            return;
          }
        }

        resetBuffer();
        return;
      }

      if (e.key.length === 1) {
        if (lastKeyTimeRef.current > 0 && now - lastKeyTimeRef.current > maxIntervalMs * 2) {
          bufferRef.current = "";
          timestampsRef.current = [];
        }

        bufferRef.current += e.key;
        timestampsRef.current.push(now);
        lastKeyTimeRef.current = now;
        scheduleReset();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      resetBuffer();
    };
  }, [enabled, minLength, maxIntervalMs]);
}
