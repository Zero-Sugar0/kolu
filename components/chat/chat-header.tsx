"use client";

import { MessageSquarePlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { memo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SidebarToggle } from "./sidebar-toggle";
import { VisibilitySelector, type VisibilityType } from "./visibility-selector";

function PureChatHeader({
  chatId,
  selectedVisibilityType,
  isReadonly,
}: {
  chatId: string;
  selectedVisibilityType: VisibilityType;
  isReadonly: boolean;
}) {
  const { isMobile, setOpenMobile } = useSidebar();
  const router = useRouter();

  const handleNewChat = useCallback(() => {
    setOpenMobile(false);
    router.push("/chat");
  }, [router, setOpenMobile]);

  return (
    <header className="sticky top-0 flex h-14 items-center gap-2 bg-sidebar px-3">
      <SidebarToggle className="shrink-0" />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            aria-label="New chat"
            className="ml-auto shrink-0"
            data-testid="new-chat-button"
            onClick={handleNewChat}
            size="icon-sm"
            variant="outline"
          >
            <MessageSquarePlusIcon size={16} />
          </Button>
        </TooltipTrigger>
        <TooltipContent align="start" className="hidden md:block">
          New chat
        </TooltipContent>
      </Tooltip>

      {!isReadonly && !isMobile && (
        <VisibilitySelector
          chatId={chatId}
          selectedVisibilityType={selectedVisibilityType}
        />
      )}
    </header>
  );
}

export const ChatHeader = memo(
  PureChatHeader,
  (prevProps, nextProps) =>
    prevProps.chatId === nextProps.chatId &&
    prevProps.selectedVisibilityType === nextProps.selectedVisibilityType &&
    prevProps.isReadonly === nextProps.isReadonly
);
