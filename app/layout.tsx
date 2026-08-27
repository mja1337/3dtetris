import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "Volumino — 2D & 3D Block Puzzle",
  description: "Switch dimensions. Stack the impossible.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  openGraph: {
    title: "Volumino — Switch Dimensions",
    description: "Play in 2D classic or true volumetric 3D.",
    images: [{ url: "/og.png", width: 1731, height: 909, alt: "Volumino 2D and 3D game modes" }],
  },
  twitter: { card: "summary_large_image", title: "Volumino", description: "Switch dimensions. Stack the impossible.", images: ["/og.png"] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#04080b" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
