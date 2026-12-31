import type { Metadata, Viewport } from "next";
import { Literata, Source_Sans_3 } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/footer";
import { Grain } from "@/components/grain";
import { site } from "@/content/site";

const literata = Literata({
  subsets: ["latin"],
  variable: "--font-literata",
  display: "swap",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Thit Lwin Soe — Senior Flutter Developer in Myanmar",
    template: "%s — Thit Lwin Soe",
  },
  description:
    "Portfolio of Thit Lwin Soe, a senior Flutter developer in Myanmar with five years of mobile, desktop and web apps — including the ThitKhet Reader and the Momiyuri JLPT platform.",
  applicationName: site.name,
  authors: [{ name: site.name, url: site.github }],
  keywords: [
    "Thit Lwin Soe",
    "portfolio",
    "Flutter developer",
    "Dart",
    "Myanmar developer",
    "Kotlin",
    "Next.js",
    "on-device ML",
  ],
  openGraph: {
    type: "website",
    siteName: site.name,
    title: "Thit Lwin Soe — Senior Flutter Developer",
    description:
      "Five years of shipping Flutter apps for learning, music, food and restaurants — plus an offline-first ebook reader and a JLPT platform written in Myanmar.",
    url: "/",
    locale: "en_US",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Thit Lwin Soe — Software for the way we read, learn & remember" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Thit Lwin Soe — Senior Flutter Developer",
    description:
      "Five years of shipping Flutter apps for learning, music, food and restaurants — plus an offline-first ebook reader and a JLPT platform written in Myanmar.",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#7eafd0",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${literata.variable} ${sourceSans.variable}`}
    >
      <body>
        <div id="top" />
        {children}
        <Footer />
        <Grain />
      </body>
    </html>
  );
}
