import RestaurantView from "@/components/RestaurantView";
import RestaurantIdentityHeader from "@/components/restaurant-view/RestaurantIdentityHeader";
import RecentRestaurantTracker from "@/components/RecentRestaurantTracker";
import ScrollToTopOnMount from "@/components/ScrollToTopOnMount";
import { resolveAddonMenuItems } from "@/lib/addonGroups";
import type { RestaurantData } from "@/types/restaurant";
import { getCanonicalMenuItemCount } from "@/lib/restaurantMenuCount";

export default function RestaurantPageContent({
  restaurantData,
}: {
  restaurantData: RestaurantData;
}) {
  const addons = resolveAddonMenuItems(restaurantData.addonGroups, restaurantData.items);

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

        <main className="mx-auto w-full max-w-6xl px-3 pb-12 sm:px-4 lg:px-6">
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
