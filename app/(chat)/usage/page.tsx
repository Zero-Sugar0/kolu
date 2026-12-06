import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { UsageSummary } from "@/components/chat/usage-summary";
import { monthlyUsage } from "@/lib/usage/usage";

export default async function Page() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  const rows = await monthlyUsage(session.user.id);
  return <UsageSummary rows={rows} />;
}
