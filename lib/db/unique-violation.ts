// Postgres unique_violation. postgres.js puts the SQLSTATE on `code`.
const UNIQUE_VIOLATION = "23505";

export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!current || typeof current !== "object") {
      return false;
    }
    if ("code" in current && current.code === UNIQUE_VIOLATION) {
      return true;
    }
    current = "cause" in current ? current.cause : undefined;
  }
  return false;
}
