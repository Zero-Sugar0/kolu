// Mission notices are saved into the originating chat. The open chat checks the
// saved message count every 3 minutes. Finished mission cards load once and do
// not add a faster poll.
export const CHAT_COUNT_POLL_MS = 180_000;

export function chatCountPollMs(): number {
  return CHAT_COUNT_POLL_MS;
}
