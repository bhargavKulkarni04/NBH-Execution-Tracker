"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";

const OOH_ASSETS_ROW_1 = [
  { name: "Auto Hood", desc: "Unique-coded transit branding across city auto stands." },
  { name: "Bus Branding", desc: "Full-body and side-panel fleet execution tracking." },
  { name: "Cab Headrest", desc: "In-cab passenger media with live GPS verification." },
  { name: "Metro Train", desc: "Station & coach wraps verified with timestamped proof." },
];

const OOH_ASSETS_ROW_2 = [
  { name: "Billboard / Hoarding", desc: "Large-format outdoor sites with geofenced proof." },
  { name: "Pole Kiosk", desc: "Street-level pole ads tracked per intersection." },
  { name: "No Parking Board", desc: "Hyperlocal residential & commercial board audits." },
  { name: "Shop Board", desc: "Retail & POSM storefront branding verification." },
];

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
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-white text-[#18181B] flex flex-col justify-between">
      {/* Top Header */}
      <header className="w-full px-8 lg:px-16 xl:px-24 py-4 flex items-center justify-between shrink-0">
        <img
          src="/images/nbh-logo.png"
          alt="NoBrokerHood"
          className="h-10 w-auto object-contain"
        />
        <span className="text-xs font-medium text-[#71717A] font-mono-tabular">
          Brand Portal
        </span>
      </header>

      {/* Main Split: Left Hero Headline + Right Sign-In Form */}
      <main className="w-full px-8 lg:px-16 xl:px-24 py-4 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center flex-1">
        {/* Left: Editorial Headline */}
        <div className="lg:col-span-7 space-y-6">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#18181B] leading-[1.1]">
            Every execution,
            <br />
            verified in{" "}
            <span className="relative inline-block text-[#FD3752]">
              real time.
              <svg
                viewBox="0 0 220 14"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full h-3 absolute -bottom-1.5 left-0"
                preserveAspectRatio="none"
              >
                <path
                  d="M2 10.5C58 3.5 152 2.5 218 8.5"
                  stroke="#FD3752"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p className="text-base text-[#52525B] max-w-lg leading-relaxed">
            Generate unique-coded OOH creatives, assign agencies, and track every on-ground execution with live GPS proof.
          </p>
        </div>

        {/* Right: Clean Sign-In Form */}
        <div className="lg:col-span-5">
          <div className="p-8 sm:p-10 rounded-xl border border-[#E4E4E7] bg-white">
            <h2 className="text-xl font-bold text-[#18181B]">Brand Sign in</h2>
            <p className="text-xs text-[#52525B] mt-1">
              Use the Login ID and Password shared by NoBrokerHood.
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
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
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  required
                  placeholder="marketing@brand.com"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752] focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FD3752] focus:border-transparent"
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
                className="w-full h-10 mt-2 inline-flex items-center justify-center gap-2 rounded-md bg-[#18181B] hover:bg-[#27272A] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>{loading ? "Signing in..." : "Continue"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Bottom: Two Clean Scrolling OOH Asset Carousels */}
      <section className="w-full border-t border-[#E4E4E7] bg-white py-5 space-y-4 overflow-hidden shrink-0">
        <div className="overflow-hidden">
          <div className="animate-marquee-rtl gap-16 px-8">
            {[...OOH_ASSETS_ROW_1, ...OOH_ASSETS_ROW_1].map((item, idx) => (
              <div key={idx} className="w-72 shrink-0">
                <p className="text-sm font-semibold text-[#FD3752]">{item.name}</p>
                <p className="text-xs text-[#52525B] mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-hidden">
          <div className="animate-marquee-rtl gap-16 px-8" style={{ animationDuration: "32s" }}>
            {[...OOH_ASSETS_ROW_2, ...OOH_ASSETS_ROW_2].map((item, idx) => (
              <div key={idx} className="w-72 shrink-0">
                <p className="text-sm font-semibold text-[#FD3752]">{item.name}</p>
                <p className="text-xs text-[#52525B] mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
