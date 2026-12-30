import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { MeetingsPage } from "@/components/chat/meetings-page";
import { requirePlanPage } from "@/lib/billing/plan-denial";
import { calendarAutoJoinEnabled } from "@/lib/meetings/calendar-config";

export default async function Page() {
  const s = await auth();
  if (!s?.user || s.user.type === "guest") {
    redirect("/login");
  }
  await requirePlanPage(s);
  return <MeetingsPage calendarAutoJoinEnabled={calendarAutoJoinEnabled()} />;
}
