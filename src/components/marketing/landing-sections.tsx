import Image from "next/image";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, SectionHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatCurrencyPKR, whatsappUrl, cn } from "@/lib/utils";
import { plans } from "@/data/menu";
import { foodImages, sectionImages } from "@/data/food-images";
import {
  ArrowRight,
  Award,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  HeartHandshake,
  Mail,
  MapPin,
  MessageCircle,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Utensils
} from "lucide-react";
import { WeeklyMenu } from "@/components/marketing/weekly-menu";
import { FoodImage } from "@/components/ui/food-image";
import { FAQAccordion } from "@/components/marketing/faq-accordion";
import { CorporateRequestDialog } from "@/components/marketing/corporate-request-dialog";
import { Reveal } from "@/components/motion/reveal";
import { CountUp } from "@/components/motion/count-up";
import { generateSubscriptionInquiryMessage } from "@/lib/order";

const reasons = [
  { title: "Not fast food", text: "Balanced homemade meals that feel lighter during office hours.", icon: Utensils },
  { title: "Women-led home kitchens", text: "Support skilled home chefs while getting trusted ghar ka khana.", icon: HeartHandshake },
  { title: "Office-friendly delivery", text: "Daily lunch slots designed for teams, banks, startups, and call centers.", icon: PackageCheck },
  { title: "Simple subscription", text: "Choose weekly or monthly plans and remove daily lunch confusion.", icon: ShieldCheck }
];

const steps = ["Choose your plan", "Pick from 2 daily meals", "Freshly cooked by home chefs", "Delivered to your office"];

