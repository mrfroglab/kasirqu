import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

// Helper function to parse CSV lines taking care of quotes and commas
function parseCSV(text: string): string[][] {
  const lines: string[][] = [];
  let row: string[] = [];
  let currentVal = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentVal += '"';
        i++; // skip escaped quote
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === "," && !insideQuotes) {
      row.push(currentVal.trim());
      currentVal = "";
    } else if ((char === "\r" || char === "\n") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") {
        i++; // skip \n
      }
      row.push(currentVal.trim());
      if (row.length > 0 && row.some((col) => col.length > 0)) {
        lines.push(row);
      }
      row = [];
      currentVal = "";
    } else {
      currentVal += char;
    }
  }

  // push last row if exists
  if (currentVal.length > 0 || row.length > 0) {
    row.push(currentVal.trim());
    if (row.some((col) => col.length > 0)) {
      lines.push(row);
    }
  }

  return lines;
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "File CSV wajib diunggah" }, { status: 400 });
    }

    const text = await file.text();
    const rows = parseCSV(text);

    if (rows.length < 2) {
      return NextResponse.json(
        { error: "File CSV kosong atau tidak memiliki data produk" },
        { status: 400 }
      );
    }

    const header = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, ""));
    
    // Find column indexes
    const nameIdx = header.findIndex((h) => h.includes("nama") || h.includes("name"));
    const barcodeIdx = header.findIndex((h) => h.includes("barcode") || h.includes("kode"));
    const catIdx = header.findIndex((h) => h.includes("kategori") || h.includes("category"));
    const unitIdx = header.findIndex((h) => h.includes("satuan") || h.includes("unit"));
    const buyPriceIdx = header.findIndex((h) => h.includes("beli") || h.includes("buy"));
    const sellPriceIdx = header.findIndex((h) => h.includes("jual") || h.includes("sell"));
    const stockIdx = header.findIndex((h) => h === "stok" || h === "stock");
    const minStockIdx = header.findIndex((h) => h.includes("min") || h.includes("batas"));

    if (nameIdx === -1 || sellPriceIdx === -1) {
      return NextResponse.json(
        { error: "Format CSV tidak sesuai. Minimal harus memiliki kolom 'nama' dan 'harga_jual'" },
        { status: 400 }
      );
    }

    let successCount = 0;
    const errors: string[] = [];

    // Cache categories to minimize DB queries
    const categories = await db.category.findMany();
    const catMap = new Map<string, string>();
    categories.forEach((c) => catMap.set(c.name.toLowerCase().trim(), c.id));

    // Get or create default category "Lainnya" if needed
    let defaultCatId = catMap.get("lainnya") || catMap.get("sembako");
    if (!defaultCatId) {
      const created = await db.category.create({ data: { name: "Lainnya" } });
      defaultCatId = created.id;
      catMap.set("lainnya", created.id);
    }

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 1;

      const name = row[nameIdx]?.trim();
      if (!name) {
        errors.push(`Baris ${rowNum}: Nama produk kosong`);
        continue;
      }

      const rawCat = catIdx !== -1 ? row[catIdx]?.trim() : "";
      let categoryId = defaultCatId;
      if (rawCat) {
        const lowerCat = rawCat.toLowerCase();
        if (catMap.has(lowerCat)) {
          categoryId = catMap.get(lowerCat)!;
        } else {
          // Create new category automatically
          const newCat = await db.category.create({ data: { name: rawCat } });
          categoryId = newCat.id;
          catMap.set(lowerCat, newCat.id);
        }
      }

      const unit = (unitIdx !== -1 && row[unitIdx]?.trim()) ? row[unitIdx].trim() : "pcs";

      // Parse prices & stock safely (strip Rp, dots as thousand separators if present)
      const cleanNum = (val: string | undefined): number => {
        if (!val) return 0;
        // remove spaces, 'rp', 'Rp'
        let clean = val.replace(/[^\d.,-]/g, "");
        // If string contains multiple dots or dots as thousand separators (e.g., 19.500 or 1.000.000)
        // Check if comma is decimal separator
        if (clean.includes(".") && clean.includes(",")) {
          clean = clean.replace(/\./g, "").replace(",", ".");
        } else if (clean.includes(".")) {
          const parts = clean.split(".");
          if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
            // standard thousand separator format like 19.500 or 1.000.000
            clean = clean.replace(/\./g, "");
          }
        } else if (clean.includes(",")) {
          clean = clean.replace(",", ".");
        }
        const num = parseFloat(clean);
        return isNaN(num) ? 0 : num;
      };

      const buyPrice = buyPriceIdx !== -1 ? cleanNum(row[buyPriceIdx]) : 0;
      const sellPrice = cleanNum(row[sellPriceIdx]);
      const stock = stockIdx !== -1 ? cleanNum(row[stockIdx]) : 0;
      const minStock = minStockIdx !== -1 ? cleanNum(row[minStockIdx]) : 5;
      const barcode = barcodeIdx !== -1 ? row[barcodeIdx]?.trim() || null : null;

      try {
        await db.product.create({
          data: {
            name,
            barcode,
            categoryId,
            unit,
            baseUnit: unit,
            unitsPerSale: 1,
            buyPrice,
            sellPrice,
            stock,
            minStock: minStock > 0 ? minStock : 5,
          },
        });
        successCount++;
      } catch (err: any) {
        errors.push(`Baris ${rowNum} (${name}): ${err.message || "Gagal menyimpan"}`);
      }
    }

    return NextResponse.json({
      success: true,
      importedCount: successCount,
      failedCount: errors.length,
      errors: errors.slice(0, 10), // return first 10 errors
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Gagal memproses import CSV" },
      { status: 500 }
    );
  }
}
