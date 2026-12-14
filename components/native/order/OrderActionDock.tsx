import { Bookmark } from "lucide-react";
import Button from "@/components/native/kit/Button";

// Sits above the floating navigation while there is something to act on.
// While a saved meal is being edited the pair becomes Cancel and Save changes.
export default function OrderActionDock({ saved, onSave, onFinish, editing }: {
  saved: boolean;
  onSave: () => void;
  onFinish: () => void;
  editing?: { canSave: boolean; onCancel: () => void; onSave: () => void };
}) {
  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[calc(var(--native-nav-bottom)+158px)] bg-linear-to-t from-slate-50 from-75% to-transparent dark:from-app-background" />
      <div data-floating-island="" className="fixed inset-x-0 bottom-[calc(var(--native-nav-bottom)+76px)] z-20 mx-auto grid max-w-[484px] grid-cols-[138px_minmax(0,1fr)] gap-2.5 px-[max(18px,var(--safe-area-left),var(--safe-area-right))]">
        {editing ? (
          <>
            <Button kind="secondary" size="l" onClick={editing.onCancel}>Cancel</Button>
            <Button size="l" onClick={editing.onSave} disabled={!editing.canSave}>Save changes</Button>
          </>
        ) : (<>
        <Button kind="secondary" size="l" onClick={onSave} aria-label={saved ? "Saved to Meals" : "Save meal"} className={`!px-3 ${saved ? "!text-accent-strong" : ""}`}>
          <Bookmark size={18} strokeWidth={2.3} fill={saved ? "currentColor" : "none"} aria-hidden="true" />{saved ? "Saved" : "Save meal"}
        </Button>
        <Button size="l" onClick={onFinish}>Finish order</Button>
        </>)}
      </div>
    </>
  );
}
