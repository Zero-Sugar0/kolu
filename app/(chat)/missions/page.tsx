import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { MissionsPage } from "@/components/chat/missions-page";
import { requirePlanPage } from "@/lib/billing/plan-denial";

export default async function Page() {
  const session = await auth();
  await requirePlanPage(session);
  if (!session?.user || session.user.type === "guest") {
    redirect("/login");
  }
  return <MissionsPage />;
}
