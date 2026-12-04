"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("Yapper crashed:", error);
  }, [error]);

  return (
    <main
      role="alert"
      className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <p className="font-serif text-2xl text-primary">Yapper</p>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Something went wrong</h1>
      <p className="text-muted-foreground">
        Try again, or reload the page. Your settings are still saved.
      </p>
      <Button onClick={() => retry()} className="h-11 rounded-full px-6 hover:bg-primary-hover">
        <RotateCcw aria-hidden />
        Try again
      </Button>
    </main>
  );
}
