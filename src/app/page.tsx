import { Header } from "@/components/Header";
import { JsonLd } from "@/components/JsonLd";
import { PracticeApp } from "@/components/practice/PracticeApp";
import { QuickTipCard, QuickTipDisclosure } from "@/components/practice/QuickTipCard";
import { HideDuringSession, SessionActivityProvider } from "@/components/practice/SessionActivity";
import { SiteFooter } from "@/components/SiteFooter";
import { homeGraph } from "@/lib/structured-data";

// Below lg: one centered 42rem column (unchanged). From lg: a 3-column grid
// [tip card | content | balancing spacer] so the content stays centered; the
// spacer column shrinks first when the viewport is tight.
export default function Home() {
  return (
    <SessionActivityProvider>
      <JsonLd data={homeGraph()} />
      <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col px-4 pt-[env(safe-area-inset-top)] sm:px-6 lg:grid lg:max-w-[79rem] lg:grid-cols-[15.5rem_minmax(0,42rem)_minmax(0,15.5rem)] lg:grid-rows-[auto_1fr_auto] lg:justify-center lg:gap-x-6">
        <div className="lg:col-start-2 lg:row-start-1">
          <Header />
        </div>
        <main className="flex flex-1 flex-col micro:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:col-start-2 lg:row-start-2">
          <div className="mt-1 mb-5 text-center animate-rise sm:mt-3 sm:mb-7 short:mt-0 short:mb-4 tiny:mb-3">
            <h1 className="text-[clamp(1.35rem,min(5vw,4.2svh),2.25rem)] leading-tight font-bold tracking-tight text-balance text-foreground">
              Think on your feet. <span className="text-primary">Speak with confidence.</span>
            </h1>
            <p className="mx-auto mt-2 max-w-md text-[0.95rem] text-muted-foreground text-pretty tiny:hidden max-sm:short:hidden">
              Spin a random topic, then talk it through before the timer runs out.
            </p>
          </div>
          <PracticeApp />
          <HideDuringSession>
            <div className="mt-4 short:mt-3 tiny:mt-2 lg:hidden">
              <QuickTipDisclosure />
            </div>
          </HideDuringSession>
        </main>
        <HideDuringSession>
          <div className="hidden lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:block">
            <div className="sticky top-6 mt-24 max-h-[calc(100svh-3rem)] overflow-y-auto animate-rise short:top-4 short:mt-20 short:max-h-[calc(100svh-2rem)] tiny:mt-16">
              <QuickTipCard />
            </div>
          </div>
        </HideDuringSession>
        <SiteFooter className="micro:hidden lg:col-start-2 lg:row-start-3" />
      </div>
    </SessionActivityProvider>
  );
}
