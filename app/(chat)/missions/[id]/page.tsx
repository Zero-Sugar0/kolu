import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { MissionDetail } from "@/components/chat/mission-detail";
import { requirePlanPage } from "@/lib/billing/plan-denial";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  await requirePlanPage(session);
  if (!session?.user || session.user.type === "guest") {
    redirect("/login");
  }
  const { id } = await params;
  return <MissionDetail id={id} />;
}
