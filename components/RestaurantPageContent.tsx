import RestaurantView from "@/components/RestaurantView";
import { RouteQueryBoundary } from "@/components/RouteQuery";
import RestaurantIdentityHeader from "@/components/restaurant-view/RestaurantIdentityHeader";
import RecentRestaurantTracker from "@/components/RecentRestaurantTracker";
import ScrollToTopOnMount from "@/components/ScrollToTopOnMount";
import { resolveAddonMenuItems } from "@/lib/addonGroups";
import type { RestaurantData } from "@/types/restaurant";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";
import NativeRestaurantPage from "@/components/native/restaurant/NativeRestaurantPage";
import NativeChipotlePage from "@/components/native/chipotle/NativeChipotlePage";
import NativeBuilderRestaurantPage from "@/components/native/builder/NativeBuilderRestaurantPage";
import { getCanonicalMenuItemCount } from "@/lib/restaurantMenuCount";

export default function RestaurantPageContent({
  restaurantData,
  prebuilt = false,
}: {
  restaurantData: RestaurantData;
  /** True on the page that is built ahead of time, where no query string exists yet. */
  prebuilt?: boolean;
}) {
  const addons = resolveAddonMenuItems(restaurantData.addonGroups, restaurantData.items);

  if (IS_CAPACITOR_BUILD && restaurantData.hasBuildYourOwn && restaurantData.id === "chipotle") {
    return (
      <>
        <RecentRestaurantTracker restaurantId={restaurantData.id} />
        <ScrollToTopOnMount />
        <NativeChipotlePage restaurantData={restaurantData} />
      </>
    );
  }

  // Imported restaurants with Build Your Own (CAVA and future imports) use the
  // universal ordering engine in the native design system.
  if (IS_CAPACITOR_BUILD && restaurantData.experience?.builderItemIds.length && restaurantData.id !== "chipotle") {
    return (
      <>
        <RecentRestaurantTracker restaurantId={restaurantData.id} />
        <ScrollToTopOnMount />
        <NativeBuilderRestaurantPage restaurantData={restaurantData} />
      </>
    );
  }

  if (IS_CAPACITOR_BUILD && !restaurantData.hasBuildYourOwn) {
    return (
      <>
        <RecentRestaurantTracker restaurantId={restaurantData.id} />
        <ScrollToTopOnMount />
        <NativeRestaurantPage restaurantData={restaurantData} />
      </>
    );
  }

  return (
    <>
      <div className="min-h-[calc(var(--app-viewport-height)+24rem)] w-full bg-app-background">
        <RecentRestaurantTracker restaurantId={restaurantData.id} />
        <ScrollToTopOnMount />

        <RestaurantIdentityHeader
          restaurantId={restaurantData.id}
          name={restaurantData.name}
          logo={restaurantData.logo}
          description={restaurantData.description}
          itemCount={getCanonicalMenuItemCount(restaurantData.items)}
          nutritionSourceUrl={restaurantData.nutritionSourceUrl}
          lastUpdated={restaurantData.lastUpdated}
        />

        <main className="native-nav-page mx-auto w-full max-w-6xl px-3 pb-12 sm:px-4 lg:px-6">
          <RouteQueryBoundary prebuilt={prebuilt}>
            <RestaurantView
              menuSizeSelector={restaurantData.menuSizeSelector}
              restaurantId={restaurantData.id}
              restaurantName={restaurantData.name}
              restaurantLogo={restaurantData.logo}
              hasBuildYourOwn={restaurantData.hasBuildYourOwn}
              items={restaurantData.items}
              ingredients={restaurantData.ingredients}
              addons={addons}
              customizationRules={restaurantData.customizationRules}
              builderConfig={restaurantData.builderConfig}
            />
          </RouteQueryBoundary>
          {restaurantData.nutritionSourceAttribution ? (
            <p className="mx-auto mt-12 max-w-3xl border-t border-black/5 pt-5 text-center text-xs leading-5 text-slate-500 sm:mt-14">
              {restaurantData.nutritionSourceAttribution}
            </p>
          ) : null}
          {restaurantData.id === "in-n-out" && (
            <p className="mx-auto mt-3 max-w-3xl text-center text-xs leading-5 text-slate-500">
              The 15, 22 and 29 fl oz Diet Coke servings report less than 1 g of carbs. Macro calculations use an estimate of 0.5 g for those servings.
              {" "}<a className="underline" href="/restaurants/in-n-out/image-credits.txt">AI-generated menu image credits</a>
            </p>
          )}
        </main>
      </div>
    </>
  );
}
