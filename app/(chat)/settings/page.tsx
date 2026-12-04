import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { SettingsForm } from "@/components/chat/settings-form";
import { listChannelConnectionsForUser } from "@/lib/channels/connections";
import { getUserById } from "@/lib/db/queries";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    redirect("/login");
  }

  const [account, connections] = await Promise.all([
    getUserById(session.user.id),
    listChannelConnectionsForUser(session.user.id),
  ]);
  if (!account) {
    redirect("/login");
  }

  return (
    <SettingsForm
      activeTab={tab === "channels" ? "channels" : "account"}
      canChangePassword={Boolean(account.password)}
      channelConnections={connections.map((connection) => ({
        ...connection,
        createdAt: connection.createdAt.toISOString(),
      }))}
      email={account.email}
      name={account.name ?? ""}
      slackReady={Boolean(
        process.env.SLACK_BOT_TOKEN && process.env.SLACK_SIGNING_SECRET
      )}
      telegramReady={Boolean(
        process.env.TELEGRAM_BOT_TOKEN &&
          process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN
      )}
    />
  );
}
