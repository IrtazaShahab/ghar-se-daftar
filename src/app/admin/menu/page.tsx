import { CalendarDays, UtensilsCrossed } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/guards";
import { listMenuWeeksForAdmin, type AdminMenuWeek } from "@/lib/menu/queries";
import { saveMenuOption, toggleMenuWeek } from "@/app/actions/admin-menu";
import { ActionButton, ActionForm } from "@/components/admin/action-controls";
import { Field, PageHeader, fieldClass } from "@/components/admin/ui";
import { Panel, PanelTitle } from "@/components/orders/order-details";
import { cn } from "@/lib/utils";

export const metadata = { title: "Menu" };

const dateFormat = new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });

type Option = AdminMenuWeek["days"][number]["options"][number];

function OptionForm({ option }: { option: Option }) {
  return (
    <ActionForm action={saveMenuOption.bind(null, option.id)} submitLabel="Save dish" pendingLabel="Saving…" submitVariant="secondary">
      <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
        <Field label="Dish name">
          <input name="name" required minLength={2} maxLength={80} defaultValue={option.name} className={fieldClass} />
        </Field>
        <Field label="Price (Rs.)">
          <input name="price" type="number" required min={1} max={100000} step={1} inputMode="numeric" defaultValue={option.price} className={fieldClass} />
        </Field>
        <Field label="Comes with" className="sm:col-span-2">
          <input name="items" required minLength={2} maxLength={160} defaultValue={option.items} className={fieldClass} placeholder="2 Roti + Salad" />
        </Field>
        <Field label="Description (optional)" className="sm:col-span-2">
          <textarea
            name="description"
            rows={2}
            maxLength={500}
            defaultValue={option.description ?? ""}
            className={`${fieldClass} h-auto py-2`}
            placeholder="Shown on the website and used by the AI assistant, e.g. mild, contains dairy."
          />
        </Field>
        <label className="flex items-center gap-3 text-sm font-semibold sm:col-span-2">
          <input name="isAvailable" type="checkbox" defaultChecked={option.isAvailable} className="size-4 accent-[#214f32]" />
          Available to order
        </label>
      </div>
    </ActionForm>
  );
}

function WeekSection({ week }: { week: AdminMenuWeek }) {
  const dishCount = week.days.reduce((sum, day) => sum + day.options.length, 0);
  const offCount = week.days.reduce((sum, day) => sum + day.options.filter((option) => !option.isAvailable).length, 0);

  return (
    <section className="space-y-4" aria-labelledby={`week-${week.id}`}>
      <Panel className={cn("flex flex-wrap items-center justify-between gap-4", !week.isActive && "opacity-80")}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={`week-${week.id}`} className="text-lg font-extrabold tracking-tight">{week.title}</h2>
            <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", week.isActive ? "bg-success/15 text-success" : "bg-border/60")}>
              {week.isActive ? "Live" : "Offline"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {dateFormat.format(week.startsOn)} – {dateFormat.format(week.endsOn)} · {week.days.length} days · {dishCount} dishes
            {offCount > 0 ? ` · ${offCount} switched off` : ""}
          </p>
        </div>
        <ActionButton
          action={toggleMenuWeek.bind(null, week.id, !week.isActive)}
          variant={week.isActive ? "danger" : "secondary"}
          pendingLabel={week.isActive ? "Taking offline…" : "Publishing…"}
          confirmMessage={
            week.isActive
              ? `Take "${week.title}" offline? Customers won't see it on the website and checkout will refuse its dishes.`
              : `Make "${week.title}" the live menu? Any other live week goes offline.`
          }
        >
          {week.isActive ? "Take offline" : "Make live"}
        </ActionButton>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        {week.days.map((day) => (
          <Panel key={day.id}>
            <PanelTitle icon={CalendarDays}>
              {day.dayName}
              {day.isAddon ? <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-secondary">Add-on</span> : null}
            </PanelTitle>
            {day.options.length === 0 ? <p className="text-sm text-muted">No dishes on this day.</p> : null}
            <div className="divide-y divide-border/70">
              {day.options.map((option) => (
                <div key={option.id} className={cn("py-4 first:pt-0 last:pb-0", !option.isAvailable && "[&_input:not([type=checkbox])]:text-muted")}>
                  <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted">
                    <span className={cn("size-2 rounded-full", option.isAvailable ? "bg-success" : "bg-border")} aria-hidden="true" />
                    {option.isAvailable ? "Available" : "Switched off"}
                  </p>
                  <OptionForm option={option} />
                </div>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    </section>
  );
}

export default async function AdminMenuPage() {
  await requireAdminPage("/admin/menu");
  const weeks = await listMenuWeeksForAdmin();
  const live = weeks.filter((week) => week.isActive);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menu"
        description="Dishes, prices and availability. The live week is what customers see on the website, what checkout charges, and what the AI assistant answers from. Saved changes apply straight away."
      />

      {weeks.length === 0 ? (
        <Panel className="py-12 text-center">
          <UtensilsCrossed className="mx-auto size-10 text-primary" aria-hidden="true" />
          <p className="mt-3 font-bold">No menu yet</p>
          <p className="mt-1 text-sm text-muted">Run the database seed (npm run seed) to create the standard weekly menu, then edit it here.</p>
        </Panel>
      ) : live.length === 0 ? (
        <p role="status" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
          No week is live. The website shows no menu and checkout can&apos;t take orders until you make a week live.
        </p>
      ) : (
        <p className="rounded-2xl bg-primary/5 px-4 py-3 text-sm text-primary">
          Switch a dish off to stop new orders for it without deleting it; past orders keep their own copy of the name and price.
        </p>
      )}

      {weeks.map((week) => (
        <WeekSection key={week.id} week={week} />
      ))}
    </div>
  );
}
