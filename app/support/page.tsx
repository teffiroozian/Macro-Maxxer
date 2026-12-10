import type { Metadata } from "next";
import Link from "next/link";
import HomeBackdrop from "@/components/home/HomeBackdrop";
import HomeSectionContainer from "@/components/home/HomeSectionContainer";
import SurfaceCard from "@/components/ui/SurfaceCard";

export const metadata: Metadata = {
  title: "Support",
  description: "Get help with Macro Maxxer, report a nutrition error, or send feedback.",
  alternates: {
    canonical: "/support",
  },
};

const SUPPORT_EMAIL = "tef.firoozian@gmail.com";

const sectionHeadingClassName = "font-heading text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-xl";
const paragraphClassName = "mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base";
const linkClassName = "font-semibold text-accent-strong underline decoration-accent/30 underline-offset-4 transition hover:text-slate-900 dark:hover:text-slate-100 focus-ring";

const faqs = [
  {
    question: "Where do the nutrition numbers come from?",
    answer:
      "From each restaurant's published nutrition information. Where a restaurant doesn't publish a value, we sometimes estimate it, and those values are marked Estimated in the app. Recipes and portions can vary by location, so treat the numbers as a guide.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No. There's no sign-in. Your orders, saved orders, favorites and settings are stored on your device.",
  },
  {
    question: "Can I order food through Macro Maxxer?",
    answer:
      "No. Macro Maxxer helps you plan what to get and see the totals. It doesn't place orders or take payments.",
  },
  {
    question: "How do I reset the app or clear my data?",
    answer:
      "Your data lives only on your device. Deleting the app removes it, including saved orders and settings.",
  },
  {
    question: "Is Macro Maxxer affiliated with the restaurants?",
    answer: "No. Macro Maxxer isn't affiliated with or endorsed by any restaurant shown in the app.",
  },
];

export default function SupportPage() {
  return (
    <div className="relative isolate min-h-[var(--app-viewport-height)]">
      <HomeBackdrop />

      <main>
        <HomeSectionContainer className="pb-12 pt-8 sm:pb-16 sm:pt-12">
          <div className="mx-auto max-w-3xl">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-strong">Support</p>
              <h1 className="mt-3 font-heading text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50 sm:text-4xl">
                How can we help?
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-500 dark:text-slate-400 sm:text-base">
                Questions, a number that looks wrong, or an idea for the app? Email us and we&apos;ll get back to you.
              </p>
            </div>

            <SurfaceCard
              as="article"
              radius="large"
              shadow="sm"
              padding="none"
              className="mt-8 space-y-9 bg-white/90 dark:bg-surface-card p-6 backdrop-blur-sm sm:p-10"
            >
              <section>
                <h2 className={sectionHeadingClassName}>Contact</h2>
                <p className={paragraphClassName}>
                  Email{" "}
                  <a href={`mailto:${SUPPORT_EMAIL}?subject=Macro%20Maxxer%20support`} className={linkClassName}>
                    {SUPPORT_EMAIL}
                  </a>
                  . To report a nutrition error, include the restaurant, the item and what looks wrong.
                </p>
              </section>

              {faqs.map(({ question, answer }) => (
                <section key={question}>
                  <h2 className={sectionHeadingClassName}>{question}</h2>
                  <p className={paragraphClassName}>{answer}</p>
                </section>
              ))}

              <section>
                <h2 className={sectionHeadingClassName}>Privacy and terms</h2>
                <p className={paragraphClassName}>
                  Read the{" "}
                  <Link href="/privacy" className={linkClassName}>
                    Privacy Policy
                  </Link>{" "}
                  and{" "}
                  <Link href="/terms" className={linkClassName}>
                    Terms of Use
                  </Link>
                  .
                </p>
              </section>
            </SurfaceCard>
          </div>
        </HomeSectionContainer>
      </main>
    </div>
  );
}
