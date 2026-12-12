import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import type { ReactNode } from "react";
import {
  formatMacroDisplayNumber,
  macroDisplayConfig,
} from "@/components/nutrition/macroDisplay";
import type { NutritionMetricKey as MacroKey } from "@/components/nutrition/macroDisplay";

type MacroStatSize = "summary" | "cartHeaderTotal" | "card" | "gridCard" | "quick" | "cartCompact" | "cartDetailed" | "ingredientCompact";
type MacroStatLabel = "label" | "shortLabel" | "uppercase" | "lowercase";

type MacroStatProps = {
  macroKey: MacroKey;
  value: number | string;
  size: MacroStatSize;
  labelVariant?: MacroStatLabel;
  labelStyle?: "default" | "ingredient";
  delta?: ReactNode;
};

const valueClassBySize: Record<MacroStatSize, string> = {
  summary: "text-2xl font-bold",
  cartHeaderTotal: "text-value-1",
  card: "text-value-2",
  gridCard: "text-lg leading-none font-bold lg:text-xl",
  quick: "text-sm leading-4 font-bold",
  cartCompact: "text-value-inline",
  cartDetailed: "text-base font-semibold",
  ingredientCompact: "text-lg leading-none font-bold sm:text-xl",
};

function resolveLabel(macroKey: MacroKey, labelVariant: MacroStatLabel) {
  const config = macroDisplayConfig[macroKey];

  if (labelVariant === "shortLabel") return config.shortLabel;
  if (labelVariant === "uppercase") return config.label.toUpperCase();
  if (labelVariant === "lowercase") return config.label.toLowerCase();
  return config.label;
}

function formatMacroValue(macroKey: MacroKey, value: number | string) {
  const unit = macroDisplayConfig[macroKey].unit ?? "";

  if (typeof value === "number") {
    return `${formatMacroDisplayNumber(value, macroKey)}${unit}`;
  }

  const trimmedValue = value.trim();
  if (!unit || trimmedValue.toLowerCase().endsWith(unit.toLowerCase())) return trimmedValue;
  return `${trimmedValue}${unit}`;
}

export default function MacroStat({
  macroKey,
  value,
  size,
  labelVariant = "label",
  labelStyle = "default",
  delta,
}: MacroStatProps) {
  const isCompact = size === "quick" || size === "cartCompact" || size === "cartDetailed" || size === "gridCard" || size === "ingredientCompact";
  const baseToneClass = isCompact
    ? macroColorTokens[macroKey].compactValueClassName
    : macroDisplayConfig[macroKey].valueClassNameByVariant.default;
  const toneClass = `${baseToneClass}${macroKey === "totalFat" && size === "gridCard" ? " dark:lg:text-[#336dfa]" : macroKey === "totalFat" && size === "ingredientCompact" ? " dark:sm:text-[#336dfa]" : ""}`;
  const displayValue = formatMacroValue(macroKey, value);
  const label = resolveLabel(macroKey, labelVariant);
  const ingredientLabelClassName = `font-semibold uppercase tracking-wide text-black/80 dark:text-slate-300 ${
    macroKey === "protein" ? "text-[9px] sm:text-[10px]" : "text-[10px]"
  }`;

  if (size === "summary") {
    return (
      <div className="flex flex-col items-center justify-start">
        <div className="inline-flex items-baseline gap-1.5">
          <div className={`${valueClassBySize[size]} ${toneClass}`}>{displayValue}</div>
          {delta ? <span className="text-sm font-bold text-green-600">{delta}</span> : null}
        </div>
        <div className="text-[10px] font-bold">{label}</div>
      </div>
    );
  }

  if (size === "cartHeaderTotal") {
    return (
      <div className="flex flex-col items-center justify-start">
        <div className="inline-flex items-baseline gap-1.5">
          <div className={`${valueClassBySize[size]} ${toneClass}`}>{displayValue}</div>
          {delta ? <span className="text-sm font-bold text-green-600">{delta}</span> : null}
        </div>
        <div className="mt-0.5 text-[11px] font-bold tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      </div>
    );
  }

  if (size === "card" || size === "gridCard") {
    return (
      <div className="flex flex-col items-center justify-start">
        <div className="inline-flex items-baseline gap-1">
          <div className={`${valueClassBySize[size]} ${toneClass}`}>{displayValue}</div>
          {delta ? <span className="text-xs font-bold text-success">{delta}</span> : null}
        </div>
        <div className={labelStyle === "ingredient" ? ingredientLabelClassName : `${size === "gridCard" ? "text-[9px]" : "text-[10px]"} font-bold tracking-wide text-slate-500 dark:text-slate-400`}>{label}</div>
      </div>
    );
  }

  if (size === "quick") {
    return (
      <div className="flex min-w-0 flex-col items-center justify-center">
        <span className={`${valueClassBySize[size]} ${toneClass}`}>{displayValue}</span>
        <span className="text-macro-label mt-1">
          {label}
        </span>
      </div>
    );
  }

  if (size === "cartCompact") {
    return (
      <p className="text-slate-500 dark:text-slate-400">
        {label}:<span className={`ml-1 ${valueClassBySize[size]} ${toneClass}`}>{displayValue}</span>
      </p>
    );
  }

  if (size === "ingredientCompact") {
    return (
      <div className="flex min-w-[44px] flex-col items-center gap-1 sm:min-w-[54px]">
        <div className={`${valueClassBySize[size]} ${toneClass}`}>{displayValue}</div>
        <div
          className={ingredientLabelClassName}
        >
          {label}
        </div>
      </div>
    );
  }

  return (
    <p className="whitespace-nowrap text-slate-500 dark:text-slate-400">
      <span className={`${valueClassBySize[size]} ${toneClass}`}>{displayValue}</span>
      <span className="ml-1 text-xs">{label}</span>
    </p>
  );
}
