import type { ReactNode } from "react";

export const metadata = { title: "DijiAkademi POC", robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body style={{ fontFamily: "system-ui, sans-serif", maxWidth: 760, margin: "2rem auto", padding: "0 1rem", lineHeight: 1.5 }}>
        <p style={{ fontSize: 13, color: "#666" }}>DijiAkademi teknik doğrulama uygulaması — geçicidir, yalnız sentetik veri içerir.</p>
        {children}
      </body>
    </html>
  );
}
