import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import bcrypt from "bcryptjs";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  // 1. Default admin user (idempotent)
  const passwordHash = await bcrypt.hash("admin123", 10);
  await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      passwordHash,
    },
  });

  // 2. Default settings (only if missing)
  const existingSettings = await prisma.settings.findFirst();
  if (!existingSettings) {
    await prisma.settings.create({
      data: {
        storeName: "KasirQu Store",
        lowStockThresholdDefault: 5,
        dailyReportTime: "21:00",
      },
    });
  }

  // 3. Default categories (idempotent)
  const categories = ["Sembako", "Minuman", "Snack", "Rokok", "Lainnya"];
  const dbCategories = {};

  for (const name of categories) {
    const cat = await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    dbCategories[name] = cat;
  }

  // 4. Sample products (only seed if database has no products yet)
  const productCount = await prisma.product.count();
  if (productCount === 0) {
    const mockProducts = [
      {
        name: "Beras Sentra Ramos 5kg",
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
      await prisma.product.create({
        data: {
          name: prod.name,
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
    console.log("Seeded initial products");
  }

  console.log("Runtime seed check complete (default login: admin / admin123)");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
