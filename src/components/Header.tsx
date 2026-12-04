import Link from "next/link";
import { AudioLines } from "lucide-react";
import { SettingsDialog } from "@/components/SettingsDialog";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";

/** Lucide dropped brand icons, so this is a simple outline glyph in the same style. */
function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4.25" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}

export function Header() {
  return (
    // Equal 1fr side columns keep the Instagram link exactly centered.
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 py-3 sm:py-5 short:py-3 tiny:py-2">
      <Link
        href="/"
        className="group flex items-center gap-2.5 justify-self-start rounded-xl"
        aria-label="Yapper home"
      >
        <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground shadow-soft transition-transform group-hover:-rotate-6">
          <AudioLines className="size-5" aria-hidden />
        </span>
        <span className="font-serif text-[1.75rem] leading-none tracking-tight text-foreground">
          Yapper
        </span>
      </Link>
      <a
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm font-semibold text-foreground shadow-soft transition-colors hover:bg-lavender-light hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <InstagramIcon className="size-[18px] shrink-0 text-primary" />
        <span className="max-[480px]:sr-only">{INSTAGRAM_HANDLE}</span>
        <span className="sr-only"> on Instagram (opens in a new tab)</span>
      </a>
      <div className="justify-self-end">
        <SettingsDialog />
      </div>
    </header>
  );
}
