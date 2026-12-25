import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { OperationsConsole } from "@/components/chat/operations-console";
import { requirePlanPage } from "@/lib/billing/plan-denial";

export default async function Page() {
  const session = await auth();
  await requirePlanPage(session);
  if (!session?.user || session.user.type === "guest") {
    redirect("/login");
  }
  return <OperationsConsole role={session.user.role} />;
}
