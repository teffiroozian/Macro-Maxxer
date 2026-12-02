// TEMPORARY: iOS component showcase for design review. Delete app/dev/ to remove.
// Only renders under `npm run dev:ios`. The import sits inside the NODE_ENV
// branch so production builds (web and Capacitor) drop the showcase code.
import { notFound } from "next/navigation";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";

export default async function ComponentShowcasePage() {
  if (process.env.NODE_ENV !== "production") {
    if (IS_CAPACITOR_BUILD) {
      const [{ default: ShowcaseRoot }, { sandboxScript }] = await Promise.all([
        import("./_showcase/ShowcaseRoot"),
        import("./_showcase/sandbox"),
      ]);
      return (
        <>
          <script dangerouslySetInnerHTML={{ __html: await sandboxScript() }} />
          <ShowcaseRoot view="gallery" />
        </>
      );
    }
  }
  notFound();
}
