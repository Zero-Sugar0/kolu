// Production and Vercel builds must apply migrations. A missing database URL
// there would otherwise skip the migrator and ship a stale schema.
export function migrationsAreRequired(
  env: { NODE_ENV?: string; VERCEL?: string } = process.env
): boolean {
  return env.VERCEL === "1" || env.NODE_ENV === "production";
}

export function missingDatabaseUrlMessage(): string {
  return "POSTGRES_URL is not defined. Migrations cannot run.";
}
