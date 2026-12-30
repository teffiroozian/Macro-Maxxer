"use client";

import { createContext, Suspense, useContext, type ReactNode } from "react";
import { ReadonlyURLSearchParams, useSearchParams } from "next/navigation";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";

// Restaurant pages are prebuilt, and a prebuilt page has no query string.
// Without this, useSearchParams() would leave only the loading skeleton in the
// built HTML. The build renders the default menu (empty query) instead, and the
// browser swaps in the real query when the page loads.
const RouteQueryContext = createContext<ReadonlyURLSearchParams | null>(null);
const EMPTY_QUERY = new ReadonlyURLSearchParams();

function LiveRouteQuery({ children }: { children: ReactNode }) {
  return <RouteQueryContext.Provider value={useSearchParams()}>{children}</RouteQueryContext.Provider>;
}

// `prebuilt` is only for pages built ahead of time. On a page rendered per
// request the fallback would send the whole menu a second time.
export function RouteQueryBoundary({ prebuilt, children }: { prebuilt: boolean; children: ReactNode }) {
  if (IS_CAPACITOR_BUILD || !prebuilt) return children;
  return (
    <Suspense fallback={<RouteQueryContext.Provider value={EMPTY_QUERY}>{children}</RouteQueryContext.Provider>}>
      <LiveRouteQuery>{children}</LiveRouteQuery>
    </Suspense>
  );
}

/** useSearchParams() for components that a prebuilt restaurant page renders. */
export function useRouteQuery(): ReadonlyURLSearchParams {
  const query = useContext(RouteQueryContext);
  if (query) return query;
  // A component is always inside the boundary or always outside it, so the
  // hook order never changes between renders.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useSearchParams();
}
