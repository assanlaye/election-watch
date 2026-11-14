import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";

import { WhatsAppFloat } from "@/components/WhatsAppFloat";

import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700"],
});

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Election Watch: Transparent campus elections",
  description:
    "Campus elections for UTG students. Browse candidates, cast ballots, and follow live results.",
  icons: {
    icon: [{ url: "/favicon.png", type: "image/png" }],
    apple: [{ url: "/favicon.png" }],
  },
  openGraph: {
    title: "Election Watch",
    description:
      "Transparent campus elections: candidates, ballots, and live results.",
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
      className={`${display.variable} ${sans.variable}`}
      // Extensions (e.g. CRX emulator) may inject attrs onto <html> before hydrate.
      suppressHydrationWarning
    >
      <body className="overflow-x-hidden font-sans antialiased">
        {children}
        <WhatsAppFloat />
      </body>
    </html>
  );
}
