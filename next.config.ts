import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Samostatný server pro Docker (záložní cesta mimo Vercel).
  output: "standalone",
  // pdfkit čte svá data ze souborů – nebalit, nechat jako node_modules.
  serverExternalPackages: ["pdfkit", "svg-to-pdfkit"],
  // Písmo s češtinou pro export PDF.
  outputFileTracingIncludes: {
    "/api/export": ["./public/fonts/*.ttf"],
    // Ukázková rodina pro nové uživatele (lib/demo-data.ts).
    "/": ["./seed/ukazkova-rodina.ged"],
  },
  // GEDCOM se nahrává přes server action (limit Vercel funkce je 4,5 MB).
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
