import { Suspense } from "react";
import { OwnerShell } from "@/components/admin/owner-shell";

// Every page under /yed/admin gets the owner sidebar. The owner check happens
// inside the shell, behind Suspense, so non-owners get a 404 and nothing else.
export default function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="flex h-dvh bg-sidebar" />}>
      <OwnerShell>{children}</OwnerShell>
    </Suspense>
  );
}
