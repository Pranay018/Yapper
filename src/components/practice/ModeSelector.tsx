"use client";

import { BookOpen, Zap, type LucideIcon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MODES, type Mode } from "@/types";

export const MODE_INFO: Record<Mode, { label: string; blurb: string; icon: LucideIcon }> = {
  "quick-fire": {
    label: "Quick Fire",
    blurb: "No prep. Spin a topic and start talking.",
    icon: Zap,
  },
  "deep-research": {
    label: "Deep Research",
    blurb: "Spin a topic, research it on the clock, then speak.",
    icon: BookOpen,
  },
};

interface ModeSelectorProps {
  value: Mode;
  onChange: (mode: Mode) => void;
  disabled?: boolean;
}

export function ModeSelector({ value, onChange, disabled }: ModeSelectorProps) {
  return (
    <ToggleGroup
      type="single"
      aria-label="Practice mode"
      value={value}
      onValueChange={(v) => {
        const next = MODES.find((m) => m === v);
        if (next) onChange(next);
      }}
      disabled={disabled}
      spacing={1}
      className="grid w-full max-w-md grid-cols-2 rounded-full border border-border bg-card p-1 shadow-soft"
    >
      {(Object.keys(MODE_INFO) as Mode[]).map((mode) => {
        const { label, icon: Icon } = MODE_INFO[mode];
        return (
          <ToggleGroupItem
            key={mode}
            value={mode}
            className="h-11 w-full rounded-full px-3 text-sm font-semibold text-foreground transition-colors hover:bg-lavender-light hover:text-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:shadow-lift sm:text-[0.95rem]"
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
