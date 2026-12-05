import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { CallsPage } from "@/components/voice/calls-page";

export default async function Page() {
  const session = await auth();
  if (!session?.user || session.user.type === "guest") {
    redirect("/login");
  }
  return <CallsPage />;
}