export function WhyChooseSection() {
  return (
    <section id="why" className="py-16 md:py-24">
      <div className="container-gsd">
        <SectionHeader
          eyebrow="Why choose us"
          title="A better office lunch habit, built around trust."
          description="Ghar Se Daftar is designed for professionals who want homemade Pakistani food without daily ordering stress."
        />
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {reasons.map(({ title, text, icon: Icon }) => (
            <Card key={title} className="spotlight">
              <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-6" /></div>
              <h3 className="text-xl font-extrabold tracking-[-0.02em]">{title}</h3>
              <p className="mt-3 leading-7 text-muted">{text}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorksSection() {
  return (
    <section className="py-16 md:py-24">
      <div className="container-gsd">
        <SectionHeader eyebrow="How it works" title="From menu selection to lunch desk in four simple steps." />
        <div className="grid gap-5 md:grid-cols-4">
          {steps.map((step, index) => (
            <Card key={step} className="spotlight relative">
              <div className="mb-8 text-5xl font-extrabold tracking-[-0.04em] text-accent">0{index + 1}</div>
              <h3 className="text-xl font-extrabold tracking-[-0.02em]">{step}</h3>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

const storyStats = [
  {
    value: 64,
    suffix: "+",
    label: "verified home chefs in onboarding pipeline",
    icon: ChefHat,
    background: "linear-gradient(150deg, #2d6843 0%, #214f32 48%, #163a24 100%)",
    glow: "rgba(217, 168, 95, 0.32)",
    badge: "bg-white/12 text-accent ring-white/20"
  },
  {
    value: 28,
    suffix: "",
    label: "corporate offices ready for team lunch plans",
    icon: Building2,
    background: "linear-gradient(150deg, #c08a4c 0%, #966331 50%, #6c431d 100%)",
    glow: "rgba(255, 236, 200, 0.34)",
    badge: "bg-white/15 text-white ring-white/25"
  }
];

const storyPoints = [
  { label: "Cooked fresh each morning", icon: Flame },
  { label: "Hygiene-checked kitchens", icon: ShieldCheck },
  { label: "Packed for the office", icon: PackageCheck }
];

/**
 * "Ammi's Kitchen to Office". A 2-column grid with items-stretch: the text
 * card and the right column (image + stats) share top and bottom edges.
 * Mobile order: text, image, stats.
 */
export function StorySection() {
  return (
    <section className="py-16 md:py-24">
      <div className="container-gsd grid items-stretch gap-5 lg:grid-cols-2 lg:gap-6">
        <Reveal className="h-full">
          <div className="glass-card relative flex h-full flex-col overflow-hidden rounded-[36px] p-7 sm:p-8 md:p-12">
            <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[radial-gradient(circle,rgba(217,168,95,0.22),transparent_70%)]" />
            <div className="relative flex flex-1 flex-col justify-center">
              <Badge className="w-fit">Ammi’s Kitchen to Office</Badge>
              <h2 className="mt-5 text-balance text-3xl font-extrabold leading-tight tracking-[-0.03em] md:text-5xl">
                Bringing the care of home kitchens into busy office days.
              </h2>
              <p className="mt-6 text-lg leading-8 text-muted">
                Across Pakistan, many homes prepare food with care, skill, and love every day. Ghar Se Daftar connects trusted home chefs, especially household women, with office professionals who want fresh, simple, and comforting meals during work.
              </p>
            </div>
            <ul className="relative mt-8 grid gap-3 border-t border-border pt-6 sm:grid-cols-3">
              {storyPoints.map(({ label, icon: Icon }) => (
                <li key={label} className="flex items-center gap-2.5 text-sm font-bold text-primary/85">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        <div className="flex flex-col gap-4 sm:gap-5">
          <Reveal delay={100} className="flex-1">
            <div className="relative aspect-[16/10] h-full min-h-56 w-full overflow-hidden rounded-[32px] bg-card shadow-xl shadow-primary/10">
              <FoodImage
                src={foodImages.storyKitchen}
                alt="A homemade Pakistani spread of pulao, chicken karahi, keema, seekh kebabs, raita and salad on a carved wooden table"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-primary/35 via-transparent to-transparent" />
            </div>
          </Reveal>

          <div className="grid grid-cols-2 gap-4 sm:gap-5">
            {storyStats.map(({ value, suffix, label, icon: Icon, background, glow, badge }, index) => (
              <Reveal key={label} delay={180 + index * 100} className="h-full">
                <Card
                  variant="plain"
                  className="spotlight spotlight-dark hover-lift relative flex h-full flex-col overflow-hidden rounded-[28px] border border-white/10 p-5 text-white shadow-xl shadow-primary/15 hover:shadow-2xl sm:p-7"
                  style={{ background }}
                >
                  <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full" style={{ background: `radial-gradient(circle, ${glow}, transparent 70%)` }} />
                  <span className={cn("relative grid size-11 place-items-center rounded-full ring-1 sm:size-12", badge)}>
                    <Icon className="size-5 sm:size-6" aria-hidden="true" />
                  </span>
                  <CountUp value={value} suffix={suffix} className="relative mt-5 block text-4xl font-extrabold tracking-[-0.03em] sm:mt-7 md:text-5xl" />
                  <p className="relative mt-2 text-sm leading-6 text-white/80">{label}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function WeeklyMenuSection() {
  return (
    <section id="menu" className="py-16 md:py-24">
      <div className="container-gsd">
        <SectionHeader
          eyebrow="Weekly menu"
          title="Two curated choices every day. Simple for customers, manageable for kitchens."
          description="Customers choose from two meals daily. Saturday is an optional add-on for teams that work weekends."
        />
        <WeeklyMenu />
      </div>
    </section>
  );
}

/** Decorative section photo with a slow zoom, kept under a brand overlay. */
function SectionBackdrop({ src, overlay, pattern = true }: { src: string; overlay: string; pattern?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Image src={src} alt="" fill sizes="(max-width: 1180px) 100vw, 1180px" className="bg-slow-zoom object-cover" />
      <div className="absolute inset-0" style={{ background: overlay }} />
      {pattern ? <div className="pattern-jaali absolute inset-0 [mask-image:radial-gradient(ellipse_at_top_right,#000_10%,transparent_70%)]" /> : null}
    </div>
  );
}

export function MealDetailsSection() {
  const details = ["Main dish", "Roti or rice", "Salad", "Raita/chutney when applicable", "Hygienic packaging", "Office delivery slot"];
  return (
    <section className="py-16 md:py-24">
      <div className="container-gsd relative isolate overflow-hidden rounded-[36px] text-white shadow-2xl shadow-primary/20">
        <SectionBackdrop
          src={sectionImages.spiceTexture}
          overlay="linear-gradient(115deg, rgba(19,50,31,0.95) 0%, rgba(27,70,44,0.86) 45%, rgba(22,58,36,0.7) 100%)"
        />
        <div className="grid gap-10 p-7 sm:p-8 md:p-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <Reveal>
            <Badge variant="glass">Meal details</Badge>
            <h2 className="mt-5 text-balance text-3xl font-extrabold leading-tight tracking-[-0.03em] md:text-5xl">Every lunch is planned for a balanced office day.</h2>
            <p className="mt-5 leading-8 text-white/75">Meals are homemade and may vary slightly based on seasonal ingredients and kitchen availability.</p>
          </Reveal>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {details.map((item, index) => (
              <Reveal key={item} delay={index * 80} className="h-full">
                <div className="spotlight spotlight-dark hover-lift flex h-full items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 text-sm font-semibold shadow-lg shadow-black/5 backdrop-blur-md hover:border-white/25 hover:bg-white/15">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent/20 text-accent">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                  </span>
                  {item}
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PlansSection() {
  return (
    <section id="plans" className="py-16 md:py-24">
      <div className="container-gsd">
        <SectionHeader eyebrow="Subscription plans" title="Start small, then make homemade lunch your daily office routine." />
        <div className="mx-auto grid max-w-2xl items-stretch gap-5 lg:max-w-none lg:grid-cols-3 lg:gap-6">
          {plans.map((plan, index) => {
            const featured = Boolean(plan.highlighted);
            return (
              <Reveal key={plan.name} delay={index * 110} className="h-full">
                <Card
                  variant="plain"
                  className={cn(
                    "spotlight hover-lift relative flex h-full flex-col overflow-hidden rounded-[30px] p-7 md:p-8",
                    featured
                      ? "spotlight-dark text-white shadow-2xl shadow-primary/30 ring-1 ring-accent/45 hover:shadow-[0_30px_70px_-20px_rgba(22,58,36,0.6)]"
                      : "glass-card hover:border-primary/20 hover:shadow-[0_24px_56px_rgba(28,45,32,0.12)]"
                  )}
                  style={featured ? { background: "linear-gradient(160deg, #26593b 0%, #1c4a2f 46%, #12301f 100%)" } : undefined}
                >
                  {featured ? (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                      <div className="pattern-jaali absolute inset-0 [mask-image:linear-gradient(180deg,#000,transparent_75%)]" />
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_0%,rgba(217,168,95,0.32),transparent_55%)]" />
                      <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent to-transparent" />
                    </div>
                  ) : null}

                  <div className="relative flex items-center justify-between gap-3">
                    <span className={cn("grid size-11 place-items-center rounded-full", featured ? "bg-white/10 text-accent ring-1 ring-white/15" : "bg-primary/10 text-primary")}>
                      {featured ? <Sparkles className="size-5" aria-hidden="true" /> : <Utensils className="size-5" aria-hidden="true" />}
                    </span>
                    {featured ? (
                      <Badge variant="gold">
                        <Star className="size-3.5 fill-current" aria-hidden="true" /> Most popular
                      </Badge>
                    ) : null}
                  </div>

                  <CardHeader className="relative mt-6 gap-0">
                    <CardTitle className={cn("text-2xl tracking-[-0.03em] md:text-3xl", featured ? "text-white" : "text-foreground")}>{plan.name}</CardTitle>
                    <div className="mt-5 flex items-end gap-2">
                      <span className={cn("text-4xl font-extrabold tracking-[-0.04em] md:text-5xl", featured ? "text-white" : "text-foreground")}>
                        {formatCurrencyPKR(plan.price).replace("PKR", "Rs.")}
                      </span>
                    </div>
                    <p className={cn("mt-2 font-medium", featured ? "text-accent" : "text-muted")}>{plan.cadence}</p>
                    <CardDescription className={cn("mt-5 text-base leading-7", featured ? "text-white/80" : "text-muted")}>{plan.description}</CardDescription>
                  </CardHeader>

                  <CardContent className="relative mt-7">
                    <ul className={cn("space-y-3 rounded-[22px] p-5", featured ? "bg-white/10 ring-1 ring-white/15 backdrop-blur-sm" : "border border-border/70 bg-white/55")}>
                      {plan.features.map((feature) => (
                        <li key={feature} className={cn("flex items-center gap-3 text-sm font-semibold", featured ? "text-white/90" : "text-foreground")}>
                          <CheckCircle2 className={cn("size-4 shrink-0", featured ? "text-accent" : "text-primary")} aria-hidden="true" /> {feature}
                        </li>
                      ))}
                    </ul>
                  </CardContent>

                  {/* mt-auto pins every button to the same baseline; pt-8 keeps clear space above it. */}
                  <CardFooter className="relative mt-auto pt-8">
                    <ButtonLink href="/subscribe" variant={featured ? "accent" : "primary"} className="group/cta w-full">
                      Choose Plan
                      <ArrowRight className="transition-transform duration-200 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                    </ButtonLink>
                  </CardFooter>
                </Card>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const corporatePills = [
  { label: "10–25 employees", icon: Users },
  { label: "25–50 employees", icon: Users },
  { label: "50+ employees", icon: Building2 },
  { label: "Monthly invoices", icon: ReceiptText }
];

export function CorporateSection() {
  return (
    <section id="corporate" className="py-16 md:py-24">
      <div className="container-gsd relative isolate overflow-hidden rounded-[36px] text-white shadow-2xl shadow-secondary/20">
        <SectionBackdrop
          src={sectionImages.officeTeamLunch}
          overlay="linear-gradient(110deg, rgba(64,38,15,0.96) 0%, rgba(110,68,30,0.9) 48%, rgba(150,99,49,0.78) 100%)"
        />
        <div className="grid items-center gap-8 p-7 sm:p-8 md:p-14 lg:grid-cols-2">
          <div>
            <Reveal>
              <Badge variant="glass">Corporate packages</Badge>
            </Reveal>
            <Reveal delay={80}>
              <h2 className="mt-5 text-balance text-3xl font-extrabold leading-tight tracking-[-0.03em] md:text-5xl">Lunch plans for teams, offices, call centers, and banks.</h2>
            </Reveal>
            <Reveal delay={160}>
              <p className="mt-5 leading-8 text-white/80">Get bulk employee lunch management, weekly menu selection, dedicated delivery slots, and monthly billing.</p>
            </Reveal>
            <Reveal delay={240}>
              <CorporateRequestDialog>
                <Button variant="accent" className="group/cta mt-8">
                  Request Corporate Package
                  <ArrowRight className="transition-transform duration-200 group-hover/cta:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                </Button>
              </CorporateRequestDialog>
            </Reveal>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {corporatePills.map(({ label, icon: Icon }, index) => (
              <Reveal key={label} delay={200 + index * 90} className="h-full">
                <div className="spotlight spotlight-dark hover-lift flex h-full flex-col gap-4 rounded-3xl border border-white/15 bg-white/10 p-5 shadow-lg shadow-black/10 backdrop-blur-md hover:border-white/30 hover:bg-white/15 sm:p-6">
                  <span className="grid size-10 place-items-center rounded-full bg-white/15 text-accent ring-1 ring-white/20">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="text-lg font-extrabold leading-tight tracking-[-0.02em] sm:text-xl xl:text-[22px]">{label}</span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ChefShowcaseSection() {
  const chefs = [
    { name: "Chef Shazia", area: "Johar Town", specialty: "Daal, Sabzi, Chicken Salan", imageSrc: "/images/chefs/chef-shazia.png", rating: "4.9" },
    { name: "Chef Noreen", area: "Gulberg", specialty: "Biryani, Pulao, Raita", imageSrc: "/images/chefs/chef-noreen.png", rating: "4.8" },
    { name: "Chef Nadia", area: "DHA", specialty: "Healthy roti meals", imageSrc: "/images/chefs/chef-farah.png", rating: "4.9" }
  ];
  return (
    <section id="chefs" className="py-16 md:py-24">
      <div className="container-gsd">
        <SectionHeader eyebrow="Home chefs" title="Verified home kitchens with real Pakistani food experience." />
        <div className="grid gap-5 md:grid-cols-3">
          {chefs.map((chef) => (
            <Card key={chef.name} className="spotlight overflow-hidden p-0">
              <div className="relative h-64 overflow-hidden bg-card">
                <FoodImage
                  src={chef.imageSrc}
                  alt={`${chef.name}, verified female home chef in Lahore`}
                  sizes="(max-width: 768px) 100vw, 33vw"
                />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-foreground/55 to-transparent" />
                <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-white/92 px-3 py-2 text-sm font-bold text-primary shadow-lg">
                  <Award className="size-4" />
                  Verified Kitchen
                </div>
              </div>
              <div className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-2xl font-extrabold tracking-[-0.03em]">{chef.name}</h3>
                    <p className="mt-2 flex items-center gap-2 text-muted">
                      <MapPin className="size-4 text-secondary" />
                      {chef.area}, Lahore
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-accent/18 px-3 py-1.5 text-sm font-bold text-secondary">
                    <Star className="size-4 fill-current" />
                    {chef.rating}
                  </div>
                </div>
                <div className="mt-5 rounded-[20px] border border-border bg-white/55 p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-secondary">Specialty</p>
                  <p className="mt-2 font-semibold text-foreground">{chef.specialty}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TestimonialsSection() {
  const testimonials = [
    ["Software Engineer", "I used to order fast food almost daily. Now I get proper ghar ka khana without thinking every morning."],
    ["Bank Employee", "The monthly plan is convenient, and the food feels lighter than restaurant meals."],
    ["Startup Team Lead", "We started with 8 people and moved to a team lunch plan within two weeks."]
  ];
  return (
    <section className="py-16 md:py-24">
      <div className="container-gsd">
        <SectionHeader eyebrow="Testimonials" title="Built for the people who need reliable lunch every working day." />
        <div className="grid gap-5 md:grid-cols-3">
          {testimonials.map(([role, text]) => (
            <Card key={role} className="spotlight">
              <p className="text-xl font-bold leading-8 tracking-[-0.02em]">“{text}”</p>
              <p className="mt-6 text-sm font-bold text-secondary">{role}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FAQSection() {
  const faqs = [
    { question: "Is this restaurant food?", answer: "No. Ghar Se Daftar is a homemade meal subscription platform, not a fast-food or restaurant marketplace." },
    { question: "Can I choose my meal daily?", answer: "Yes. The recommended model gives customers two curated options per day." },
    { question: "Can I pause my subscription?", answer: "Yes. Pause/resume should be available from the customer dashboard with a cutoff time." },
    { question: "Do you support corporate teams?", answer: "Yes. Corporate packages include team counts, delivery slots, and monthly billing." },
    { question: "How are chefs verified?", answer: "Each kitchen should pass identity, hygiene, sample meal, packaging, and consistency checks before going live." }
  ];
  return (
    <section id="faq" className="py-16 md:py-24">
      <div className="container-gsd">
        <SectionHeader eyebrow="FAQ" title="Questions customers will ask before they trust a new lunch habit." />
        <FAQAccordion items={faqs} />
      </div>
    </section>
  );
}

export function WhatsAppCTASection() {
  return (
    <section className="py-16 md:py-24">
      <div className="container-gsd overflow-hidden rounded-[36px] bg-primary text-white shadow-2xl shadow-primary/15">
        <div className="grid items-center gap-8 p-8 md:p-12 lg:grid-cols-[1fr_0.9fr]">
          <div>
            <MessageCircle className="mb-6 size-12" />
            <h2 className="text-3xl font-extrabold leading-tight tracking-[-0.04em] md:text-5xl">Want to start from tomorrow’s lunch?</h2>
            <p className="mt-5 max-w-2xl leading-8 text-white/75">Order on WhatsApp and our team will confirm your area, plan, and this week’s menu.</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={whatsappUrl(generateSubscriptionInquiryMessage())} variant="accent">Order on WhatsApp</ButtonLink>
              <ButtonLink href="#menu" variant="secondary">View Weekly Menu</ButtonLink>
            </div>
          </div>
          <div className="relative min-h-72 overflow-hidden rounded-[28px] bg-white/10">
            <FoodImage
              src={foodImages.chapliKebab}
              alt="Chapli kebab platter with roti and chutney"
              sizes="(max-width: 1024px) 100vw, 40vw"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  const linkGroups = [
    { title: "Company", links: [{ label: "About", href: "/#why" }, { label: "Home Chefs", href: "/#chefs" }, { label: "Corporate Plans", href: "/corporate" }, { label: "Contact", href: "/corporate-order" }] },
    { title: "Customers", links: [{ label: "Weekly Menu", href: "/menu" }, { label: "Subscription Plans", href: "/#plans" }, { label: "FAQ", href: "/#faq" }, { label: "WhatsApp Order", href: "/subscribe" }] },
    { title: "Legal", links: [{ label: "Privacy Policy", href: "/" }, { label: "Terms", href: "/" }, { label: "Refund Policy", href: "/" }, { label: "Food Safety Policy", href: "/" }] }
  ];

  const infoCards = [
    {
      title: "Contact",
      lines: [
        { icon: MapPin, text: "Lahore, Pakistan" },
        { icon: MessageCircle, text: "WhatsApp ordering available" },
        { icon: Mail, text: "support@gharsedaftar.pk", href: "mailto:support@gharsedaftar.pk" }
      ]
    },
    {
      title: "Lunch Hours",
      lines: [
        { icon: Clock, text: "Mon - Fri: 12 PM - 2 PM" },
        { icon: CalendarDays, text: "Saturday: team add-on" },
        { icon: RefreshCw, text: "Weekly menu updates" }
      ]
    }
  ];

  return (
    <footer className="bg-primary px-4 py-6 text-white">
      <div className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[34px] border border-white/10 bg-[#153b25]">
        <div aria-hidden="true" className="pattern-jaali pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top_left,#000,transparent_60%)]" />

        <div className="relative grid gap-8 p-7 md:p-10 lg:grid-cols-[1fr_1.15fr] lg:items-center lg:gap-12 lg:p-12">
          <div>
            <div className="text-2xl font-extrabold tracking-[-0.03em]">Ghar Se Daftar</div>
            <p className="mt-4 max-w-md leading-7 text-white/70">Ghar Ka Khana, Ab Daftar Tak. A premium homemade meal subscription platform connecting office professionals with trusted women-led kitchens.</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/subscribe" variant="accent">Start Weekly Plan</ButtonLink>
              <ButtonLink href="/corporate" variant="glass">Corporate Lunch</ButtonLink>
            </div>
          </div>
          {/* items-stretch: both cards take the taller card's height; no extra space below the content. */}
          <div className="grid items-stretch gap-4 sm:grid-cols-2">
            {infoCards.map(({ title, lines }) => (
              <div key={title} className="flex h-full flex-col rounded-[24px] border border-white/10 bg-white/[0.07] p-5">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent">{title}</h3>
                <ul className="mt-4 space-y-3 text-sm text-white/75">
                  {lines.map(({ icon: Icon, text, href }) => (
                    <li key={text} className="flex items-start gap-2.5">
                      <Icon className="mt-0.5 size-4 shrink-0 text-white/45" aria-hidden="true" />
                      {href ? (
                        <a href={href} className="link-underline break-all hover:text-accent">{text}</a>
                      ) : (
                        <span>{text}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <Separator className="relative bg-white/10" />

        <div className="relative grid grid-cols-2 gap-x-6 gap-y-8 p-7 sm:grid-cols-3 md:p-10 lg:grid-cols-[1.15fr_repeat(3,minmax(0,1fr))] lg:p-12">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <p className="max-w-xs text-sm leading-6 text-white/55">Inspired by home kitchens. Built for office routines.</p>
          </div>
          {linkGroups.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h3 className="text-sm font-extrabold text-white">{title}</h3>
              <ul className="mt-4 space-y-3 text-sm text-white/60">
                {links.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href} className="link-underline focus-ring rounded-sm hover:text-accent">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <Separator className="relative bg-white/10" />

        <div className="relative flex flex-col gap-2 px-7 py-5 text-xs font-semibold text-white/45 sm:flex-row sm:items-center sm:justify-between md:px-10 lg:px-12">
          <span>©2026 Ghar Se Daftar. All rights reserved.</span>
          <span>Fresh meals. Verified kitchens. Office delivery.</span>
        </div>
      </div>
    </footer>
  );
}
