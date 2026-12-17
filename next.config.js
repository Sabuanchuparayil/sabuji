/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@sabuji/types"],
  experimental: {
    /**
     * Tree-shake barrel exports for heavy client libraries; cuts ~30-40% off
     * per-route JS payloads (recharts and lucide-react are the biggest wins).
     */
    optimizePackageImports: [
      "driver.js",
      "@tanstack/react-query",
      "sonner",
      "recharts",
      "cmdk",
    ],
  },
  async redirects() {
    return [
      { source: "/favicon.ico", destination: "/sabuji-icon.png", permanent: false },
      // Legacy brand pages now live inside the workspace (see src/lib/client-workspace-routes.ts).
      { source: "/dashboard/:clientId/analytics", destination: "/dashboard/:clientId/channels/analytics", permanent: true },
      { source: "/dashboard/:clientId/trends", destination: "/dashboard/:clientId/channels/trends", permanent: true },
      { source: "/dashboard/:clientId/campaigns", destination: "/dashboard/:clientId/channels/campaigns", permanent: true },
    ];
  },
  images: {
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos", pathname: "/**" },
    ],
  },
  async headers() {
    const isProd = process.env.NODE_ENV === "production";
    const scriptSrc = isProd
      ? "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com";
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              scriptSrc,
              "script-src-elem 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: https: blob:",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https: wss:",
              "frame-src 'self'",
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self' https://accounts.google.com https://www.facebook.com https://github.com",
              "object-src 'none'",
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
