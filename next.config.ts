import type { NextConfig } from "next";

const supabaseHost = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : null;

// client demo: own build folder, never indexed (see scripts/demo.mjs)
const demo = process.env.NEXT_PUBLIC_DEMO === "1";

const config: NextConfig = {
  // the separate folder is only for running both copies on one computer; Vercel expects .next
  distDir: demo && !process.env.VERCEL ? ".next-demo" : ".next",
  // the built-in database reads these at run time, so they have to be shipped with the server functions
  outputFileTracingIncludes: { "/**": ["./supabase/**/*.sql", "./node_modules/@electric-sql/pglite/dist/**"] },
  poweredByHeader: false,
  serverExternalPackages: ["@electric-sql/pglite", "sharp"],
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75],
    remotePatterns: [
      ...(supabaseHost ? [{ protocol: "https" as const, hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }] : []),
      { protocol: "https", hostname: "**.cdninstagram.com" },
    ],
    localPatterns: [{ pathname: "/images/**" }, { pathname: "/api/media/**" }],
  },
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  async headers() {
    return [
      ...(demo ? [{ source: "/(.*)", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }] : []),
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // returning visitors must see a price the admin has just changed, not the copy their browser kept
      { source: "/:locale(ru|kk)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }] },
      { source: "/images/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      { source: "/models/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" }] },
    ];
  },
};
export default config;
