import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import {
  BillingHistory,
  UsageHeader,
  UsageSummary,
  type UsageTab,
  UsageTabs,
} from "@/components/chat/usage-summary";
import { monthlyUsage, usageByMonth } from "@/lib/usage/usage";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; tab?: string }>;
}) {
  const { page, tab } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  const active: UsageTab = tab === "billing" ? "billing" : "usage";
  const pageNumber = Math.max(1, Number.parseInt(page ?? "1", 10) || 1);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-4 sm:gap-5 sm:py-6">
      <UsageHeader tab={active} />
      <UsageTabs active={active} />
      {active === "usage" ? (
        <UsageSummary rows={await monthlyUsage(session.user.id)} />
      ) : (
        <BillingHistory
          bills={await usageByMonth(session.user.id)}
          page={pageNumber}
        />
      )}
    </div>
  );
}
