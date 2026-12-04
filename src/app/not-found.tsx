import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  // Override the layout's `index, follow` and don't inherit the home canonical.
  robots: { index: false, follow: true },
  alternates: { canonical: null },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-serif text-2xl text-primary">Yapper</p>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">This page doesn&apos;t exist</h1>
      <p className="text-muted-foreground">The link may be old or mistyped. Head back and spin a topic.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-lift hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Go to Yapper
        </Link>
        <Link
          href="/guide"
          className="inline-flex h-11 items-center rounded-full border border-lavender bg-card px-6 font-semibold text-primary hover:bg-lavender-light focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Read the guide
        </Link>
      </div>
    </main>
  );
}
