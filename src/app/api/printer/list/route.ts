import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listLocalPrinters } from "@/lib/printer/transport";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await listLocalPrinters();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal mendeteksi printer lokal" },
      { status: 500 }
    );
  }
}
