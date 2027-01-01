import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import FirebaseForegroundPushListener from "@/components/firebase-foreground-push-listener";
import PwaRegister from "@/components/pwa-register";
import SplashScreen from "@/components/splash-screen";

// Both fonts are self-hosted (app/fonts), so building and running TXMate never depends on reaching Google Fonts.
// Inter is for everything people read and click; Instrument Serif is for the logo, headings and big numbers.
const inter = localFont({
  src: [
    { path: "./fonts/Inter-Regular.woff", weight: "400", style: "normal" },
    { path: "./fonts/Inter-Medium.woff", weight: "500", style: "normal" },
    { path: "./fonts/Inter-SemiBold.woff", weight: "600", style: "normal" },
    { path: "./fonts/Inter-Bold.woff", weight: "700", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

const instrumentSerif = localFont({
  src: "./fonts/InstrumentSerif-Regular.ttf",
  weight: "400",
  style: "normal",
  variable: "--font-instrument",
  display: "swap",
});

// Plus Jakarta Sans is for the headings on the public home page. Instrument Serif stays for the logo.
const jakarta = localFont({
  src: [
    { path: "./fonts/PlusJakartaSans-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/PlusJakartaSans-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/PlusJakartaSans-800.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TXMate",
  description: "TXMate is a platform that connects students with verified academic mates for personalized tutoring and academic support.",
  applicationName: "TXMate",
  appleWebApp: { capable: true, title: "TXMate", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#7d1f2a",
};

// A plain prop type, so type-checking works on a fresh checkout (the global LayoutProps type only exists after Next.js has generated it).
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${instrumentSerif.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SplashScreen />
        <PwaRegister />
        <FirebaseForegroundPushListener />
        {children}
      </body>
    </html>
  );
}
