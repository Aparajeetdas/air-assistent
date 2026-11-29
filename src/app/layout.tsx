import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { AeroPulseProvider } from "@/components/AeroPulseProvider";

export const metadata: Metadata = {
  title: "AeroPulse — Urban Air Quality Assistant",
  description:
    "Real-time urban air quality monitoring, interactive neighborhood pollution maps, 24h forecasts, and AI respiratory health guidance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#070b14] font-sans text-slate-100 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-sky-500 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-slate-950"
        >
          Skip to main content
        </a>
        <AeroPulseProvider>
          <Navbar />
          <main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
            {children}
          </main>
        </AeroPulseProvider>
      </body>
    </html>
  );
}
