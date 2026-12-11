import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Manrope Variable из набора Pulse UI (кириллица и латиница, OFL).
const manrope = localFont({
  src: "./fonts/Manrope.woff2",
  weight: "200 800",
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "SmartRemains", template: "%s · SmartRemains" },
  description: "Остатки на складе, поставки и заявки поставщикам",
};

export const viewport: Viewport = {
  themeColor: "#05080b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${manrope.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
