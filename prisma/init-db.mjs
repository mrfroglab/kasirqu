import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;

const ADMIN_PASSWORD_HASH =
  "$2b$10$IhDfZlcMMVR.jgk5RHniSOFq2qMpyfxY4SH1O2Xtr1jqKQMfZGKba";

function cuid() {
  return "c" + crypto.randomBytes(12).toString("hex");
}

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    // 1. Run SQL migrations if schema is not initialized yet
    const tableCheck = await pool.query(
      `SELECT to_regclass('public."User"') AS exists`
    );
    if (!tableCheck.rows[0]?.exists) {
      const migrationsDir = path.join(process.cwd(), "prisma", "migrations");
      const dirs = fs
        .readdirSync(migrationsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort();

      for (const dir of dirs) {
        const sqlFile = path.join(migrationsDir, dir, "migration.sql");
        if (fs.existsSync(sqlFile)) {
          const sql = fs.readFileSync(sqlFile, "utf8");
          console.log(`Applying migration: ${dir}`);
          await pool.query(sql);
        }
      }
      console.log("Database migrations applied successfully.");
    } else {
      console.log("Database schema already initialized.");
    }

    // 2. Ensure default admin user exists
    await pool.query(
      `INSERT INTO "User" ("id", "username", "passwordHash", "createdAt")
       VALUES ($1, 'admin', $2, NOW())
       ON CONFLICT ("username") DO NOTHING`,
      [cuid(), ADMIN_PASSWORD_HASH]
    );

    // 3. Ensure default settings exist
    const settingsRes = await pool.query(`SELECT "id" FROM "Settings" LIMIT 1`);
    if (settingsRes.rowCount === 0) {
      await pool.query(
        `INSERT INTO "Settings" ("id", "storeName", "lowStockThresholdDefault", "dailyReportTime")
         VALUES ($1, 'KasirQu Store', 5, '21:00')`,
        [cuid()]
      );
    }

    // 4. Ensure default categories exist
    const categoryNames = ["Sembako", "Minuman", "Snack", "Rokok", "Lainnya"];
    const catMap = {};
    for (const name of categoryNames) {
      await pool.query(
        `INSERT INTO "Category" ("id", "name") VALUES ($1, $2) ON CONFLICT ("name") DO NOTHING`,
        [cuid(), name]
      );
      const res = await pool.query(`SELECT "id" FROM "Category" WHERE "name" = $1`, [name]);
      catMap[name] = res.rows[0].id;
    }

    // 5. Seed sample products if empty
    const prodCountRes = await pool.query(`SELECT COUNT(*)::int AS count FROM "Product"`);
    if (prodCountRes.rows[0].count === 0) {
      const mockProducts = [
        {
          name: "Beras Sentra Ramos 5kg",
          categoryName: "Sembako",
          unit: "pcs",
          buyPrice: 65000,
          sellPrice: 72000,
          stock: 25,
          minStock: 5,
          imageUrl:
            "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=80",
        },
        {
          name: "Minyak Goreng Bimoli 2L",
          categoryName: "Sembako",
          unit: "pcs",
          buyPrice: 32000,
          sellPrice: 36500,
          stock: 18,
          minStock: 4,
          imageUrl:
            "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=80",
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
          imageUrl:
            "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400&auto=format&fit=crop&q=80",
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
          imageUrl:
            "https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=400&auto=format&fit=crop&q=80",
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
          imageUrl:
            "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&auto=format&fit=crop&q=80",
        },
      ];

      for (const p of mockProducts) {
        await pool.query(
          `INSERT INTO "Product" ("id", "name", "categoryId", "unit", "baseUnit", "saleUnit", "unitsPerSale", "buyPrice", "sellPrice", "stock", "minStock", "imageUrl", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, $4, $4, $4, 1, $5, $6, $7, $8, $9, NOW(), NOW())`,
          [
            cuid(),
            p.name,
            catMap[p.categoryName],
            p.unit,
            p.buyPrice,
            p.sellPrice,
            p.stock,
            p.minStock,
            p.imageUrl,
          ]
        );
      }
      console.log("Seeded 8 initial sample products.");
    }

    console.log("Database ready! Default login: admin / admin123");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Database init error:", err);
  process.exit(1);
});
