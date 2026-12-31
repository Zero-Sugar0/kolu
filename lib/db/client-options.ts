// postgres-js keeps idle sockets open unless idle_timeout is set. Neon
// scale-to-zero waits until those connections are gone, so a long-lived
// worker or warm serverless instance would otherwise hold the compute up.
// Tests still close after one second so the Node runner can exit.
export function postgresClientOptions(): {
  idle_timeout: number;
  max_lifetime?: number;
} {
  if (process.env.NODE_TEST_CONTEXT) {
    return { idle_timeout: 1 };
  }
  return {
    idle_timeout: 20,
    max_lifetime: 60 * 30,
  };
}
