import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { UsageHeader, UsageSummary } from "@/components/chat/usage-summary";
import { monthlyUsage } from "@/lib/usage/usage";

export default async function Page() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-4 sm:gap-5 sm:py-6">
      <UsageHeader />
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">This month, by action.</p>
        <Link
          className="text-muted-foreground text-xs underline-offset-4 hover:underline"
          href="/billing"
        >
          Plans and billing
        </Link>
      </div>
      <UsageSummary rows={await monthlyUsage(session.user.id)} />
    </div>
  );
}
