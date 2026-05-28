import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { SiteHeader } from "@/components/site-header";
import { Footer } from "@/components/footer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://kitepulse.vercel.app"),
  title: "KitePulse — Kite Mainnet Pulse",
  description:
    "Real-time public dashboard showing every transaction, transfer, bridge, and staking event on Kite Mainnet — with leaderboards, agent rankings, and a live activity feed.",
  icons: {
    icon: "/brand/kite-logo-mark-beige.png",
  },
  openGraph: {
    title: "KitePulse — Kite Mainnet Pulse",
    description:
      "Real-time activity across Kite's agentic economy. Leaderboards, live feeds, and network health at a glance.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          storageKey="kitepulse-theme"
          disableTransitionOnChange
        >
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
