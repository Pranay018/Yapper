"use client";

import { useId } from "react";
import { Settings2 } from "lucide-react";
import { DurationToggle } from "@/components/DurationToggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { usePreferences } from "@/hooks/usePreferences";
import { RESEARCH_MINUTES, SPEAKING_MINUTES } from "@/types";

export function SettingsDialog() {
  const [prefs, update] = usePreferences();
  const soundId = useId();
  const soundHintId = useId();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Settings"
          className="size-11 rounded-full border border-border bg-card text-foreground shadow-soft hover:bg-lavender-light hover:text-primary"
        >
          <Settings2 className="size-5" aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] gap-6 rounded-3xl p-5 sm:max-w-md sm:p-7">
        <DialogHeader className="gap-1.5 text-left">
          <DialogTitle className="font-serif text-3xl font-normal tracking-tight text-foreground">
            Settings
          </DialogTitle>
          <DialogDescription>Changes are saved automatically on this device.</DialogDescription>
        </DialogHeader>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">Speaking time</h3>
          <DurationToggle
            label="Speaking time"
            options={SPEAKING_MINUTES}
            value={prefs.speakingMinutes}
            onChange={(speakingMinutes) => update({ speakingMinutes })}
            fill
          />
        </section>

        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold text-foreground">Research time</h3>
            <span className="text-xs text-muted-foreground">Deep Research only</span>
          </div>
          <DurationToggle
            label="Research time"
            options={RESEARCH_MINUTES}
            value={prefs.researchMinutes}
            onChange={(researchMinutes) => update({ researchMinutes })}
            fill
          />
        </section>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-background px-4 py-3.5">
          <div>
            <label htmlFor={soundId} className="text-sm font-semibold text-foreground">
              Sound effects
            </label>
            <p id={soundHintId} className="text-xs text-muted-foreground">
              Spin ticks and timer chimes
            </p>
          </div>
          <Switch
            id={soundId}
            aria-describedby={soundHintId}
            checked={prefs.soundEnabled}
            onCheckedChange={(soundEnabled) => update({ soundEnabled })}
          />
        </div>

        <DialogClose asChild>
          <Button className="h-11 w-full rounded-full text-base hover:bg-primary-hover">Done</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
