import { execFile, spawn } from "child_process";
import fs from "fs/promises";
import net from "net";
import os from "os";
import path from "path";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export interface DetectedPrinter {
  name: string;
  status: string;
  isDefault: boolean;
}

export interface PrinterListResult {
  platform: string;
  printers: DetectedPrinter[];
}

export interface PrinterTransportSettings {
  printerMode: string;
  printerName?: string | null;
  printerIp?: string | null;
  printerPort?: number | null;
}

function parseLpstatOutput(stdout: string): DetectedPrinter[] {
  const lines = stdout.split(/\r?\n/);
  let defaultPrinter = "";
  const printers: Array<{ name: string; status: string }> = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const defaultMatch = line.match(/^system default destination:\s*(.+)$/i);
    if (defaultMatch) {
      defaultPrinter = defaultMatch[1].trim();
      continue;
    }

    const printerMatch = line.match(/^printer\s+(\S+)\s+(.*)$/i);
    if (printerMatch) {
      const name = printerMatch[1].trim();
      const rest = printerMatch[2].trim();
      let status = rest;
      if (/is idle/i.test(rest)) {
        status = "idle";
      } else if (/now printing/i.test(rest)) {
        status = "printing";
      } else if (/disabled/i.test(rest)) {
        status = "disabled";
      }
      printers.push({ name, status });
    }
  }

  return printers.map((p) => ({
    name: p.name,
    status: p.status,
    isDefault: Boolean(defaultPrinter) && p.name === defaultPrinter,
  }));
}

export async function listLocalPrinters(): Promise<PrinterListResult> {
  const platform = process.platform;

  try {
    if (platform === "darwin" || platform === "linux") {
      const { stdout } = await execFileAsync("lpstat", ["-p", "-d"], {
        timeout: 5000,
      });
      return {
        platform,
        printers: parseLpstatOutput(stdout || ""),
      };
    }

    if (platform === "win32") {
      const psCommand =
        "Get-Printer | Select-Object Name,PrinterStatus,Default | ConvertTo-Json -Compress";
      const { stdout } = await execFileAsync(
        "powershell",
        ["-NoProfile", "-Command", psCommand],
        { timeout: 7000 }
      );
      const trimmed = (stdout || "").trim();
      if (!trimmed) {
        return { platform, printers: [] };
      }
      const parsed = JSON.parse(trimmed);
      const rows = Array.isArray(parsed) ? parsed : [parsed];
      const printers: DetectedPrinter[] = rows
        .filter((row) => row && typeof row.Name === "string" && row.Name.trim().length > 0)
        .map((row) => ({
          name: String(row.Name).trim(),
          status: String(row.PrinterStatus ?? "unknown"),
          isDefault: Boolean(row.Default),
        }));
      return { platform, printers };
    }
  } catch {
    // CUPS may have no printers configured or lpstat/PowerShell may be unavailable.
    return { platform, printers: [] };
  }

  return { platform, printers: [] };
}

function validatePrinterName(printerName: string): string {
  const clean = printerName.trim();
  if (!clean) {
    throw new Error("Nama printer belum dipilih atau diisi.");
  }
  if (/[\x00-\x1f\x7f]/.test(clean)) {
    throw new Error("Nama printer mengandung karakter tidak valid.");
  }
  return clean;
}

