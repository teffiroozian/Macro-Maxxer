import { notFound } from "next/navigation";
import { Suspense } from "react";
import RestaurantPageContent from "@/components/RestaurantPageContent";
import RestaurantPageSkeleton from "@/components/restaurant-view/RestaurantPageSkeleton";
import { getRestaurantData } from "@/lib/restaurants";
import { getStaticRestaurantParams } from "@/lib/staticRouteParams";

type RestaurantPageProps = {
  params: Promise<{ id: string }>;
};

// Every restaurant page is built once at deploy and served as a file. Don't read
// searchParams here: it makes the server rebuild the whole menu (up to 11 MB of
// HTML) on every visit. Sorted and filtered URLs share this page, and the
// layout's canonical link points search engines at the plain one.
export function generateStaticParams() {
  return getStaticRestaurantParams();
}

// recieves id from the url
// e.g. URL: /restaurant/chipotle => params.id = "chipotle"
export default async function RestaurantPage({
  params,
}: RestaurantPageProps) {
  const { id } = await params;

  // uses that id to load restaurant details and full menu data
  const restaurantData = await getRestaurantData(id);

  // checks if the data exists for the url
  if (!restaurantData || restaurantData.isComingSoon) {
    notFound();
  }

  return (
    <Suspense fallback={<RestaurantPageSkeleton />}>
      <RestaurantPageContent restaurantData={restaurantData} prebuilt />
    </Suspense>
  );
}
