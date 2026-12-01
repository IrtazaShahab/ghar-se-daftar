"use client";

import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Building2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMediaQuery } from "@/hooks/use-media-query";
import { submitCorporateRequest } from "@/app/actions/corporate";
import { corporateRequestSchema, type CorporateRequestInput } from "@/lib/validations/corporate";

/** Team-size choices. `employees` is the lower bound sent to the backend; the range itself goes into the notes. */
const TEAM_SIZES = [
  { value: "5-10", label: "5–10 employees", employees: 5 },
  { value: "10-25", label: "10–25 employees", employees: 10 },
  { value: "25-50", label: "25–50 employees", employees: 25 },
  { value: "50-100", label: "50–100 employees", employees: 50 },
  { value: "100+", label: "100+ employees", employees: 100 }
] as const;

type TeamSize = (typeof TEAM_SIZES)[number]["value"];

const shape = corporateRequestSchema.shape;
const formSchema = z.object({
  companyName: shape.companyName,
  contactPerson: shape.contactPerson,
  phone: shape.phone,
  email: shape.email,
  teamSize: z.enum(TEAM_SIZES.map((size) => size.value) as [TeamSize, ...TeamSize[]], { errorMap: () => ({ message: "Choose your team size" }) }),
  area: shape.area,
  message: z.string().trim().max(900, "Please keep this under 900 characters").optional()
});

type FormValues = z.infer<typeof formSchema>;

const fieldError = "aria-invalid:border-danger aria-invalid:bg-danger/5";

function CorporateRequestForm({ onDone }: { onDone: () => void }) {
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { companyName: "", contactPerson: "", phone: "", email: "", area: "", message: "" }
  });
  const { isSubmitting } = form.formState;

  const onSubmit = async (values: FormValues) => {
    const size = TEAM_SIZES.find((option) => option.value === values.teamSize)!;
    const input: CorporateRequestInput = {
      companyName: values.companyName,
      contactPerson: values.contactPerson,
      phone: values.phone,
      email: values.email,
      employees: size.employees,
      area: values.area,
      notes: [`Team size: ${size.label}`, values.message?.trim()].filter(Boolean).join("\n\n")
    };

    try {
      const result = await submitCorporateRequest(input);
      if (result.success) {
        toast.success("Corporate request received", {
          description: `Reference ${result.reference}. Our team will contact you shortly with a tailored plan.`
        });
        form.reset();
        onDone();
        return;
      }
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (!message) continue;
        const name = field === "employees" ? "teamSize" : field === "notes" ? "message" : field;
        form.setError(name as keyof FormValues, { message });
      }
      toast.error("We couldn't send your request", { description: result.error });
    } catch {
      toast.error("We couldn't reach our servers", { description: "Check your connection and try again, or message us on WhatsApp." });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="grid gap-4">
        <fieldset disabled={isSubmitting} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="companyName"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Company name</FormLabel>
                <FormControl>
                  <Input autoComplete="organization" placeholder="Your company" className={`h-12 ${fieldError}`} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="contactPerson"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Contact person</FormLabel>
                <FormControl>
                  <Input autoComplete="name" placeholder="Your name" className={`h-12 ${fieldError}`} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone</FormLabel>
                <FormControl>
                  <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" className={`h-12 ${fieldError}`} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Work email</FormLabel>
                <FormControl>
                  <Input type="email" autoComplete="email" placeholder="you@company.com" className={`h-12 ${fieldError}`} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="teamSize"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Employees</FormLabel>
                <Select value={field.value ?? ""} onValueChange={field.onChange} disabled={isSubmitting}>
                  <FormControl>
                    <SelectTrigger onBlur={field.onBlur} ref={field.ref} className="h-12 rounded-[18px] bg-white/85 px-4">
                      <SelectValue placeholder="Choose team size" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {TEAM_SIZES.map((size) => (
                      <SelectItem key={size.value} value={size.value}>
                        {size.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="area"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Office area</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. Gulberg, Lahore" className={`h-12 ${fieldError}`} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="message"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Message (optional)</FormLabel>
                <FormControl>
                  <Textarea rows={3} placeholder="Preferred days, dietary needs, budget per meal…" className={`min-h-24 ${fieldError}`} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </fieldset>
        <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className="mt-1 w-full">
          {isSubmitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          {isSubmitting ? "Sending request…" : "Send request"}
        </Button>
        <p className="text-center text-xs text-muted">No payment now. We&rsquo;ll send a tailored quotation first.</p>
      </form>
    </Form>
  );
}

const title = "Request a corporate package";
const description = "Tell us about your team and we’ll prepare a lunch plan with dedicated delivery slots and monthly billing.";

/**
 * "Request Corporate Package": a Dialog on desktop, a bottom Drawer on
 * mobile. Submits to the same server action as /corporate-order, so the
 * request appears in Admin → Corporate.
 */
export function CorporateRequestDialog({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const isDesktop = useMediaQuery("(min-width: 768px)", true);

  const heading = (
    <span className="mb-1 grid size-11 place-items-center rounded-full bg-primary/10 text-primary">
      <Building2 className="size-5" aria-hidden="true" />
    </span>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>{children}</DialogTrigger>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            {heading}
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <CorporateRequestForm onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>{children}</DrawerTrigger>
      <DrawerContent>
        <div className="overflow-y-auto px-4 pb-6">
          <DrawerHeader className="items-center px-0">
            {heading}
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <CorporateRequestForm onDone={() => setOpen(false)} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