export async function sendToCupsOrSpooler(printerName: string, data: Buffer): Promise<void> {
  const cleanName = validatePrinterName(printerName);
  const platform = process.platform;

  if (platform === "darwin" || platform === "linux") {
    await new Promise<void>((resolve, reject) => {
      const child = spawn("lp", ["-d", cleanName, "-o", "raw"], {
        stdio: ["pipe", "pipe", "pipe"],
      });

      let stderr = "";
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        child.kill("SIGKILL");
        reject(new Error(`Waktu habis saat mengirim data ke printer "${cleanName}".`));
      }, 10000);

      child.stderr.on("data", (chunk: Buffer) => {
        stderr += chunk.toString("utf8");
      });

      child.on("error", (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Gagal menjalankan perintah cetak (lp): ${err.message}`));
      });

      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (code === 0) {
          resolve();
        } else {
          const detail = stderr.trim();
          reject(
            new Error(
              detail
                ? `Gagal mencetak ke "${cleanName}": ${detail}`
                : `Gagal mencetak ke "${cleanName}" (kode keluar ${code}).`
            )
          );
        }
      });

      child.stdin.on("error", () => {
        // Handled by 'close' or 'error' event on child process.
      });

      child.stdin.end(data);
    });
    return;
  }

  if (platform === "win32") {
    const tempFile = path.join(os.tmpdir(), `kasirqu-receipt-${Date.now()}-${Math.random().toString(16).slice(2)}.bin`);
    await fs.writeFile(tempFile, data);

    const escapedPrinter = cleanName.replace(/'/g, "''");
    const escapedFile = tempFile.replace(/'/g, "''");
    const psScript = `
$ErrorActionPreference = 'Stop'
$printerName = '${escapedPrinter}'
$filePath = '${escapedFile}'
$bytes = [System.IO.File]::ReadAllBytes($filePath)
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class RawPrinterHelper {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
  public class DOCINFOA {
    [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
  }
  [DllImport("winspool.Drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
  public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);
  [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
  public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);
  [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);
  public static bool SendBytes(string szPrinterName, byte[] pBytes) {
    IntPtr hPrinter = IntPtr.Zero;
    DOCINFOA di = new DOCINFOA { pDocName = "KasirQu Receipt", pDataType = "RAW" };
    if (!OpenPrinter(szPrinterName, out hPrinter, IntPtr.Zero)) return false;
    try {
      if (!StartDocPrinter(hPrinter, 1, di)) return false;
      try {
        if (!StartPagePrinter(hPrinter)) return false;
        IntPtr pUnmanaged = Marshal.AllocCoTaskMem(pBytes.Length);
        try {
          Marshal.Copy(pBytes, 0, pUnmanaged, pBytes.Length);
          int written = 0;
          return WritePrinter(hPrinter, pUnmanaged, pBytes.Length, out written);
        } finally {
          Marshal.FreeCoTaskMem(pUnmanaged);
          EndPagePrinter(hPrinter);
        }
      } finally {
        EndDocPrinter(hPrinter);
      }
    } finally {
      ClosePrinter(hPrinter);
    }
  }
}
"@
$ok = [RawPrinterHelper]::SendBytes($printerName, $bytes)
if (-not $ok) { throw "Gagal mengirim data RAW ke printer Windows '$printerName'." }
`;

    try {
      await execFileAsync(
        "powershell",
        ["-NoProfile", "-NonInteractive", "-Command", psScript],
        { timeout: 10000 }
      );
    } finally {
      await fs.unlink(tempFile).catch(() => {});
    }
    return;
  }

  throw new Error(`Platform sistem operasi tidak didukung untuk cetak langsung: ${platform}`);
}

export async function sendToNetworkPrinter(ip: string, port: number, data: Buffer): Promise<void> {
  const host = ip.trim();
  if (!host) {
    throw new Error("Alamat IP printer jaringan wajib diisi.");
  }
  const safePort = Number(port) || 9100;
  if (!Number.isInteger(safePort) || safePort < 1 || safePort > 65535) {
    throw new Error("Port printer jaringan harus antara 1 sampai 65535.");
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const socket = net.createConnection({ host, port: safePort });

    const done = (err?: Error) => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners();
      if (!socket.destroyed) {
        socket.destroy();
      }
      if (err) reject(err);
      else resolve();
    };

    socket.setTimeout(5000);

    socket.on("connect", () => {
      socket.write(data, (writeErr) => {
        if (writeErr) {
          done(new Error(`Gagal menulis data ke printer ${host}:${safePort}: ${writeErr.message}`));
          return;
        }
        socket.end();
      });
    });

    socket.on("timeout", () => {
      done(new Error(`Koneksi ke printer ${host}:${safePort} timeout (5 detik). Pastikan printer menyala dan satu jaringan.`));
    });

    socket.on("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "ECONNREFUSED") {
        done(new Error(`Koneksi ditolak oleh printer ${host}:${safePort}. Periksa IP dan port printer.`));
      } else if (err.code === "ETIMEDOUT") {
        done(new Error(`Koneksi ke printer ${host}:${safePort} timeout. Pastikan printer menyala dan satu jaringan.`));
      } else if (err.code === "EHOSTUNREACH") {
        done(new Error(`Printer di alamat ${host} tidak dapat dijangkau dari jaringan ini.`));
      } else if (err.code === "ENOTFOUND") {
        done(new Error(`Alamat IP/host printer "${host}" tidak ditemukan.`));
      } else {
        done(new Error(`Gagal terhubung ke printer ${host}:${safePort}: ${err.message}`));
      }
    });

    socket.on("close", (hadError) => {
      if (!hadError) {
        done();
      }
    });
  });
}

export async function printEscPosBuffer(
  settings: PrinterTransportSettings,
  buffer: Buffer
): Promise<{ ok: boolean; mode: string; message: string }> {
  const mode = settings.printerMode || "browser";

  if (mode === "cups") {
    if (!settings.printerName?.trim()) {
      throw new Error("Nama printer CUPS/Windows belum dipilih. Silakan atur di halaman Pengaturan.");
    }
    await sendToCupsOrSpooler(settings.printerName, buffer);
    return {
      ok: true,
      mode: "cups",
      message: "Struk berhasil dicetak ke printer thermal",
    };
  }

  if (mode === "network") {
    if (!settings.printerIp?.trim()) {
      throw new Error("IP printer jaringan belum diisi. Silakan atur di halaman Pengaturan.");
    }
    await sendToNetworkPrinter(settings.printerIp, settings.printerPort ?? 9100, buffer);
    return {
      ok: true,
      mode: "network",
      message: "Struk berhasil dicetak ke printer thermal",
    };
  }

  throw new Error(`Mode printer "${mode}" tidak mendukung cetak ESC/POS langsung.`);
}
