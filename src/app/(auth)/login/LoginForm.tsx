"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, LayoutGrid, Lock, User, Sparkles } from "lucide-react";

const loginSchema = z.object({
  username: z.string().min(1, "Username wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const error = searchParams.get("error");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const result = await signIn("credentials", {
        username: data.username,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        setErrorMessage("Username atau password salah");
      } else {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch {
      setErrorMessage("Terjadi kesalahan, silakan coba lagi");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#EEF2FF] via-[#F5F7FF] to-[#FFFFFF] text-[#151D3B] px-4 py-10 relative overflow-hidden">
      {/* Soft decorative ambient blobs */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#5B5CE6]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[#818CF8]/15 blur-3xl" />

      <div className="relative w-full max-w-[420px]">
        {/* Main Card */}
        <div className="rounded-[28px] bg-white/95 backdrop-blur-sm border border-slate-200/70 p-7 sm:p-9 shadow-[0_20px_50px_-12px_rgba(91,92,230,0.14)]">
          {/* App Logo Badge */}
          <div className="flex items-center justify-between mb-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF0FF] text-[#5B5CE6] shadow-xs">
              <LayoutGrid className="h-6 w-6" />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F7FF] px-3 py-1 text-xs font-semibold text-[#5B5CE6] border border-[#5B5CE6]/15">
              <Sparkles className="h-3.5 w-3.5" />
              KasirQu POS
            </span>
          </div>

          {/* Hero Typography (inspired by reference image 1) */}
          <div className="mb-7">
            <h1 className="text-3xl font-extrabold tracking-tight leading-[1.15] text-[#151D3B]">
              Bisnis Toko,{" "}
              <span className="text-[#5B5CE6]">Lebih Rapi</span>
              <br />
              di Satu Tempat
            </h1>
            <p className="text-sm text-slate-500 mt-2.5 leading-relaxed">
              Pantau omzet harian, kelola stok barang, dan layani transaksi kasir dalam satu dashboard modern.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Error Alert */}
            {(error || errorMessage) && (
              <div className="rounded-2xl bg-[#FDE8E8] border border-red-200/80 text-[#DC2626] px-4 py-3 text-xs font-semibold">
                {errorMessage || "Username atau password salah"}
              </div>
            )}

            {/* Username */}
            <div className="space-y-1.5">
              <label htmlFor="username" className="text-xs font-semibold text-slate-600 block pl-1">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="username"
                  type="text"
                  {...register("username")}
                  placeholder="Masukkan username"
                  disabled={isLoading}
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8F9FE] pl-10 pr-4 py-3 text-sm font-medium text-[#151D3B] placeholder:text-slate-400 focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10 transition-all"
                  aria-invalid={!!errors.username}
                />
              </div>
              {errors.username && (
                <p className="text-xs font-medium text-red-500 pl-1">{errors.username.message}</p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label htmlFor="password" className="text-xs font-semibold text-slate-600 block pl-1">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  {...register("password")}
                  placeholder="Masukkan password"
                  disabled={isLoading}
                  className="w-full rounded-2xl border border-slate-200 bg-[#F8F9FE] pl-10 pr-4 py-3 text-sm font-medium text-[#151D3B] placeholder:text-slate-400 focus:border-[#5B5CE6] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B5CE6]/10 transition-all"
                  aria-invalid={!!errors.password}
                />
              </div>
              {errors.password && (
                <p className="text-xs font-medium text-red-500 pl-1">{errors.password.message}</p>
              )}
            </div>

            {/* Dark Navy Pill Submit CTA */}
            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 w-full flex items-center justify-center gap-2 rounded-full bg-[#151D3B] hover:bg-[#1E293B] text-white font-semibold text-sm py-3.5 px-6 shadow-[0_10px_24px_-6px_rgba(21,29,59,0.45)] active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              <span>{isLoading ? "Memproses..." : "Masuk ke Aplikasi"}</span>
              {!isLoading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {/* Subtle Demo Account Pill */}
          <div className="mt-6 rounded-2xl bg-[#F5F7FF] border border-[#5B5CE6]/15 px-4 py-3 text-center">
            <p className="text-xs text-slate-500">
              Akun default:{" "}
              <span className="font-bold text-[#5B5CE6]">admin</span>
              {" / "}
              <span className="font-bold text-[#151D3B]">admin123</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
