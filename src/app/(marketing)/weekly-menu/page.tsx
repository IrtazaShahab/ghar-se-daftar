import { MarketingNav } from "@/components/marketing/nav";
import { Footer, WeeklyMenuSection, WhatsAppCTASection } from "@/components/marketing/landing-sections";

/** The menu comes from the database (Admin → Menu edits refresh it at once); this is a fallback refresh. */
export const revalidate = 300;

export const metadata = {
  title: "Weekly Menu",
  description: "View this week’s homemade Pakistani office lunch menu."
};

export default function WeeklyMenuPage() {
  return (
    <>
      <MarketingNav />
      <main>
        <WeeklyMenuSection />
        <WhatsAppCTASection />
      </main>
      <Footer />
    </>
  );
}
