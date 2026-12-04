"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";

interface DurationToggleProps<T extends number> {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Stretch items to fill the available width (shrinks on narrow screens). */
  fill?: boolean;
  className?: string;
}

/** Pill-shaped segmented control for picking whole minutes. */
export function DurationToggle<T extends number>({
  label,
  options,
  value,
  onChange,
  disabled,
  fill = false,
  className,
}: DurationToggleProps<T>) {
  return (
    <ToggleGroup
      type="single"
      aria-label={label}
      value={String(value)}
      onValueChange={(v) => {
        // Radix allows deselecting the active item ("") and a duration is always
        // required; map the string back to a known option rather than casting.
        const next = options.find((o) => String(o) === v);
        if (next !== undefined) onChange(next);
      }}
      disabled={disabled}
      spacing={1}
      className={cn(
        "rounded-full border border-lavender-soft bg-lavender-light p-1",
        fill && "w-full",
        className,
      )}
    >
      {options.map((minutes) => (
        <ToggleGroupItem
          key={minutes}
          value={String(minutes)}
          aria-label={`${minutes} minute${minutes === 1 ? "" : "s"}`}
          className={cn(
            "h-9 rounded-full text-sm font-medium text-foreground transition-colors hover:bg-white/70 hover:text-foreground data-[state=on]:bg-card data-[state=on]:font-semibold data-[state=on]:text-primary data-[state=on]:shadow-soft",
            fill ? "min-w-0 flex-1 px-1" : "min-w-14 px-3",
          )}
        >
          {formatMinutes(minutes)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
