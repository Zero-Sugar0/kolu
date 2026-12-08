import { redirect } from "next/navigation";

// Billing now lives on the Usage page as a tab. Old links land there.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { checkout } = await searchParams;
  const params = new URLSearchParams({ tab: "billing" });
  if (checkout) {
    params.set("checkout", checkout);
  }
  redirect(`/usage?${params.toString()}`);
}
