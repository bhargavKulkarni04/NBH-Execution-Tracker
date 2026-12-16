import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NoBrokerHood — Campaign Execution & Verification Portal",
  description: "Super Admin Portal for physical campaign tracking and proof-of-execution verification.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-[#18181B]">{children}</body>
    </html>
  );
}
