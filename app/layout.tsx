// app/layout.tsx
import { STILL_INIT_SCRIPT } from '@/components/three/still'
import "./globals.css";
import type { ReactNode } from "react";
import { Bricolage_Grotesque, Hanken_Grotesk } from "next/font/google";

const display = Bricolage_Grotesque({ subsets: ["latin"], axes: ["wdth", "opsz"], variable: "--font-display" });
const body    = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-body" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.mruduladidde.com';

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Mrudula Didde • Frontend Engineer & Software Developer",
    template: "%s | Mrudula Didde"
  },
  description: "Portfolio of Mrudula Didde - Frontend Engineer with 12+ years of experience specializing in React, Next.js, TypeScript, and modern web technologies. Explore my projects, skills, and professional experience.",
  keywords: [
    "Mrudula Didde",
    "Frontend Engineer",
    "Software Developer",
    "React Developer",
    "Next.js Developer",
    "TypeScript Developer",
    "Web Developer",
    "Full Stack Developer",
    "UI/UX Developer",
    "Portfolio",
    "Tech Lead",
    "JavaScript Developer"
  ],
  authors: [{ name: "Mrudula Didde" }],
  creator: "Mrudula Didde",
  publisher: "Mrudula Didde",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Mrudula Didde Portfolio",
    title: "Mrudula Didde • Frontend Engineer & Software Developer",
    description: "Portfolio of Mrudula Didde - Frontend Engineer with 12+ years of experience specializing in React, Next.js, TypeScript, and modern web technologies. Explore my projects, skills, and professional experience.",
    images: [
      {
        url: `${siteUrl}/images/og.jpg?v=4`,
        width: 1200,
        height: 630,
        alt: "Mrudula Didde, Principal Engineer, at the start of a 3D trail through 12+ years of work",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Mrudula Didde • Frontend Engineer & Software Developer",
    description: "Portfolio of Mrudula Didde - Frontend Engineer with 12+ years of experience specializing in React, Next.js, TypeScript, and modern web technologies.",
    images: [`${siteUrl}/images/og.jpg?v=4`],
    creator: "@shinydidde",
  },
  alternates: {
    canonical: siteUrl,
  },
  category: "Portfolio",
  classification: "Personal Portfolio Website",
};

// Runs before first paint: skip the splash if it was already shown this session
// (add ?splash to the URL to replay it)
const SPLASH_INIT_SCRIPT = `try{if(sessionStorage.getItem('splash-seen')&&!/[?&]splash\\b/.test(location.search))document.documentElement.dataset.splashSeen='1'}catch(e){}`;

export const viewport = {
  themeColor: "#ff9f8a",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <body className="min-h-screen antialiased">
        <script dangerouslySetInnerHTML={{ __html: SPLASH_INIT_SCRIPT + ';' + STILL_INIT_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
