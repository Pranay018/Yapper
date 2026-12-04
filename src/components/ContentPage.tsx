import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";

interface ContentPageProps {
  /** Breadcrumb label for this page. */
  crumb: string;
  title: string;
  intro: ReactNode;
  updated?: string;
  children: ReactNode;
}

/** Shared shell for text pages (Guide, Privacy): readable column, breadcrumb, footer. */
export function ContentPage({ crumb, title, intro, updated, children }: ContentPageProps) {
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col px-4 pt-[env(safe-area-inset-top)] sm:px-6">
      <Header />
      <main className="flex-1 pb-10">
        <nav aria-label="Breadcrumb" className="mt-2 text-sm text-muted-foreground">
          <ol className="flex items-center gap-1">
            <li>
              <Link href="/" className="rounded-sm hover:text-primary hover:underline underline-offset-4">
                Home
              </Link>
            </li>
            <li aria-hidden>
              <ChevronRight className="size-3.5" />
            </li>
            <li aria-current="page" className="font-medium text-foreground">
              {crumb}
            </li>
          </ol>
        </nav>
        <article className="mt-5">
          <header>
            <h1 className="text-[clamp(1.75rem,5vw,2.5rem)] leading-tight font-bold tracking-tight text-balance text-foreground">
              {title}
            </h1>
            <div className="mt-3 text-lg text-muted-foreground text-pretty">{intro}</div>
            {updated && (
              <p className="mt-3 text-sm text-muted-foreground">
                Last updated{" "}
                <time dateTime={updated}>
                  {new Date(`${updated}T00:00:00Z`).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </time>
              </p>
            )}
          </header>
          <div className="mt-8 space-y-10">{children}</div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

/** Primary call to action back to the practice tool. */
export function PracticeCta() {
  return (
    <Link
      href="/"
      className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground shadow-lift transition-colors hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      Start practicing
    </Link>
  );
}
