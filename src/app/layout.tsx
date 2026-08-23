import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { BasketProvider } from "@/components/basket/BasketProvider";
import { MOCK_MODE } from "@/lib/mock/enabled";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The Braai Joint — Kenwyn",
  description: "Real Flavour. Real Good. Order online for collection from The Braai Joint, Kenwyn.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {MOCK_MODE && (
          <div className="bg-brand-gold px-4 py-1.5 text-center text-xs font-bold text-charcoal">
            PREVIEW MODE — no Supabase connected, data is fake and resets when the dev server restarts
          </div>
        )}
        <BasketProvider>{children}</BasketProvider>
      </body>
    </html>
  );
}
