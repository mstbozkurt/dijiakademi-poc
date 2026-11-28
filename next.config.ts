import type { NextConfig } from "next";

// Oturumlu sayfalar ve tüm API yanıtları hiçbir ara katmanda (CDN dahil) önbelleğe alınmamalı.
const noStore = [
  { key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" },
  { key: "CDN-Cache-Control", value: "no-store" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["mariadb"],
  async headers() {
    return [
      { source: "/panel/:path*", headers: noStore },
      { source: "/ogrenci/:path*", headers: noStore },
      { source: "/api/:path*", headers: noStore },
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};
export default config;
