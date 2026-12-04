import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AudioLines, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Sign in" };

const MESSAGES: Record<string, { tone: "error" | "info"; text: string }> = {
  config: { tone: "error", text: "Admin sign-in isn't configured on this deployment yet. See docs/ANALYTICS.md." },
  state: { tone: "error", text: "That sign-in link expired or didn't match. Please try again." },
  denied: { tone: "error", text: "GitHub sign-in was cancelled." },
  github: { tone: "error", text: "Couldn't verify your GitHub account. Please try again." },
};

async function Notice({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? MESSAGES[sp.error] : undefined;
  const notice = error ?? (sp.signed_out ? { tone: "info" as const, text: "You've signed out." } : undefined);
  if (!notice) return null;
  return (
    <p
      role={notice.tone === "error" ? "alert" : "status"}
      className={
        notice.tone === "error"
          ? "rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-foreground"
          : "rounded-xl border border-lavender-soft bg-lavender-light p-3 text-sm text-foreground"
      }
    >
      {notice.text}
    </p>
  );
}

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center px-4 py-10">
      <div className="rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
            <AudioLines className="size-5" aria-hidden />
          </span>
          <span className="font-serif text-[1.75rem] leading-none tracking-tight text-foreground">Yapper</span>
        </div>
        <h1 className="mt-6 text-xl font-bold tracking-tight text-foreground">Admin sign-in</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Private analytics. Only the site owner&apos;s GitHub account is authorized.
        </p>
        <div className="mt-5 space-y-4">
          <Suspense>
            <Notice searchParams={searchParams} />
          </Suspense>
          <Button asChild size="lg" className="h-11 w-full text-base">
            {/* A plain link: the route handler must run on click, never on prefetch. */}
            <a href="/api/admin/auth/login">
              <LockKeyhole aria-hidden />
              Sign in with GitHub
            </a>
          </Button>
        </div>
      </div>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        <Link href="/" className="rounded-sm hover:text-primary hover:underline underline-offset-4">
          Back to Yapper
        </Link>
      </p>
    </main>
  );
}
