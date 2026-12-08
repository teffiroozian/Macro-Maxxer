import { Suspense } from "react";
import { redirect } from "next/navigation";
import NativeSearchPage from "@/components/native/NativeSearchPage";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";
import { getNativeRestaurantSummaries } from "@/lib/restaurants/nativeRestaurantSummaries";

export default async function SearchPage() {
  if (!IS_CAPACITOR_BUILD) {
    redirect("/");
  }

  return (
    <Suspense fallback={null}>
      <NativeSearchPage restaurants={await getNativeRestaurantSummaries()} />
    </Suspense>
  );
}
