"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";

export default function BrandLoginPage() {
  const router = useRouter();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/brand/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        setLoading(false);
        return;
      }
      router.push("/brand");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between px-6 py-8">
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <img
          src="/images/nbh-logo.png"
          alt="NoBrokerHood"
          className="h-9 w-auto object-contain"
        />
        <span className="text-xs font-medium text-[#71717A] font-mono-tabular">
          Brand Portal
        </span>
      </header>

      <main className="w-full max-w-[380px] mx-auto my-auto py-12">
        <div className="mb-7">
          <div className="inline-flex items-center gap-2 mb-2.5">
            <span className="w-2 h-2 rounded-full bg-[#FD3752]" />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
              Brand Access
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">
            Sign in to your Brand Portal
          </h1>
          <p className="text-sm text-[#52525B] mt-1">
            Use the Login ID and Password shared by NoBrokerHood.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <p className="text-xs text-[#DC2626] bg-[#FEE2E2] border border-[#FECACA] px-3 py-2 rounded-md">
              {error}
            </p>
          )}

          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1.5">
              Brand Login ID / Email
            </label>
            <input
              type="text"
              required
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="marketing@brand.com"
              className="w-full h-10 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Toggle password visibility"
                className="absolute right-3 top-2.5 text-[#71717A] hover:text-[#18181B] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 mt-2 inline-flex items-center justify-center gap-2 rounded-md bg-[#FD3752] hover:bg-[#E12642] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            <span>{loading ? "Signing in..." : "Continue"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </main>

      <footer className="w-full max-w-5xl mx-auto flex items-center justify-between text-xs text-[#71717A]">
        <span>NoBrokerHood OOH Platform</span>
        <span>Need access? Contact your NBH account manager</span>
      </footer>
    </div>
  );
}
