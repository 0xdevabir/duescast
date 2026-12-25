import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3103"),
  title: { default: "Duescast: a 30-year reserve forecast for condo boards", template: "%s | Duescast" },
  description:
    "List the shared parts of your building, see the years the money runs out, and find dues that hold for 30 years.",
  openGraph: { siteName: "Duescast", type: "website", locale: "en_US" },
};

export const viewport: Viewport = { themeColor: "#f3f6f7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-US">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
