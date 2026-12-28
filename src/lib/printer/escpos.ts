// Pure TypeScript ESC/POS thermal receipt command builder (no native dependencies).

const ESC = 0x1b;
const GS = 0x1d;

export const ESCPOS_CMD = {
  INIT: Buffer.from([ESC, 0x40]),
  ALIGN_LEFT: Buffer.from([ESC, 0x61, 0x00]),
  ALIGN_CENTER: Buffer.from([ESC, 0x61, 0x01]),
  ALIGN_RIGHT: Buffer.from([ESC, 0x61, 0x02]),
  BOLD_ON: Buffer.from([ESC, 0x45, 0x01]),
  BOLD_OFF: Buffer.from([ESC, 0x45, 0x00]),
  SIZE_NORMAL: Buffer.from([GS, 0x21, 0x00]),
  SIZE_DOUBLE: Buffer.from([GS, 0x21, 0x11]),
  CASH_DRAWER_KICK: Buffer.from([ESC, 0x70, 0x00, 0x19, 0xfa]),
  PARTIAL_CUT: Buffer.from([GS, 0x56, 0x42, 0x00]),
  FEED_3: Buffer.from([0x0a, 0x0a, 0x0a]),
  LF: Buffer.from([0x0a]),
} as const;

export interface ReceiptItem {
  name: string;
  quantity: number;
  priceAtSale: number;
  discount?: number;
  subtotal: number;
  unit?: string;
}

export interface ReceiptData {
  invoiceNumber: string;
  createdAt: string | Date;
  customerName?: string | null;
  items: ReceiptItem[];
  subtotal: number;
  discount?: number;
  total: number;
  paidAmount: number;
  changeAmount: number;
}

export interface PrinterOptions {
  storeName: string;
  storeAddress?: string | null;
  storePhone?: string | null;
  receiptFooter?: string | null;
  paperWidth?: number; // 58 (32 chars) or 80 (48 chars)
  autoCutPaper?: boolean;
  openCashDrawer?: boolean;
}

export interface TestReceiptSettings extends PrinterOptions {
  printerMode?: string;
  printerName?: string | null;
  printerIp?: string | null;
  printerPort?: number;
}

export function getCharsPerLine(paperWidth?: number): number {
  return paperWidth === 80 ? 48 : 32;
}

/**
 * Strip diacritics and non-ASCII characters so basic thermal printers
 * never output garbled characters.
 */
export function toAscii(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u00a0/g, " ")
    .replace(/[^\x20-\x7e]/g, "");
}

function lineBuffer(text: string): Buffer {
  return Buffer.from(`${toAscii(text)}\n`, "ascii");
}

function divider(width: number): Buffer {
  return lineBuffer("-".repeat(width));
}

export function formatIdrAscii(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  const abs = Math.abs(rounded);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return rounded < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

function formatQty(qty: number): string {
  const num = Number(qty) || 0;
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
}

function formatDateTimeId(value: string | Date): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return toAscii(String(value));
  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return toAscii(formatted);
}

