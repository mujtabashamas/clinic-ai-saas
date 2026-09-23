import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import ThemeScript from "@/components/ThemeScript";
import "./globals.css";

const generalSans = localFont({
  src: [
    { path: "../../public/fonts/general-sans-400.woff2", weight: "400" },
    { path: "../../public/fonts/general-sans-500.woff2", weight: "500" },
    { path: "../../public/fonts/general-sans-600.woff2", weight: "600" },
    { path: "../../public/fonts/general-sans-700.woff2", weight: "700" },
  ],
  display: "swap",
  variable: "--font-general-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://example.com"),
  title: "Clinic AI",
  description:
    "WhatsApp assistant and clinic operations platform.",
  applicationName: "Clinic AI",
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#2563eb",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={generalSans.variable}>
      <head>
        <ThemeScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
