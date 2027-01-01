import { cookies } from "next/headers";
import Script from "next/script";
import { Suspense } from "react";
import { Toaster } from "sonner";
import { AppShellFallback } from "@/components/app/app-page-skeleton";
import { AppSidebar } from "@/components/chat/app-sidebar";
import { DataStreamProvider } from "@/components/chat/data-stream-provider";
import { OnboardingDialog } from "@/components/chat/onboarding-dialog";
import { ChatRouteContent } from "@/components/chat/route-content";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { auth } from "../(auth)/auth";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Script
        src="https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.js"
        strategy="lazyOnload"
      />
      <DataStreamProvider>
        <Suspense fallback={<AppShellFallback />}>
          <SidebarShell>{children}</SidebarShell>
        </Suspense>
      </DataStreamProvider>
    </>
  );
}

async function SidebarShell({ children }: { children: React.ReactNode }) {
  const [session, cookieStore] = await Promise.all([auth(), cookies()]);
  const isCollapsed = cookieStore.get("sidebar_state")?.value !== "true";
  const viewer = session?.user
    ? session.user.type === "guest"
      ? { plan: null, type: "guest" as const }
      : {
          plan: await entitledPlanFor(session.user.id),
          type: "regular" as const,
        }
    : { plan: null, type: "guest" as const };
  // Setup saves through the plan-gated onboarding route, so it is shown only to
  // owners with an active plan. Until then the owner subscribes first; setup
  // resumes on the next page load, because it is saved per user.
  // Setup belongs to the team owner. Members of a team skip it.
  const onboarding =
    viewer?.type === "regular" &&
    viewer.plan &&
    session?.user?.id &&
    session.user.role === "owner"
      ? await loadOnboardingState(session.user.id)
      : null;

  return (
    <SidebarProvider defaultOpen={!isCollapsed}>
      <AppSidebar user={session?.user} />
      <SidebarInset>
        <Toaster
          position="top-center"
          theme="system"
          toastOptions={{
            className:
              "!bg-card !text-foreground !border-border/50 !shadow-[var(--shadow-float)]",
          }}
        />
        <Suspense fallback={<AppShellFallback />}>
          <ChatRouteContent viewer={viewer}>{children}</ChatRouteContent>
        </Suspense>
        {onboarding ? <OnboardingDialog initial={onboarding} /> : null}
      </SidebarInset>
    </SidebarProvider>
  );
}
