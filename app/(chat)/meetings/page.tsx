import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { MeetingsPage } from "@/components/chat/meetings-page";
export default async function Page() {
  const s = await auth();
  if (!s?.user || s.user.type === "guest") {
    redirect("/login");
  }
  return <MeetingsPage />;
}
