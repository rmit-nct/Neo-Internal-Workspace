"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { WarningCircle, CheckCircle, CopySimple } from "@phosphor-icons/react";
import { z } from "zod";
import { ApiError, apiGet } from "@/shared/lib/api";
import { useStaff } from "@/shared/hooks/use-staff";
import { Button } from "@/shared/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogTitle,
  AlertDialogDescription, AlertDialogCancel } from "@/shared/ui/alert-dialog";

const feeSchema = z.object({
  feeId: z.string().uuid(), userId: z.string().uuid(), semesterId: z.string(),
  amountVnd: z.number().int().positive(), transferRef: z.string(),
  status: z.enum(["paid", "unpaid"]), paidAt: z.string().nullable(),
});
const paymentSchema = z.object({
  testMode: z.literal(true), reconciliationEnabled: z.boolean().optional(), bankName: z.string(), accountName: z.string().nullable(),
  accountNumber: z.string(), qrDataUrl: z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/),
});
const responseSchema = z.object({ fee: feeSchema.nullable(), demo: z.boolean(), payment: paymentSchema.nullable().optional() });
export type MemberFee = z.infer<typeof feeSchema>;
type FeeState = { status: "loading" | "error" } | ({ status: "ready"; subject: string; refreshFailed?: boolean } & z.infer<typeof responseSchema>);
type FeeContextValue = { state: FeeState; refresh: () => void; openPayment: () => void };
const FeeContext = createContext<FeeContextValue | null>(null);

export function useMemberFee() {
  const value = useContext(FeeContext);
  if (!value) throw Error("A fee view requires the workspace shell.");
  return value;
}

export function FeeAmount({ amount, symbol = false }: { amount: number; symbol?: boolean }) {
  const locale = useLocale();
  return <>{new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-VN").format(amount)} {symbol ? "₫" : "VND"}</>;
}

export function FeeStatus({ fee }: { fee: MemberFee }) {
  const t = useTranslations("memberFee");
  const paid = fee.status === "paid";
  return <span className={paid ? "inline-flex items-center gap-1.5 font-semibold text-status-approved-fg" : "inline-flex items-center gap-1.5 rounded-control bg-status-pending-bg px-2 py-1 text-sm font-semibold text-status-pending-fg"}>
    {paid ? <CheckCircle weight="fill" className="size-5" aria-hidden /> : <WarningCircle weight="fill" className="size-5" aria-hidden />}
    {t(paid ? "paid" : "unpaid")}
  </span>;
}

function CopyReference({ reference }: { reference: string }) {
  const t = useTranslations("memberFee");
  const [message, setMessage] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(reference); setMessage(t("copied")); }
    catch { setMessage(t("copyFailed")); }
  }
  return <div className="space-y-1">
    <div className="flex min-w-0 items-center gap-2 rounded-control border border-input bg-background px-3 py-1.5">
      <span className="min-w-0 flex-1 break-all font-mono text-sm font-semibold">{reference}</span>
      <Button type="button" variant="ghost" size="icon-sm" onClick={copy} aria-label={t("copy")} title={t("copy")}><CopySimple /></Button>
    </div>
    {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}
  </div>;
}

