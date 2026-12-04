import type { Metadata } from "next";
import { ContentPage } from "@/components/ContentPage";
import { JsonLd } from "@/components/JsonLd";
import { CONTENT_UPDATED } from "@/lib/content";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, pageMetadata } from "@/lib/site";
import { privacyGraph } from "@/lib/structured-data";

const title = "Privacy policy";
const description =
  "Yapper has no accounts, no cookies, no analytics and never uses your microphone. Your practice settings are stored only in your own browser.";

export const metadata: Metadata = pageMetadata({ title, description, path: "/privacy" });

const h2 = "text-xl font-bold tracking-tight text-foreground";
const body = "mt-2 text-base leading-relaxed text-foreground/90";

export default function PrivacyPage() {
  return (
    <ContentPage
      crumb="Privacy"
      title={title}
      updated={CONTENT_UPDATED}
      intro={<p>The short version: Yapper doesn&apos;t collect personal data. Here are the details.</p>}
    >
      <JsonLd data={privacyGraph(title, description)} />

      <section>
        <h2 className={h2}>What Yapper stores</h2>
        <p className={body}>
          Your practice settings (speaking time, research time, sound on or off, mode and topic
          category) are saved in your browser&apos;s local storage so they&apos;re remembered next
          time. They never leave your device and aren&apos;t sent to us.
        </p>
      </section>

      <section>
        <h2 className={h2}>What Yapper doesn&apos;t do</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-base leading-relaxed text-foreground/90">
          <li>No accounts, sign-up or passwords.</li>
          <li>No cookies, analytics, advertising or tracking scripts.</li>
          <li>No microphone or camera access. Yapper never records you.</li>
          <li>No forms. Nothing you type or say is sent anywhere.</li>
        </ul>
      </section>

      <section>
        <h2 className={h2}>Hosting</h2>
        <p className={body}>
          Like any website, Yapper is served by a hosting provider (Vercel), which may process
          standard technical request data, such as IP address and browser type, to deliver the site
          and protect it from abuse.
        </p>
      </section>

      <section>
        <h2 className={h2}>Deleting your data</h2>
        <p className={body}>
          Clear this site&apos;s data in your browser settings and your saved preferences are gone.
        </p>
      </section>

      <section>
        <h2 className={h2}>Contact</h2>
        <p className={body}>
          Questions? Message us on Instagram at{" "}
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-4"
          >
            {INSTAGRAM_HANDLE}
          </a>
          .
        </p>
      </section>
    </ContentPage>
  );
}
