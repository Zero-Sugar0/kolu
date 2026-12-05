import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { MissionsPage } from "@/components/chat/missions-page";

export default async function Page() {
  const session = await auth();
  if (!session?.user || session.user.type === "guest") {
    redirect("/login");
  }
  return <MissionsPage />;
}
