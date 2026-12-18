import type { NextConfig } from "next";

const noIndex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  // The tests' server builds into its own folder (playwright.config.ts), so it can run next to `npm run dev`
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // PGlite (local dev database) ships WASM files and must not be bundled; nor its pgvector extension (a .tar.gz it loads)
  serverExternalPackages: ["@electric-sql/pglite", "@electric-sql/pglite-pgvector"],
  experimental: {
    // A page you've opened stays in the browser's router cache for 5 minutes: going back to it (by a link, a tab or
    // Back) shows it straight away, with its data, instead of loading it again behind a skeleton. Anything saved in
    // the app empties this cache (every server action calls revalidatePath), so your own changes always show; the
    // print orders page refreshes itself (AutoRefresh). Default: 0 (every visit loads again).
    staleTimes: { dynamic: 300 },
  },
  // The expense statement PDF reads its font files from assets/fonts at run time
  outputFileTracingIncludes: {
    "/admin/expenses/bookings/**": ["./assets/fonts/**/*"],
  },
  async headers() {
    return [
      { source: "/login", headers: noIndex },
      { source: "/admin/:path*", headers: noIndex },
      { source: "/admin", headers: noIndex },
      { source: "/print/:path*", headers: noIndex },
      { source: "/print", headers: noIndex },
    ];
  },
  // Car pages moved under Car Bookings; keep old bookmarks working
  async redirects() {
    return [
      { source: "/admin/bookings", destination: "/admin/cars/bookings", permanent: false },
      { source: "/admin/calendar", destination: "/admin/cars/calendar", permanent: false },
      { source: "/admin/activity", destination: "/admin/cars/activity", permanent: false },
      // The counter QR code holds the short link HTTPS://…/P (capitals keep the code small and easy to scan)
      { source: "/P", destination: "/print", permanent: false },
    ];
  },
};

export default nextConfig;
