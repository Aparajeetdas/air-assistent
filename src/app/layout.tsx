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
        <AeroPulseProvider>
          <Navbar />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
            {children}
          </main>
        </AeroPulseProvider>
      </body>
    </html>
  );
}
