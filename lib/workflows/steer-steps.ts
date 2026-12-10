import { takeSteers } from "@/lib/chat/steer";

// Takes the messages sent during a durable reply. It runs as a step, so a retry
// after a crash does not take a message twice.
export async function takeSteersStep({
  chatId,
  userId,
}: {
  chatId: string;
  userId: string;
}) {
  "use step";
  const rows = await takeSteers({ chatId, userId });
  return rows;
}
