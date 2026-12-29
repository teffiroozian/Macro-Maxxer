import Stepper from "@/components/native/kit/Stepper";

// Customize rows and the Order bar use the kit's S4 stepper (Tef, 2026-12-14).
export default function NativeStepper({ name, count, max, min = 0, onDecrement, onIncrement }: {
  name: string; count: number; max: number; min?: number; onDecrement: () => void; onIncrement: () => void;
}) {
  return <Stepper name={name} count={count} max={max} min={min} onDecrement={onDecrement} onIncrement={onIncrement} />;
}
