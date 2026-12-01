"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resumeOrderPaymentAction } from "@/app/actions/payment";

/**
 * "Complete payment" for an unpaid card order. The server checks the current
 * attempt with Safepay first and reopens that same attempt when it is still
 * open, so the customer is never charged twice for one order.
 */
export function ResumePaymentButton({ orderNumber, className }: { orderNumber: string; className?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [navigating, setNavigating] = useState(false);

  const run = () => {
    if (isPending || navigating) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await resumeOrderPaymentAction(orderNumber);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setNavigating(true);
        if (/^https?:\/\//.test(result.redirectTo)) window.location.assign(result.redirectTo);
        else {
          router.replace(result.redirectTo);
          router.refresh();
          setNavigating(false);
        }
      } catch {
        setError("We couldn't reach our servers. Check your connection and try again.");
      }
    });
  };

  const busy = isPending || navigating;
  return (
    <div className={className}>
      <Button type="button" onClick={run} disabled={busy} aria-busy={busy} className="h-11 gap-2 px-5">
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CreditCard className="size-4" aria-hidden="true" />}
        {busy ? "Opening secure payment…" : "Complete payment"}
      </Button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
