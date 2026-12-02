// TEMPORARY: one phone-sized scenario, loaded in an iframe by the showcase.
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";

export default async function ComponentShowcaseFramePage() {
  if (process.env.NODE_ENV !== "production") {
    if (IS_CAPACITOR_BUILD) {
      const [{ default: ShowcaseRoot }, { sandboxScript }] = await Promise.all([
        import("../_showcase/ShowcaseRoot"),
        import("../_showcase/sandbox"),
      ]);
      return (
        <>
          <script dangerouslySetInnerHTML={{ __html: await sandboxScript() }} />
          <Suspense fallback={null}><ShowcaseRoot view="frame" /></Suspense>
        </>
      );
    }
  }
  notFound();
}
