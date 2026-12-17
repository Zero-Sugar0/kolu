import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { AppsPage } from "@/components/chat/apps-page";
import { requirePlanPage } from "@/lib/billing/plan-denial";

export default async function Page() {
  const session = await auth();
  await requirePlanPage(session);
  if (!session?.user) {
    redirect("/login");
  }

  return <AppsPage />;
}
