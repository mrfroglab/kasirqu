import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isLoggedIn = !!req.auth;
  const isOnLogin = pathname.startsWith("/login");
  const isOnAuth = pathname.startsWith("/api/auth");
  const isScannerPublic =
    pathname === "/scanner" ||
    pathname.startsWith("/scanner/") ||
    pathname === "/api/scanner/emit";

  if (isOnAuth || isScannerPublic) {
    return NextResponse.next();
  }

  if (isOnLogin) {
    if (isLoggedIn) {
      return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
    }
    return NextResponse.next();
  }

  if (!isLoggedIn) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/auth|api/scanner/emit|_next/static|_next/image|favicon.ico|login|scanner).*)",
  ],
  runtime: "nodejs",
};