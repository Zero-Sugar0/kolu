import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { SettingsForm } from "@/components/chat/settings-form";
import { getUserById } from "@/lib/db/queries";

export default async function Page() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    redirect("/login");
  }

  const account = await getUserById(session.user.id);
  if (!account) {
    redirect("/login");
  }

  return (
    <SettingsForm
      canChangePassword={Boolean(account.password)}
      email={account.email}
      name={account.name ?? ""}
    />
  );
}
