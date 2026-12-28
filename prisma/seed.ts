// prisma/seed.ts

import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import bcrypt from "bcryptjs";

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const rawDatabaseUrl = process.env.DATABASE_URL || "file:./data/kasirqu-local.db";
let databaseUrl = rawDatabaseUrl;
if (rawDatabaseUrl.startsWith("file:")) {
  const filePath = rawDatabaseUrl.replace(/^file:/, "");
  const resolvedPath = path.resolve(process.cwd(), filePath);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  databaseUrl = `file:${resolvedPath}`;
}

const adapter = new PrismaLibSql({
  url: databaseUrl,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  // Create default user
  const passwordHash = await bcrypt.hash("admin123", 10);

  await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      passwordHash,
    },
  });

  console.log("Default user created: admin / admin123");

  // Create default settings
  const existingSettings = await prisma.settings.findFirst();
  if (existingSettings) {
    await prisma.settings.update({
      where: { id: existingSettings.id },
      data: { storeName: "Sidomoro" },
    });
  } else {
    await prisma.settings.create({
      data: {
        storeName: "Sidomoro",
        lowStockThresholdDefault: 5,
        dailyReportTime: "21:00",
        receiptFooter: "Terima kasih telah berbelanja",
        printerMode: "browser",
        printerPort: 9100,
        printerPaperWidth: 58,
        autoPrintReceipt: false,
        autoCutPaper: true,
        openCashDrawer: false,
      },
    });
  }
  console.log("Settings created/updated with store name: Sidomoro");

  // Create default categories
  const categories = ["Sembako", "Minuman", "Snack", "Rokok", "Lainnya"];

  const dbCategories: Record<string, { id: string; name: string }> = {};

  for (const name of categories) {
    const createdCat = await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    dbCategories[name] = createdCat;
  }

  console.log("Default categories created");

  // Create mock products with sample EAN-13 barcodes
  const mockProducts = [
    {
      name: "Beras Sentra Ramos 5kg",
      barcode: "8999999000011",
      categoryName: "Sembako",
      unit: "pcs",
      buyPrice: 65000,
      sellPrice: 72000,
      stock: 25,
      minStock: 5,
      imageUrl: "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=80",
    },
    {
      name: "Minyak Goreng Bimoli 2L",
      barcode: "8999999000028",
      categoryName: "Sembako",
      unit: "pcs",
      buyPrice: 32000,
      sellPrice: 36500,
      stock: 18,
      minStock: 4,
      imageUrl: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=80",
    },
    {
      name: "Gula Pasir Gulaku 1kg",
      barcode: "8999999000035",
      categoryName: "Sembako",
      unit: "pcs",
      buyPrice: 14500,
      sellPrice: 16000,
      stock: 30,
      minStock: 6,
      imageUrl: null,
    },
    {
      name: "Coca Cola 390ml",
      barcode: "8999999000042",
      categoryName: "Minuman",
      unit: "pcs",
      buyPrice: 4200,
      sellPrice: 5000,
      stock: 45,
      minStock: 10,
      imageUrl: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400&auto=format&fit=crop&q=80",
    },
    {
      name: "Teh Botol Sosro 450ml",
      barcode: "8999999000059",
      categoryName: "Minuman",
      unit: "pcs",
      buyPrice: 3100,
      sellPrice: 4000,
      stock: 12,
      minStock: 8,
      imageUrl: null,
    },
    {
      name: "Chitato Sapi Panggang 68g",
      barcode: "8999999000066",
      categoryName: "Snack",
      unit: "pcs",
      buyPrice: 9500,
      sellPrice: 11500,
      stock: 22,
      minStock: 5,
      imageUrl: "https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=400&auto=format&fit=crop&q=80",
    },
    {
      name: "Indomie Goreng Spesial",
      barcode: "8999999000073",
      categoryName: "Snack",
      unit: "pcs",
      buyPrice: 2800,
      sellPrice: 3500,
      stock: 120,
      minStock: 20,
      imageUrl: null,
    },
    {
      name: "Susu UHT Ultra Milk 1L",
      barcode: "8999999000080",
      categoryName: "Minuman",
      unit: "pcs",
      buyPrice: 16500,
      sellPrice: 19000,
      stock: 3,
      minStock: 5,
      imageUrl: "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&auto=format&fit=crop&q=80",
    },
  ];

  for (const prod of mockProducts) {
    const category = dbCategories[prod.categoryName];
    if (!category) continue;

    const existingProduct = await prisma.product.findFirst({
      where: {
        OR: [{ barcode: prod.barcode }, { name: prod.name }],
      },
    });

    if (existingProduct) {
      await prisma.product.update({
        where: { id: existingProduct.id },
        data: {
          name: prod.name,
          barcode: prod.barcode,
          categoryId: category.id,
          unit: prod.unit,
          buyPrice: prod.buyPrice,
          sellPrice: prod.sellPrice,
          stock: prod.stock,
          minStock: prod.minStock,
          imageUrl: prod.imageUrl,
        },
      });
    } else {
      await prisma.product.create({
        data: {
          name: prod.name,
          barcode: prod.barcode,
          categoryId: category.id,
          unit: prod.unit,
          buyPrice: prod.buyPrice,
          sellPrice: prod.sellPrice,
          stock: prod.stock,
          minStock: prod.minStock,
          imageUrl: prod.imageUrl,
        },
      });
    }
  }

  console.log("Mock products seeded/updated successfully");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
