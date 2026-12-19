import type { Metadata } from "next";
import { ConsentManager } from "@/components/consent/consent-manager";
import "./globals.css";

/**
 * Absolute base for share images and links: NEXT_PUBLIC_APP_URL in production
 * (for example https://your-domain), the Vercel production URL if set, else localhost.
 */
const siteUrl =
  process.env.NEXT_PUBLIC_APP_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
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
      <body className="font-sans antialiased">
        {children}
        <ConsentManager />
      </body>
    </html>
  );
}
