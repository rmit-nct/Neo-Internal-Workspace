"use client";

import { useLocale, useTranslations } from "next-intl";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { useStaff } from "@/shared/hooks/use-staff";
import { Receipt, WarningCircle, CheckCircle } from "@phosphor-icons/react";
import { Button } from "@/shared/ui/button";
import { FeeAmount, FeeStatus, useMemberFee } from "./member-fee-provider";

export function MemberFeeView() {
  const t = useTranslations("memberFee");
  const locale = useLocale();
  const { state, refresh, openPayment } = useMemberFee();
  const staff = useStaff();
  if (staff.status === "error" && staff.failure === "signin") return <MemberSignIn />;
  const fee = state.status === "ready" ? state.fee : null;
  return <div className="space-y-6 px-4 pb-10 md:px-8">
    <header className="tile-scope rounded-box border bg-tile p-6 md:p-8">
      <div className="mb-3 flex items-center gap-2 text-sm text-on-tile-soft"><Receipt className="size-5" aria-hidden />{t("section")}</div>
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{t("title")}</h1>
      <p className="mt-2 text-on-tile-soft">{t("pageDescription")}</p>
    </header>
    {state.status === "loading" && <section role="status" className="rounded-box border bg-card p-6 text-muted-foreground">{t("loading")}</section>}
    {state.status === "error" && <section role="status" className="flex flex-wrap items-center gap-3 rounded-box border bg-card p-6">
      <WarningCircle className="size-6" aria-hidden /> <p className="flex-1">{t("failed")}</p><Button variant="outline" onClick={refresh}>{t("refresh")}</Button>
    </section>}
    {state.status === "ready" && !fee && <section className="rounded-box border bg-card p-6">{t("noFee")}</section>}
    {state.status === "ready" && fee && <>
      {state.demo && <p role="status" className="rounded-box bg-status-info-bg p-3 text-sm text-status-info-fg">{t("sample")}</p>}
      {state.refreshFailed && <p role="status" className="text-sm text-muted-foreground">{t("failed")}</p>}
      <section className="max-w-3xl space-y-5 rounded-box border bg-card p-5 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-sm text-muted-foreground">{t("semester")}: {fee.semesterId}</p><p className="mt-2 text-3xl font-bold tabular-nums"><FeeAmount amount={fee.amountVnd} /></p></div>
          <FeeStatus fee={fee} />
        </div>
        <div className="border-t border-border pt-4"><p className="mb-1 text-sm text-muted-foreground">{t("reference")}</p><p className="break-all font-mono font-medium">{fee.transferRef}</p></div>
        {fee.paidAt && <div className="flex gap-2 border-t border-border pt-4 text-status-approved-fg"><CheckCircle weight="fill" className="size-5 shrink-0" aria-hidden />
          {t("paidOn")}: {new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-VN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(fee.paidAt))}</div>}
        <div className="flex flex-wrap gap-2">
          {fee.status === "unpaid" && <Button onClick={openPayment}>{t("viewPayment")}</Button>}
          <Button variant="outline" onClick={refresh}>{t("refresh")}</Button>
        </div>
      </section>
    </>}
  </div>;
}
