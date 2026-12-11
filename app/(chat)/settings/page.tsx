import { redirect } from "next/navigation";
import { auth } from "@/app/(auth)/auth";
import { SettingsForm } from "@/components/chat/settings-form";
import { listChannelConnectionsForUser } from "@/lib/channels/connections";
import { getChannelStatus } from "@/lib/channels/status";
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

  const [account, connections, channelStatus] = await Promise.all([
    getUserById(session.user.id),
    listChannelConnectionsForUser(session.user.id),
    getChannelStatus(),
  ]);
  if (!account) {
    redirect("/login");
  }

  return (
    <SettingsForm
      activeTab={
        tab === "audit" ||
        tab === "channels" ||
        tab === "business" ||
        tab === "proactive"
          ? tab
          : "account"
      }
      canChangePassword={Boolean(account.password)}
      channelConnections={connections.map((connection) => ({
        ...connection,
        createdAt: connection.createdAt.toISOString(),
      }))}
      channelStatus={channelStatus}
      email={account.email}
      name={account.name ?? ""}
    />
  );
}
