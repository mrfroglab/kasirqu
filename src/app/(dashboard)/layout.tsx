"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  Wallet,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
  LayoutGrid,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Kasir", href: "/kasir", icon: ShoppingCart },
  { name: "Produk", href: "/produk", icon: Package },
  { name: "Stok", href: "/stok", icon: Boxes },
  { name: "Bon & Utang", href: "/bon", icon: Wallet },
  { name: "Laporan", href: "/laporan", icon: BarChart3 },
  { name: "Pengaturan", href: "/pengaturan", icon: Settings },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { data: session } = useSession();

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const username =
    (session?.user as { username?: string; name?: string } | undefined)?.username ||
    session?.user?.name ||
    "Admin";
  const userInitial = username.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#F5F7FF] text-[#151D3B] font-sans selection:bg-[#5B5CE6]/20 selection:text-[#151D3B]">
      {/* Mobile Top Header */}
      <header className="fixed top-0 left-0 right-0 z-30 h-16 bg-white border-b border-slate-200/80 flex items-center justify-between px-4 md:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            ref={menuButtonRef}
            type="button"
            className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl bg-[#F5F7FF] text-[#151D3B] hover:bg-[#EEF0FF] transition-colors shrink-0"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={sidebarOpen}
            aria-controls="dashboard-sidebar"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold">Menu</span>
          </button>
          <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#5B5CE6] text-white shrink-0">
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="font-extrabold text-base tracking-tight text-[#151D3B] truncate">
              Kasir<span className="text-[#5B5CE6]">Qu</span>
            </span>
          </Link>
        </div>

        <Link
          href="/pengaturan"
          className="flex min-h-[44px] items-center gap-2 rounded-full bg-[#F5F7FF] pl-1.5 pr-3 py-1 border border-slate-200/70 shrink-0"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#151D3B] text-white font-bold text-xs">
            {userInitial}
          </div>
          <span className="font-semibold text-xs text-[#151D3B] max-w-[76px] truncate capitalize">
            {username}
          </span>
        </Link>
      </header>

      {/* Sidebar (Desktop Persistent & Mobile Slide-Over) */}
      <aside
        id="dashboard-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-[260px] md:w-[244px] bg-white border-r border-slate-200/70 transform transition-transform duration-200 ease-out md:translate-x-0 flex flex-col justify-between shadow-xl md:shadow-none",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
        aria-label="Sidebar"
      >
        <div className="flex flex-col h-full justify-between">
          <div className="flex flex-col min-h-0 flex-1">
            {/* Sidebar Logo */}
            <div className="flex h-18 items-center justify-between px-5 pt-2">
              <Link href="/dashboard" className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#5B5CE6] text-white shadow-md shadow-[#5B5CE6]/25">
                  <LayoutGrid className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-extrabold text-lg tracking-tight text-[#151D3B] block leading-none">
                    Kasir<span className="text-[#5B5CE6]">Qu</span>
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    Smart Store POS
                  </span>
                </div>
              </Link>
              <button
                type="button"
                className="md:hidden flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
                onClick={() => {
                  setSidebarOpen(false);
                  menuButtonRef.current?.focus();
                }}
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Sidebar Nav */}
            <nav className="flex-1 space-y-1.5 px-3.5 py-4 overflow-y-auto" aria-label="Menu utama">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Menu Utama
              </p>
              {navigation.map((item) => {
                const isActive =
                  pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex min-h-[44px] items-center gap-3 px-3.5 py-2.5 text-sm font-semibold rounded-2xl transition-all",
                      isActive
                        ? "bg-[#5B5CE6] text-white shadow-[0_6px_18px_-4px_rgba(91,92,230,0.45)]"
                        : "text-slate-600 hover:bg-[#F5F7FF] hover:text-[#151D3B]"
                    )}
                  >
                    <item.icon
                      aria-hidden="true"
                      className={cn(
                        "h-[18px] w-[18px] shrink-0",
                        isActive ? "text-white" : "text-slate-500"
                      )}
                    />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Sidebar Footer: Dark Navy Profile Card */}
          <div className="p-3.5">
            <div className="rounded-2xl bg-[#151D3B] p-3.5 text-white shadow-lg shadow-[#151D3B]/15">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#5B5CE6] text-white font-bold text-sm shrink-0 ring-2 ring-white/20">
                  {userInitial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm truncate capitalize">{username}</p>
                  <p className="flex items-center gap-1.5 text-[11px] text-slate-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                    Kasir Aktif
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 py-2 text-xs font-semibold text-white transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#151D3B]/45 backdrop-blur-[2px] md:hidden"
          onClick={() => {
            setSidebarOpen(false);
            menuButtonRef.current?.focus();
          }}
          aria-hidden="true"
        />
      )}

      {/* Mobile Bottom Navigation Bar with Center "+" FAB */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200/80 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around md:hidden shadow-[0_-8px_24px_-6px_rgba(21,29,59,0.08)]"
      >
        <Link
          href="/dashboard"
          aria-current={pathname === "/dashboard" ? "page" : undefined}
          className={cn(
            "flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 py-1 px-2.5 rounded-xl transition-colors",
            pathname === "/dashboard" ? "text-[#5B5CE6]" : "text-slate-500"
          )}
        >
          <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
          <span className="text-[10px] font-semibold">Home</span>
        </Link>

        <Link
          href="/produk"
          aria-current={pathname === "/produk" ? "page" : undefined}
          className={cn(
            "flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 py-1 px-2.5 rounded-xl transition-colors",
            pathname === "/produk" ? "text-[#5B5CE6]" : "text-slate-500"
          )}
        >
          <Package className="h-5 w-5" aria-hidden="true" />
          <span className="text-[10px] font-semibold">Produk</span>
        </Link>

        {/* Floating Center "+" Button -> Kasir */}
        <Link
          href="/kasir"
          aria-label="Transaksi Kasir"
          className="relative -mt-6 flex h-13 w-13 items-center justify-center rounded-full bg-[#5B5CE6] text-white shadow-[0_8px_20px_-2px_rgba(91,92,230,0.55)] ring-4 ring-[#F5F7FF] active:scale-95 transition-transform"
        >
          <Plus className="h-6 w-6 stroke-[2.5px]" aria-hidden="true" />
        </Link>

        <Link
          href="/laporan"
          aria-current={pathname === "/laporan" ? "page" : undefined}
          className={cn(
            "flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 py-1 px-2.5 rounded-xl transition-colors",
            pathname === "/laporan" ? "text-[#5B5CE6]" : "text-slate-500"
          )}
        >
          <BarChart3 className="h-5 w-5" aria-hidden="true" />
          <span className="text-[10px] font-semibold">Laporan</span>
        </Link>

        <Link
          href="/pengaturan"
          aria-current={pathname === "/pengaturan" ? "page" : undefined}
          className={cn(
            "flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 py-1 px-2.5 rounded-xl transition-colors",
            pathname === "/pengaturan" ? "text-[#5B5CE6]" : "text-slate-500"
          )}
        >
          <Settings className="h-5 w-5" aria-hidden="true" />
          <span className="text-[10px] font-semibold">Profil</span>
        </Link>
      </nav>

      {/* Main Content Area */}
      <main className="md:ml-[244px] min-h-screen pb-28 md:pb-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-20 md:pt-7">
          {children}
        </div>
      </main>
    </div>
  );
}
