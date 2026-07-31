import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "GrowthLab — Marketing Strategy Simulator",
  description:
    "Learn paid-social strategy by making decisions, not memorising definitions. A deterministic training simulation for performance marketers.",
  keywords: ["marketing", "simulator", "paid social", "training", "ROAS", "CPA", "CPM", "CTR"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans antialiased`}>
        {children}
        <Analytics />
      </body>
    </html>
  );
}

