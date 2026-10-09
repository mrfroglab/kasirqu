import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Header dan contoh data untuk template CSV import produk
  const csvContent = [
    "nama,kategori,satuan,harga_beli,harga_jual,stok,min_stok",
    'Beras Ramos 5kg,Sembako,pcs,65000,72000,20,5',
    'Minyak Kita 1L,Sembako,liter,14000,15500,50,10',
    'Gula Pasir Gulaku 1kg,Sembako,kg,16500,18000,30,5',
    'Teh Celup Sosro,Minuman,pack,6000,7500,40,8',
  ].join("\r\n");

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="template_import_produk.csv"',
    },
  });
}
