import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Latin } from "next/font/google";
import "./globals.css";
import Providers from "./providers";

const anek = Anek_Latin({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-anek",
  display: "swap",
});

// Hindi on the share page; only fetched when Devanagari text is on screen.
const anekDeva = Anek_Devanagari({
  subsets: ["devanagari"],
  axes: ["wdth"],
  variable: "--font-anek-deva",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "House Help Tracker",
  description: "Attendance + salary tracker",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#24206e" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1858" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${anek.variable} ${anekDeva.variable}`}>
      <head>
        {/* Anti-flash: apply stored theme before first paint */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){var t=localStorage.getItem('theme')||(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.classList.toggle('dark',t==='dark')})()` }} />
      </head>
      <body className="relative min-h-screen overflow-x-hidden bg-ground font-sans text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
