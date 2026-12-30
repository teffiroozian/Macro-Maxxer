import path from "node:path";
import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";
import { splitImportCatalog } from "./scripts/split-import-catalog.mjs";

const isCapacitorBuild = process.env.CAPACITOR_BUILD === "1";
// `npm run dev:ios`: serve the native iOS interface from the dev server. It
// shares the native build flag but not `output: "export"`, which rejects the
// hosted item routes that scripts/build-capacitor.mjs hides at build time.
// The production guard keeps a stray IOS_DEV from leaking into a real build.
const isIosDev = process.env.IOS_DEV === "1" && process.env.NODE_ENV !== "production";
const isNativeTarget = isCapacitorBuild || isIosDev;
// The iPhone app loads dev:ios from the Mac's network address (`npm run
// ios:live`), so Next must accept that origin for its hot-reload connection.
const lanOrigins = Object.values(networkInterfaces())
  .flat()
  .filter((net) => net && net.family === "IPv4" && !net.internal)
  .map((net) => net!.address);

// Which imported-restaurant catalog this build ships (lib/restaurantImports/
// catalog.ts imports "import-catalog"). Chosen here so only that one file is
// bundled: the staged preview is 23 MB, and a static import of every option
// put it in each screen's startup code even in builds that never read it.
const isDev = process.env.NODE_ENV !== "production";
const importPreview = process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW;
const importCatalogFile = isDev && importPreview === "1"
  ? "./tests/fixtures/first-launch/unverified-cava-preview.json"
  : (isNativeTarget && isDev) || (importPreview === "staged" && (isDev || isNativeTarget))
    ? "./tests/fixtures/first-launch/staged-preview.json"
    : "./lib/restaurantImports/published.json";
// Split into a small restaurant list plus one menu file per restaurant. The
// website loads a menu only when it is needed (all of them were 15 MB of
// JavaScript on every page); the app bundles them all, as before.
const importCatalogModule = splitImportCatalog(process.cwd(), importCatalogFile, { eager: isNativeTarget });

const nextConfig: NextConfig = {
  // Lower dev-server memory use (8 GB Mac).
  experimental: { webpackMemoryOptimizations: true },
  turbopack: { resolveAlias: { "import-catalog": `./${path.relative(process.cwd(), importCatalogModule)}` } },
  webpack: (config, { webpack }) => {
    // A plain alias loses to the tsconfig "paths" entry the tests use, so
    // swap the request itself.
    config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^import-catalog$/, importCatalogModule));
    return config;
  },
  ...(isCapacitorBuild ? { output: "export" as const } : {}),
  // Separate output and tsconfig so dev:ios can run beside `npm run dev`.
  ...(isIosDev
    ? {
        distDir: ".next-ios",
        typescript: { tsconfigPath: "tsconfig.ios-dev.json" },
        allowedDevOrigins: [...lanOrigins, "*.local", "*.trycloudflare.com"],
      }
    : {}),
  env: {
    NEXT_PUBLIC_CAPACITOR_BUILD: isNativeTarget ? "1" : "0",
  },
  outputFileTracingIncludes: {
    // Fonts and the app logo only. Restaurant logos and menu photos are
    // loaded from the site's own static files when a share image revalidates
    // (lib/og/assets.ts); carrying all of them passed Vercel's 250 MB limit.
    '/restaurant/*/opengraph-image': ['./public/fonts/**/*', './public/logo.svg'],
  },
  images: {
    // Menu photos are already 768 px WebP, so they're served as-is: Vercel's
    // resizer bills per new image size and saves almost nothing here.
    unoptimized: true,
    remotePatterns: [
      // Official Chick-fil-A ordering-menu CDN — the generated Chick-fil-A
      // dataset (data/restaurants/chick-fil-a/generated/restaurant.json) points every
      // item/ingredient image at this host instead of a local asset.
      {
        protocol: "https",
        hostname: "www.cfacdn.com",
      },
      {
        protocol: "https",
        hostname: "www.chipotle.com",
      },
      {
        protocol: "https",
        hostname: "miinternal-cdn.chipotle.com",
      },
      {
        protocol: "https",
        hostname: "cloudassets.starbucks.com",
      },
      {
        protocol: "https",
        hostname: "s7d1.scene7.com",
      },
    ],
  },
};

export default nextConfig;
