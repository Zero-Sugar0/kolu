// True when a send failed before the server answered: the request never
// reached it, or the connection dropped. Browsers report these as TypeErrors
// with engine-specific messages, so the message is matched too.
export function isNetworkFailure(error: unknown): boolean {
  if (error instanceof TypeError) {
    return true;
  }
  const message = error instanceof Error ? error.message : "";
  return /failed to fetch|networkerror|network request failed|load failed|err_internet|err_network|network connection was lost/i.test(
    message
  );
}
