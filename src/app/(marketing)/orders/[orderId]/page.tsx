import type { Metadata } from "next";
import { MarketingNav } from "@/components/marketing/nav";
import { Footer } from "@/components/marketing/landing-sections";
import { ButtonLink } from "@/components/ui/button";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { AutoRefresh } from "@/components/orders/auto-refresh";
import { DeliveryTracker } from "@/components/orders/delivery-tracker";
import { ResumePaymentButton } from "@/components/orders/resume-payment-button";
import { recheckCustomerOrderPayment } from "@/lib/payments/reconcile";
import { canCompletePaymentOnline } from "@/lib/payments/resume";
import { DeliverySummary, OrderHeader, OrderItemsTable, Panel, PanelTitle, PaymentSummary, TrackingTimeline } from "@/components/orders/order-details";
import { redirectOperationalStaff, requireUserPage } from "@/lib/auth/guards";
import { getCustomerTracking } from "@/lib/delivery/queries";
import { getCustomerOrder } from "@/lib/orders/queries";
import { isTerminalStatus } from "@/lib/orders/status";
import { generateOrderConfirmationMessage } from "@/lib/order";
import { AlertTriangle, ArrowLeft, Bike, CreditCard, MapPin, Route, ShoppingBag } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ orderId: string }> }): Promise<Metadata> {
    const { orderId } = await params;
    return { title: `Track order ${decodeURIComponent(orderId).toUpperCase()}`, robots: { index: false } };
}

/**
 * Customer order tracking. `orderId` is the GSD reference; the lookup is scoped
 * to the signed-in customer, so other customers' orders are never shown.
 * Chef and rider accounts are sent to their own portal.
 */
export default async function OrderTrackingPage({
    params,
    searchParams
}: {
    params: Promise<{ orderId: string }>;
    searchParams: Promise<{ payment?: string }>;
}) {
    const { orderId } = await params;
    const { payment } = await searchParams;
    const orderNumber = decodeURIComponent(orderId);
    const user = await requireUserPage(`/orders/${encodeURIComponent(orderNumber)}`);
    redirectOperationalStaff(user);
    // A card payment still waiting for confirmation is re-checked with Safepay
    // (throttled), so a missed return or webhook can't leave it pending.
    await recheckCustomerOrderPayment(orderNumber, user.id);
    const [order, tracking] = await Promise.all([
        getCustomerOrder(orderNumber, user.id),
        // Same owner-scoped read model the polling endpoint serves; a tracking
        // hiccup must not take the whole order page down.
        getCustomerTracking(orderNumber, user.id).catch((error: unknown) => {
            console.error(`Order page tracking: ${error instanceof Error ? error.message : "unknown error"}`);
            return null;
        })
    ]);
    const showRider =
        order && tracking && order.status !== "PENDING" && order.status !== "CANCELLED" && (order.status !== "DELIVERED" || tracking.delivery !== null);
    const canPay = order ? canCompletePaymentOnline(order) : false;
    const paymentProblem = (payment === "cancelled" || payment === "failed") && order?.paymentStatus !== "PAID";

    return (
        <>
            <MarketingNav />
            <main className="container-gsd py-10 md:py-16">
                <Link href="/dashboard/customer/orders" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:opacity-75">
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    My orders
                </Link>

                {!order ? (
                    <Panel className="mx-auto max-w-md text-center">
                        <ShoppingBag className="mx-auto size-10 text-primary" aria-hidden="true" />
                        <h1 className="mt-4 font-serif text-3xl font-semibold">Order not found</h1>
                        <p className="mt-2 text-muted">We couldn&rsquo;t find order {orderNumber.toUpperCase()} on your account.</p>
                        <ButtonLink href="/dashboard/customer/orders" className="mt-6 w-full">View my orders</ButtonLink>
                    </Panel>
                ) : (
                    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
                        {isTerminalStatus(order.status) ? null : <AutoRefresh intervalMs={30_000} />}

                        <div className="min-w-0 space-y-6">
                            <Panel>
                                <OrderHeader order={order} />
                            </Panel>

                            {payment === "verifying" && order.paymentStatus !== "PAID" ? (
                                <div role="status" className="rounded-[20px] bg-accent/15 p-4 text-sm font-semibold text-secondary">
                                    <p>We&rsquo;re confirming your payment with the provider. This page updates automatically.</p>
                                    {canPay ? (
                                        <>
                                            <p className="mt-2 font-normal">Didn&rsquo;t finish paying? You can complete it here; you won&rsquo;t be charged twice.</p>
                                            <ResumePaymentButton orderNumber={order.orderNumber} className="mt-3" />
                                        </>
                                    ) : null}
                                </div>
                            ) : null}

                            {paymentProblem ? (
                                <div role="alert" className="flex items-start gap-3 rounded-[20px] border border-danger/20 bg-danger/10 p-4 text-sm font-semibold text-danger">
                                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                                    <div>
                                        <p>
                                            {payment === "cancelled" ? "The card payment was cancelled" : "The card payment didn’t go through"}, so this order hasn&rsquo;t been
                                            paid yet and won&rsquo;t be prepared.{" "}
                                            {canPay
                                                ? "Your order is saved: complete the payment below (you won’t be charged twice), or message us on WhatsApp."
                                                : "Your order is saved: message us on WhatsApp to complete payment or switch to cash on delivery."}
                                        </p>
                                        {canPay ? <ResumePaymentButton orderNumber={order.orderNumber} className="mt-3" /> : null}
                                    </div>
                                </div>
                            ) : null}

                            {canPay && !paymentProblem && payment !== "verifying" ? (
                                <div role="status" className="rounded-[20px] bg-accent/15 p-4 text-sm font-semibold text-secondary">
                                    <p>This order is waiting for your card payment. We&rsquo;ll start preparing it as soon as the payment is confirmed.</p>
                                    <ResumePaymentButton orderNumber={order.orderNumber} className="mt-3" />
                                </div>
                            ) : null}

                            {showRider && tracking ? (
                                <Panel>
                                    <PanelTitle icon={Bike}>Your rider</PanelTitle>
                                    <DeliveryTracker orderNumber={order.orderNumber} initial={tracking} />
                                </Panel>
                            ) : null}

                            <Panel>
                                <PanelTitle icon={Route}>Order progress</PanelTitle>
                                <TrackingTimeline status={order.status} history={order.statusHistory} />
                            </Panel>

                            <Panel>
                                <PanelTitle icon={MapPin}>Delivery</PanelTitle>
                                <DeliverySummary order={order} />
                            </Panel>
                        </div>

                        <div className="space-y-6">
                            <Panel>
                                <PanelTitle icon={ShoppingBag}>Items</PanelTitle>
                                <OrderItemsTable order={order} />
                            </Panel>
                            <Panel>
                                <PanelTitle icon={CreditCard}>Payment</PanelTitle>
                                <PaymentSummary order={order} />
                            </Panel>
                            <WhatsAppButton message={generateOrderConfirmationMessage(order.orderNumber)} variant="inline" className="w-full" />
                        </div>
                    </div>
                )}
            </main>
            <Footer />
        </>
    );
}
