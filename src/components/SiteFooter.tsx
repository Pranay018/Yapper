import Link from "next/link";
import { cn } from "@/lib/utils";

const link =
  "rounded-sm font-medium text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none";

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        "pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-xs text-muted-foreground",
        className,
      )}
    >
      <p>
        Everything stays in your browser. No account needed.{" "}
        <span className="whitespace-nowrap">
          <Link href="/guide" className={link}>
            Guide
          </Link>
          <span aria-hidden> · </span>
          <Link href="/privacy" className={link}>
            Privacy
          </Link>
        </span>
      </p>
    </footer>
  );
}