export function MemberFeeProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("memberFee");
  const staff = useStaff();
  const [stored, setStored] = useState<FeeState>({ status: "loading" });
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(false);
  const [shownId, setShownId] = useState<string | null>(null);
  const subject = staff.status === "ready" ? staff.staff.id : null;
  const state: FeeState = staff.status === "error" ? { status: "error" }
    : !subject || (stored.status === "ready" && stored.subject !== subject) ? { status: "loading" } : stored;

  useEffect(() => {
    if (!subject) return;
    const controller = new AbortController();
    apiGet("/staff/member-fee", responseSchema, controller.signal).then(
      (result) => { if (!controller.signal.aborted) setStored({ status: "ready", subject, ...result }); },
      (error: unknown) => { if (!controller.signal.aborted) setStored((previous) =>
        !(error instanceof ApiError && (error.status === 401 || error.status === 403)) && previous.status === "ready" && previous.subject === subject
        ? { ...previous, refreshFailed: true } : { status: "error" }); },
    );
    return () => controller.abort();
  }, [subject, reload]);

  const fee = state.status === "ready" ? state.fee : null;
  const unpaid = fee?.status === "unpaid";
  const demo = state.status === "ready" && state.demo;
  const payment = state.status === "ready" ? state.payment : null;

  useEffect(() => {
    if (!unpaid || !payment?.reconciliationEnabled) return;
    const timer = window.setInterval(() => setReload(value => value + 1), 30_000);
    return () => window.clearInterval(timer);
  }, [unpaid, payment?.reconciliationEnabled]);

  useEffect(() => {
    if (!fee || fee.status !== "unpaid") { setOpen(false); return; }
    if (shownId === fee.feeId) return;
    setShownId(fee.feeId);
    const key = `niw-fee-reminder:${fee.feeId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "shown");
    } catch { /* In-memory shownId still prevents repeated modal opens. */ }
    setOpen(true);
  }, [fee, shownId]);

  function refresh() { setReload((value) => value + 1); }
  function openPayment() { if (unpaid) setOpen(true); }

  return <FeeContext.Provider value={{ state, refresh, openPayment }}>
    {unpaid && fee && (
      <div className="px-4 pb-4 md:px-8">
        <aside role="status" className="flex flex-wrap items-center gap-3 rounded-box border border-border bg-card p-4 shadow-sm">
          <WarningCircle weight="fill" className="size-6 shrink-0 text-status-pending-fg rounded-full bg-status-pending-bg" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t("reminder")}</p>
            <p className="text-sm text-muted-foreground">{t("semester")}: {fee.semesterId} · <FeeAmount amount={fee.amountVnd} />{demo && ` · ${t("sample")}`}</p>
          </div>
          <Button type="button" onClick={openPayment}>{t("viewPayment")}</Button>
        </aside>
      </div>
    )}
    {children}
    {unpaid && fee && <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto gap-5 p-5 data-[size=default]:sm:max-w-[680px] sm:p-7">
        <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(200px,39%)] sm:gap-7">
          <div className="min-w-0 space-y-4">
            <header className="space-y-1.5">
              <AlertDialogTitle className="text-xl font-bold tracking-tight">{t("paymentTitle")}</AlertDialogTitle>
              <AlertDialogDescription className="sr-only">{t("paymentDescription")}</AlertDialogDescription>
              <p className="text-3xl font-bold tabular-nums text-status-approved-fg"><FeeAmount amount={fee.amountVnd} symbol /></p>
              <p className="text-xs text-muted-foreground">{t("semester")}: {fee.semesterId}</p>
            </header>
            <dl className="space-y-2 text-sm">
              <div className="flex flex-wrap gap-x-1"><dt className="text-muted-foreground">{t("bankName")}:</dt><dd>{payment?.bankName ?? t("notConfigured")}</dd></div>
              <div className="flex flex-wrap gap-x-1"><dt className="text-muted-foreground">{t("accountName")}:</dt><dd>{payment?.accountName ?? t("notConfigured")}</dd></div>
              <div className="flex flex-wrap items-center gap-2"><dt className="text-muted-foreground">{t("accountNumber")}:</dt><dd className="min-w-[120px] flex-1 break-all rounded-control border border-input bg-background px-3 py-2 font-mono">{payment?.accountNumber ?? "-"}</dd></div>
            </dl>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">{t("reference")}</p>
              <CopyReference reference={fee.transferRef} />
            </div>
            <p className="text-sm text-muted-foreground">{t(payment?.reconciliationEnabled ? "testReconciliationNotice" : payment ? "testPaymentNotice" : "pendingConfiguration")}</p>
            {state.status === "ready" && state.refreshFailed && <p role="status" className="text-sm text-muted-foreground">{t("failed")}</p>}
          </div>
          {payment ? <div className="mx-auto w-full max-w-[240px] space-y-2 rounded-box border border-input bg-white p-3 text-center text-black">
            {/* The PNG is generated locally by our authenticated API. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={payment.qrDataUrl} width={320} height={320} alt={t("testQrAlt")} className="aspect-square h-auto w-full" />
            <p className="text-xs font-semibold">VietQR · Test Mode</p>
          </div> : <div className="mx-auto flex aspect-square w-full max-w-[240px] flex-col items-center justify-center gap-2 rounded-box border border-input bg-plate p-5 text-center text-tile">
            <p className="text-lg font-bold">VietQR · Demo</p>
            <p className="text-sm">{t("qrPlaceholder")}</p>
            {demo && <p className="text-xs">{t("sample")}</p>}
          </div>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AlertDialogCancel variant="default">{t("closeContinue")}</AlertDialogCancel>
          <Button type="button" variant="ghost" onClick={refresh}>{t("refresh")}</Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>}
  </FeeContext.Provider>;
}
