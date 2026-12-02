import { Suspense } from "react";
import { PartnersScreen } from "@/components/finance/partners-screen";
import { listAccounts, listPartnerPayments } from "@/server/services/finance";

export default function PartnersPage() {
  return (
    <Suspense fallback={null}>
      <PartnersContent />
    </Suspense>
  );
}

async function PartnersContent() {
  const [payments, accounts] = await Promise.all([listPartnerPayments(), listAccounts()]);
  return <PartnersScreen payments={payments} accounts={accounts} />;
}
