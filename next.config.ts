import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Carpeta de build por entorno: un servidor de prueba (NEXT_DIST_DIR=.next-3010) no pisa el `.next` del dev de Adrián.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }]
      }
    ];
  }
};

export default nextConfig;
