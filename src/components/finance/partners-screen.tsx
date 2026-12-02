"use client";

import { useMemo, useState } from "react";
import { cancelPartnerPaymentAction, savePartnerPaymentAction } from "@/server/actions/finance";
import { useI18n } from "@/components/providers/locale-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, DateText, DialogActions, EditorDialog, EmptyState, Field, Money, Panel, StatusBadge, controlClass, useSavedRefresh } from "@/components/records/widgets";
import { roundMoney } from "@/lib/financial/money";
import type { CashAccount, PartnerPayment, PaymentMethod } from "@/types";

export function PartnersScreen({ payments, accounts }: { payments: PartnerPayment[]; accounts: CashAccount[] }) {
  const { t } = useI18n();
  const { error, finish } = useSavedRefresh();
  const [open, setOpen] = useState(false);
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
  const paid = payments.filter((payment) => payment.status === "paid");
  const totals = useMemo(() => {
    const byName = new Map<string, number>();
    for (const payment of paid) byName.set(payment.partnerName, roundMoney((byName.get(payment.partnerName) ?? 0) + payment.amount));
    return [...byName.entries()].sort((a, b) => b[1] - a[1]);
  }, [paid]);
  const total = roundMoney(paid.reduce((sum, payment) => sum + payment.amount, 0));
  const partnerNames = totals.map(([name]) => name);

  async function cancel(payment: PartnerPayment) {
    if (!window.confirm(t("partners.cancelConfirm"))) return;
    await finish(cancelPartnerPaymentAction(payment.id));
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <p className="text-sm leading-6 text-muted-foreground">{t("partners.hint")}</p>
      <div className="flex justify-end">
        <Button type="button" onClick={() => setOpen(true)}>{t("partners.add")}</Button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <section className="rounded-xl bg-[#550000] p-4 text-white ring-1 ring-[#550000] md:p-5">
          <p className="text-sm text-white/75">{t("partners.total")}</p>
          <p className="mt-2 text-lg font-semibold sm:text-xl"><Money amount={total} /></p>
        </section>
        {totals.map(([name, amount]) => (
          <section key={name} className="rounded-xl border-t-2 border-[#550000] bg-[#f6ecec] p-4 ring-1 ring-[#550000]/15 md:p-5 dark:bg-[#241212] dark:text-white dark:ring-[#550000]/40">
            <p className="text-sm text-[#550000] dark:text-[#d4b4b4]">{name}</p>
            <p className="mt-2 text-lg font-semibold sm:text-xl"><Money amount={amount} /></p>
          </section>
        ))}
      </div>
      {payments.length === 0 ? <EmptyState>{t("partners.empty")}</EmptyState> : (
        <Panel>
          <DataTable>
            <thead>
              <tr className="text-start text-muted-foreground">
                <th className="px-2 py-2 text-start font-medium">{t("fields.date")}</th>
                <th className="px-2 py-2 text-start font-medium">{t("partners.partner")}</th>
                <th className="px-2 py-2 text-start font-medium">{t("fields.amount")}</th>
                <th className="px-2 py-2 text-start font-medium">{t("fields.account")}</th>
                <th className="px-2 py-2 text-start font-medium">{t("fields.status")}</th>
                <th className="px-2 py-2 text-start font-medium">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id} className="border-t border-border">
                  <td className="px-2 py-2"><DateText value={payment.date} /></td>
                  <td className="px-2 py-2">
                    <span className="font-medium">{payment.partnerName}</span>
                    {payment.notes ? <span className="block text-xs text-muted-foreground">{payment.notes}</span> : null}
                  </td>
                  <td className="px-2 py-2"><Money amount={payment.amount} /></td>
                  <td className="px-2 py-2">{payment.accountId ? accountNames.get(payment.accountId) ?? "—" : "—"}</td>
                  <td className="px-2 py-2"><StatusBadge value={payment.status} /></td>
                  <td className="px-2 py-2">
                    {payment.status === "paid" ? <Button type="button" size="sm" variant="outline" onClick={() => void cancel(payment)}>{t("partners.cancel")}</Button> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </Panel>
      )}
      {open ? <PartnerPaymentForm accounts={accounts} partnerNames={partnerNames} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function PartnerPaymentForm({ accounts, partnerNames, onClose }: { accounts: CashAccount[]; partnerNames: string[]; onClose: () => void }) {
  const { t } = useI18n();
  const { error, finish } = useSavedRefresh();
  const [pending, setPending] = useState(false);
  const active = accounts.filter((account) => account.status !== "inactive");
  return (
    <EditorDialog open title={t("partners.add")} onClose={onClose}>
      <p className="text-sm text-muted-foreground">{t("partners.hint")}</p>
      <form className="grid gap-4" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setPending(true);
        const result = await savePartnerPaymentAction({
          partnerName: form.get("partnerName"),
          amount: form.get("amount"),
          date: form.get("date"),
          paymentMethod: form.get("paymentMethod"),
          accountId: form.get("accountId") || null,
          notes: form.get("notes") ?? "",
        });
        setPending(false);
        await finish(result, onClose);
      }}>
        <Field label={t("partners.partner")}>
          <Input className="h-10" name="partnerName" list="partner-names" required maxLength={120} />
          <datalist id="partner-names">{partnerNames.map((name) => <option key={name} value={name} />)}</datalist>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("fields.amount")}><Input className="numeric h-10" type="number" name="amount" min="0.01" step="0.01" required /></Field>
          <Field label={t("fields.date")}><Input className="numeric h-10" type="date" name="date" required /></Field>
          <Field label={t("fields.method")}>
            <select className={controlClass} name="paymentMethod" defaultValue="bank_transfer">
              {(["cash", "cheque", "card", "bank_transfer"] as PaymentMethod[]).map((method) => <option key={method} value={method}>{t(`status.${method}`)}</option>)}
            </select>
          </Field>
          <Field label={t("fields.account")}>
            <select className={controlClass} name="accountId" defaultValue={active[0]?.id ?? ""}>
              <option value="">{t("common.none")}</option>
              {active.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
          </Field>
        </div>
        <Field label={t("fields.notes")}><Input className="h-10" name="notes" maxLength={1000} /></Field>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <DialogActions pending={pending} onCancel={onClose} />
      </form>
    </EditorDialog>
  );
}
