import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Outfit } from "next/font/google";
import localFont from "next/font/local";
import { GlobalSearchProvider } from "@/components/GlobalSearchContext";
import { GlobalItemPreviewProvider } from "@/components/GlobalItemPreviewContext";
import { CartAddConfirmationProvider } from "@/components/CartAddConfirmationContext";
import { BuildInProgressGuardProvider } from "@/components/BuildInProgressGuardContext";
import GlobalSearchOverlay from "@/components/global-search/GlobalSearchOverlay";
import GlobalItemPreviewModal from "@/components/GlobalItemPreviewModal";
import CrossRestaurantCartDialog from "@/components/cart/CrossRestaurantCartDialog";
import InProgressBuildDialog from "@/components/InProgressBuildDialog";
import { RestaurantCatalogProvider } from "@/components/RestaurantCatalogContext";
import { getAllRestaurantsWithMenuCounts } from "@/lib/restaurants";
import GlobalNav from "@/components/GlobalNav";
import { RestaurantUiProvider } from "@/components/RestaurantUiContext";
import CartPreviewDrawer from "@/components/cart/CartPreviewDrawer";
import SiteFooter from "@/components/SiteFooter";
import NativeBottomNav from "@/components/NativeBottomNav";
import NativeSystemBars from "@/components/native/NativeSystemBars";
import CartIconDropdown from "@/components/cart/CartIconDropdown";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { themeBootstrapScript } from "@/lib/theme";
import "./globals.css";

// Central type system for the whole app (Slice 1 establishes this on the
// homepage; other pages still fall back to Outfit as the base body font).
//
// - Outfit (`font-sans`, the default): paragraphs, nav, search input/tabs,
//   eyebrows, badges/pills, buttons, links, and any dense or small-scale
//   UI text. This is the default — most elements need no extra class.
// - Unbounded (`font-heading`): major display moments only — the hero
//   headline, section headings, and prominent restaurant/item names.
//   Never apply it to dense UI, long-form copy, or small text (its
//   letterforms stop reading cleanly below ~text-sm).
//
// `display: "swap"` on both — self-hosted by next/font (no runtime network
// request), so the swap window is effectively immediate rather than a
// visible fallback-font flash.
const outfit = Outfit({
    variable: "--font-outfit",
    subsets: ["latin"],
    display: "swap",
});

// Unbounded is self-hosted (variable weight, Latin) so the heading font never
// depends on a Google Fonts download: a failed download made the dev server,
// and the iPhone live build with it, fall back to Arial.
const unbounded = localFont({
    src: "./fonts/Unbounded-latin.woff2",
    variable: "--font-unbounded",
    weight: "200 900",
    display: "swap",
});

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),

    title: {
        default: `Fast Food Nutrition & Macro Tracker | ${SITE_NAME}`,
        template: `%s | ${SITE_NAME}`,
    },
    description: SITE_DESCRIPTION,

    openGraph: {
        title: `Fast Food Nutrition & Macro Tracker | ${SITE_NAME}`,
        description: SITE_DESCRIPTION,
        url: SITE_URL,
        siteName: SITE_NAME,
        images: [
            {
                url: "/og-image.png",
                width: 1200,
                height: 630,
            },
        ],
        type: "website",
    },
    manifest: "/site.webmanifest",
    icons: {
        icon: [
            { url: "/favicon.svg", type: "image/svg+xml", sizes: "any" },
            { url: "/favicon.ico", type: "image/x-icon" },
        ],
        shortcut: "/favicon.ico",
        apple: "/apple-touch-icon.png",
    },
};

// `viewport-fit=cover` lets fixed bottom bars read real
// `env(safe-area-inset-bottom)` values on iPhone (Safari + the
// Add-to-Home-Screen PWA) instead of it resolving to 0.
export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
};

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const restaurants = await getAllRestaurantsWithMenuCounts();
    return (
        <html suppressHydrationWarning lang="en" className={IS_CAPACITOR_BUILD ? "capacitor-native" : undefined}>
            <head>
                <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
            </head>
            <body
                className={`${outfit.className} ${unbounded.variable} antialiased`}
            >
                <RestaurantCatalogProvider restaurants={restaurants}>
                    <GlobalSearchProvider>
                        <GlobalItemPreviewProvider>
                            <CartAddConfirmationProvider>
                                <BuildInProgressGuardProvider>
                                    <RestaurantUiProvider>
                                        <GlobalNav>{children}</GlobalNav>
                                        {!IS_CAPACITOR_BUILD ? <CartPreviewDrawer /> : null}
                                    </RestaurantUiProvider>
                                    {!IS_CAPACITOR_BUILD ? <SiteFooter /> : null}
                                    <Suspense fallback={null}>
                                        {!IS_CAPACITOR_BUILD ? <GlobalSearchOverlay /> : null}
                                    </Suspense>
                                    <GlobalItemPreviewModal />
                                    <CrossRestaurantCartDialog />
                                    <InProgressBuildDialog />
                                    {IS_CAPACITOR_BUILD ? (
                                        <CartIconDropdown buttonClassName="" variant="sheet" showTrigger={false} />
                                    ) : null}
                                    {IS_CAPACITOR_BUILD ? <NativeBottomNav /> : null}
                                    {IS_CAPACITOR_BUILD ? <NativeSystemBars /> : null}
                                </BuildInProgressGuardProvider>
                            </CartAddConfirmationProvider>
                        </GlobalItemPreviewProvider>
                    </GlobalSearchProvider>
                </RestaurantCatalogProvider>
                {/* Website only: the iOS app collects no data (App Store label "Data Not Collected"). */}
                {!IS_CAPACITOR_BUILD ? (
                    <>
                        <Analytics />
                        <SpeedInsights />
                        <GoogleAnalytics gaId="G-LRJD1DEDVK" />
                    </>
                ) : null}
            </body>
        </html>
    );
}
