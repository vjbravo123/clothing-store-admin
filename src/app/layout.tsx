import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3001");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Silai Studio — Handcrafted Women's Suits & Custom Tailoring",
    template: "%s | Silai Studio",
  },
  description:
    "Discover handcrafted women's Indian suits — Anarkali, Patiala, Chanderi & Sharara — alongside bespoke stitching and custom tailoring at Silai Studio.",
  openGraph: {
    type: "website",
    siteName: "Silai Studio",
    locale: "en_IN",
    title: "Silai Studio — Handcrafted Women's Suits & Custom Tailoring",
    description:
      "Discover handcrafted women's Indian suits — Anarkali, Patiala, Chanderi & Sharara — alongside bespoke stitching and custom tailoring at Silai Studio.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Silai Studio — Handcrafted Women's Suits & Custom Tailoring",
    description:
      "Discover handcrafted women's Indian suits — Anarkali, Patiala, Chanderi & Sharara — alongside bespoke stitching and custom tailoring at Silai Studio.",
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#4c0519",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
