import { forwardRef, type ButtonHTMLAttributes } from "react";

// The one button (audit A2.3). Two sizes, one second-button color:
//   l  52 tall, pill: floating bars and docks (Add to order, Update)
//   m  46 tall, 16px corners: inside cards and sheets
// primary = green, secondary = slate (never white), danger = red, text = green link.
const SIZE = {
  l: "h-[52px] rounded-[26px] px-6 text-[16.5px]",
  m: "h-[46px] rounded-2xl px-4 text-[15px]",
} as const;
const KIND = {
  primary: "bg-accent-strong font-bold text-white shadow-elev-brand dark:bg-accent-strong dark:text-white",
  secondary: "bg-slate-200/80 font-semibold text-slate-900 dark:bg-surface-hover dark:text-slate-50",
  danger: "bg-error font-bold text-white",
  text: "!h-11 !px-1 font-semibold text-accent-strong",
} as const;

export type KitButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: keyof typeof SIZE;
  kind?: keyof typeof KIND;
  block?: boolean;
};

export const kitButtonClass = ({ size = "m", kind = "primary", block = false }: Pick<KitButtonProps, "size" | "kind" | "block"> = {}) =>
  `inline-flex min-w-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap transition-transform duration-[120ms] active:scale-[.98] disabled:cursor-default disabled:opacity-45 disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring ${SIZE[size]} ${KIND[kind]} ${block ? "w-full" : ""}`;

const Button = forwardRef<HTMLButtonElement, KitButtonProps>(function Button({ size, kind, block, className = "", type = "button", ...props }, ref) {
  return <button ref={ref} type={type} className={`${kitButtonClass({ size, kind, block })} ${className}`} {...props} />;
});

export default Button;
