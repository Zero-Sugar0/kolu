import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { AppsPage } from "@/components/chat/apps-page";

export default async function Page() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  return <AppsPage />;
}