function wrapText(text: string, maxWidth: number): string[] {
  const clean = toAscii(text).trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      if (word.length <= maxWidth) {
        current = word;
      } else {
        for (let i = 0; i < word.length; i += maxWidth) {
          lines.push(word.slice(i, i + maxWidth));
        }
      }
    } else if (current.length + 1 + word.length <= maxWidth) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      if (word.length <= maxWidth) {
        current = word;
      } else {
        current = "";
        for (let i = 0; i < word.length; i += maxWidth) {
          lines.push(word.slice(i, i + maxWidth));
        }
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function twoColumnLine(left: string, right: string, width: number): string {
  const l = toAscii(left);
  const r = toAscii(right);
  if (l.length + r.length + 1 <= width) {
    return `${l}${" ".repeat(width - l.length - r.length)}${r}`;
  }
  const availableLeft = Math.max(0, width - r.length - 1);
  if (availableLeft === 0) {
    return r.slice(0, width);
  }
  return `${l.slice(0, availableLeft)} ${r}`;
}

export function buildReceiptEscPos(data: ReceiptData, options: PrinterOptions): Buffer {
  const width = getCharsPerLine(options.paperWidth);
  const chunks: Buffer[] = [];

  chunks.push(ESCPOS_CMD.INIT);

  // Header
  chunks.push(ESCPOS_CMD.ALIGN_CENTER);
  chunks.push(ESCPOS_CMD.BOLD_ON);
  chunks.push(ESCPOS_CMD.SIZE_DOUBLE);
  const storeName = toAscii(options.storeName || "KasirQu").trim() || "KasirQu";
  const doubleWidth = Math.max(1, Math.floor(width / 2));
  for (const line of wrapText(storeName, doubleWidth)) {
    chunks.push(lineBuffer(line));
  }
  chunks.push(ESCPOS_CMD.SIZE_NORMAL);
  chunks.push(ESCPOS_CMD.BOLD_OFF);

  if (options.storeAddress?.trim()) {
    for (const line of wrapText(options.storeAddress, width)) {
      chunks.push(lineBuffer(line));
    }
  }
  if (options.storePhone?.trim()) {
    chunks.push(lineBuffer(`Telp: ${options.storePhone.trim()}`));
  }

  chunks.push(ESCPOS_CMD.ALIGN_LEFT);
  chunks.push(divider(width));

  // Transaction meta
  chunks.push(lineBuffer(twoColumnLine("No. Nota", data.invoiceNumber, width)));
  chunks.push(lineBuffer(twoColumnLine("Tanggal", formatDateTimeId(data.createdAt), width)));
  if (data.customerName?.trim()) {
    chunks.push(lineBuffer(twoColumnLine("Pelanggan", data.customerName.trim(), width)));
  }

  chunks.push(divider(width));

  // Items
  for (const item of data.items) {
    for (const nameLine of wrapText(item.name, width)) {
      chunks.push(lineBuffer(nameLine));
    }
    const qtyText = formatQty(item.quantity);
    const unitSuffix = item.unit ? ` ${item.unit}` : "";
    const leftDetail = `  ${qtyText}${unitSuffix} x ${formatIdrAscii(item.priceAtSale)}`;
    const rightDetail = formatIdrAscii(item.subtotal);
    chunks.push(lineBuffer(twoColumnLine(leftDetail, rightDetail, width)));

    const itemDiscount = Number(item.discount ?? 0);
    if (itemDiscount > 0) {
      chunks.push(lineBuffer(twoColumnLine("  Diskon item", `-${formatIdrAscii(itemDiscount)}`, width)));
    }
  }

  chunks.push(divider(width));

  // Totals
  chunks.push(lineBuffer(twoColumnLine("Subtotal", formatIdrAscii(data.subtotal), width)));
  const totalDiscount = Number(data.discount ?? 0);
  if (totalDiscount > 0) {
    chunks.push(lineBuffer(twoColumnLine("Diskon", `-${formatIdrAscii(totalDiscount)}`, width)));
  }

  chunks.push(ESCPOS_CMD.BOLD_ON);
  chunks.push(lineBuffer(twoColumnLine("TOTAL", formatIdrAscii(data.total), width)));
  chunks.push(ESCPOS_CMD.BOLD_OFF);

  chunks.push(lineBuffer(twoColumnLine("Tunai", formatIdrAscii(data.paidAmount), width)));
  chunks.push(lineBuffer(twoColumnLine("Kembalian", formatIdrAscii(data.changeAmount), width)));

  chunks.push(divider(width));

  // Footer
  chunks.push(ESCPOS_CMD.ALIGN_CENTER);
  const footerText = options.receiptFooter?.trim() || "Terima kasih telah berbelanja";
  for (const line of wrapText(footerText, width)) {
    chunks.push(lineBuffer(line));
  }

  chunks.push(ESCPOS_CMD.ALIGN_LEFT);
  chunks.push(ESCPOS_CMD.FEED_3);

  if (options.autoCutPaper) {
    chunks.push(ESCPOS_CMD.PARTIAL_CUT);
  }
  if (options.openCashDrawer) {
    chunks.push(ESCPOS_CMD.CASH_DRAWER_KICK);
  }

  return Buffer.concat(chunks);
}

export function buildTestReceiptEscPos(settings: TestReceiptSettings): Buffer {
  const paperWidth = settings.paperWidth ?? 58;
  const width = getCharsPerLine(paperWidth);
  const ruler = "1234567890".repeat(Math.ceil(width / 10)).slice(0, width);
  const chunks: Buffer[] = [];

  chunks.push(ESCPOS_CMD.INIT);
  chunks.push(ESCPOS_CMD.ALIGN_CENTER);
  chunks.push(ESCPOS_CMD.BOLD_ON);
  chunks.push(ESCPOS_CMD.SIZE_DOUBLE);
  const storeName = toAscii(settings.storeName || "KasirQu").trim() || "KasirQu";
  const doubleWidth = Math.max(1, Math.floor(width / 2));
  for (const line of wrapText(storeName, doubleWidth)) {
    chunks.push(lineBuffer(line));
  }
  chunks.push(ESCPOS_CMD.SIZE_NORMAL);
  chunks.push(lineBuffer("TES PRINTER THERMAL"));
  chunks.push(ESCPOS_CMD.BOLD_OFF);

  chunks.push(ESCPOS_CMD.ALIGN_LEFT);
  chunks.push(divider(width));
  chunks.push(lineBuffer(twoColumnLine("Mode", settings.printerMode || "unknown", width)));
  if (settings.printerMode === "cups" && settings.printerName) {
    chunks.push(lineBuffer(twoColumnLine("Printer", settings.printerName, width)));
  } else if (settings.printerMode === "network" && settings.printerIp) {
    chunks.push(
      lineBuffer(twoColumnLine("Alamat", `${settings.printerIp}:${settings.printerPort ?? 9100}`, width))
    );
  }
  chunks.push(lineBuffer(twoColumnLine("Kertas", `${paperWidth}mm (${width} char)`, width)));
  chunks.push(lineBuffer(twoColumnLine("Waktu", formatDateTimeId(new Date()), width)));
  chunks.push(divider(width));

  chunks.push(lineBuffer("Ruler Lebar Karakter:"));
  chunks.push(lineBuffer(ruler));
  chunks.push(divider(width));

  chunks.push(ESCPOS_CMD.ALIGN_CENTER);
  chunks.push(ESCPOS_CMD.BOLD_ON);
  chunks.push(lineBuffer("TES PRINTER BERHASIL!"));
  chunks.push(ESCPOS_CMD.BOLD_OFF);
  chunks.push(ESCPOS_CMD.ALIGN_LEFT);
  chunks.push(ESCPOS_CMD.FEED_3);

  if (settings.autoCutPaper) {
    chunks.push(ESCPOS_CMD.PARTIAL_CUT);
  }
  if (settings.openCashDrawer) {
    chunks.push(ESCPOS_CMD.CASH_DRAWER_KICK);
  }

  return Buffer.concat(chunks);
}
