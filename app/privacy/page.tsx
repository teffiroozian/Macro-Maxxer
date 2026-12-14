import type { Metadata } from "next";
import NativeDocBar from "@/components/native/NativeDocBar";
import HomeBackdrop from "@/components/home/HomeBackdrop";
import HomeSectionContainer from "@/components/home/HomeSectionContainer";
import SurfaceCard from "@/components/ui/SurfaceCard";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Macro Maxxer handles information on the website and in the iPhone app.",
  alternates: {
    canonical: "/privacy",
  },
};

const sectionHeadingClassName = "font-heading text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-xl";
const paragraphClassName = "mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base";
const listClassName = "mt-3 list-disc space-y-1.5 pl-5 text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base";

export default function PrivacyPage() {
  return (
    <div className="relative isolate min-h-[var(--app-viewport-height)]">
      <HomeBackdrop />
      <NativeDocBar title="Privacy Policy" other={{ href: "/terms", label: "Terms" }} />



      <main>
        <HomeSectionContainer className="pb-12 pt-8 sm:pb-16 sm:pt-12">
          <div className="mx-auto max-w-3xl">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-strong">Privacy</p>
              <h1 className="mt-3 font-heading text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50 sm:text-4xl">
                Privacy Policy
              </h1>
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Last updated: December 14, 2026</p>
            </div>

            <SurfaceCard
              as="article"
              radius="large"
              shadow="sm"
              padding="none"
              className="mt-8 space-y-9 bg-white/90 dark:bg-surface-card p-6 backdrop-blur-sm sm:p-10"
            >
              <section>
                <h2 className={sectionHeadingClassName}>1. Introduction</h2>
                <p className={paragraphClassName}>
                  This Privacy Policy explains how Macro Maxxer handles information when you use our restaurant nutrition and macro tools, either on the website at macromaxxer.com or in the Macro Maxxer app for iPhone.
                </p>
                <p className={paragraphClassName}>
                  The short version: Macro Maxxer has no accounts and no sign-in. The meals, orders, and preferences you create stay on your own device. The iPhone app collects nothing on its own. It only sends us what you type into its two forms, Request a restaurant and Send feedback, when you tap Send. The website uses analytics only to understand traffic and performance.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>2. Forms you send</h2>
                <p className={paragraphClassName}>
                  The iPhone app has two optional forms under Profile. Nothing is sent unless you fill one in and tap Send.
                </p>
                <ul className={listClassName}>
                  <li><strong>Request a restaurant:</strong> the restaurant&rsquo;s name, city and state, and, if you add them, its website or Instagram and roughly how many locations it has. We use this to decide which restaurants to add next.</li>
                  <li><strong>Send feedback:</strong> the topic you pick (bug, nutrition, idea, or other) and your message. We use this to fix problems, correct nutrition data, and improve the app.</li>
                </ul>
                <p className={paragraphClassName}>
                  How it works: what you typed is sent over an encrypted connection to our website and stored privately with our hosting provider, Vercel, together with the time it arrived. Only the Macro Maxxer team can read it. We do not attach your name, email address, device ID, location, IP address, or anything else that identifies you, and we do not use submissions for advertising or tracking. Because a submission carries no contact details, we cannot reply to it, so please don&rsquo;t include personal information in your message.
                </p>
                <p className={paragraphClassName}>
                  Macro Maxxer does not require an account. We do not collect names, email addresses, phone numbers, payment information, or health information. If you email us, we receive only what you choose to send in that email.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>3. Information stored on your device</h2>
                <p className={paragraphClassName}>
                  To make the tools work, Macro Maxxer saves some information locally on your device, using your browser&rsquo;s storage on the website or the app&rsquo;s own storage on iPhone. This includes:
                </p>
                <ul className={listClassName}>
                  <li>Meals and orders you build or save</li>
                  <li>Restaurants and menu items you viewed recently</li>
                  <li>Display settings and app preferences</li>
                </ul>
                <p className={paragraphClassName}>
                  This information is never sent to us or to anyone else. It stays on your device until you delete it. You can remove it at any time by clearing your browser&rsquo;s site data for macromaxxer.com, or by deleting the Macro Maxxer app from your iPhone.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>4. The iPhone app</h2>
                <p className={paragraphClassName}>
                  The Macro Maxxer iPhone app does not include analytics, advertising, or tracking tools, and it does not collect data that is linked to you or used to track you. All menu and nutrition data is built into the app. The only information it sends us is a form you choose to send (section 2).
                </p>
                <p className={paragraphClassName}>
                  Some menu item images in the app may load from the restaurant&rsquo;s own image servers. Like any web request, this exposes standard technical information, such as your IP address, to that server. We do not receive or store this information.
                </p>
                <p className={paragraphClassName}>
                  If you choose to share or export an order, the app uses your iPhone&rsquo;s share sheet, and the image or text goes only where you send it.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>5. Website analytics</h2>
                <p className={paragraphClassName}>
                  On the website only, we use Google Analytics, Vercel Web Analytics, and Vercel Speed Insights. These services may automatically collect limited technical and usage information, such as:
                </p>
                <ul className={listClassName}>
                  <li>Pages viewed and interactions with the site</li>
                  <li>Browser and device type</li>
                  <li>Operating system</li>
                  <li>Referring source</li>
                  <li>Performance metrics</li>
                  <li>Approximate location derived from your IP address</li>
                </ul>
                <p className={paragraphClassName}>
                  Google Analytics may use cookies or similar technologies. We use this information only to understand how Macro Maxxer is used, improve the product, and diagnose performance or technical issues. You can limit Google Analytics with your browser&rsquo;s privacy settings or Google&rsquo;s opt-out browser add-on.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>6. Selling or sharing personal information</h2>
                <p className={paragraphClassName}>
                  Macro Maxxer does not sell or rent personal information, does not show ads, and does not share information with data brokers. Our hosting and website analytics providers process information on our behalf according to their own terms and privacy policies.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>7. Data retention</h2>
                <p className={paragraphClassName}>
                  Information stored on your device stays there until you delete it. Form submissions are kept only as long as they are useful for the purpose above, and then deleted; to have one deleted sooner, email us what you sent and roughly when. Website analytics data is kept by the analytics providers according to their settings and retention policies.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>8. Third-party services and links</h2>
                <p className={paragraphClassName}>
                  Macro Maxxer may link to restaurant websites and other third-party services. Those services have their own terms and privacy practices, and Macro Maxxer is not responsible for how they handle information.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>9. Children</h2>
                <p className={paragraphClassName}>
                  Macro Maxxer is not directed at children under 13, and we do not knowingly collect personal information from children.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>10. Changes to this policy</h2>
                <p className={paragraphClassName}>
                  We may update this policy as Macro Maxxer adds features or changes its data practices. When we do, we will update the &ldquo;Last updated&rdquo; date above.
                </p>
              </section>

              <section>
                <h2 className={sectionHeadingClassName}>11. Contact</h2>
                <p className={paragraphClassName}>
                  For privacy questions, email{" "}
                  <a
                    href="mailto:tef.firoozian@gmail.com"
                    className="font-semibold text-accent-strong underline decoration-accent/30 underline-offset-4 transition hover:text-slate-900 dark:hover:text-slate-100 focus-ring"
                  >
                    tef.firoozian@gmail.com
                  </a>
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
