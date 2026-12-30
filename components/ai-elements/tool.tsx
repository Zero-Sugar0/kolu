"use client";

import type { DynamicToolUIPart, ToolUIPart } from "ai";
import type { ComponentProps, ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { actionKind, type ActionKind } from "@/lib/composio/action-kind";
import { cn } from "@/lib/utils";
import {
  ActivityIcon,
  AppWindowIcon,
  ArrowUpDownIcon,
  BellIcon,
  BellRingIcon,
  BookmarkIcon,
  BookmarkPlusIcon,
  BookmarkXIcon,
  BookOpenIcon,
  BookPlusIcon,
  BotIcon,
  BoxIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CalculatorIcon,
  CameraIcon,
  ChartNoAxesCombinedIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  CircleIcon,
  ClipboardListIcon,
  ClockIcon,
  CloudSunIcon,
  CodeIcon,
  CookieIcon,
  CreditCardIcon,
  DownloadIcon,
  EyeIcon,
  FilePenIcon,
  FilePlusIcon,
  FileSearchIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileType2Icon,
  FileUpIcon,
  FolderIcon,
  FolderInputIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  FolderSearchIcon,
  GitBranchIcon,
  GlobeIcon,
  GraduationCapIcon,
  HandIcon,
  HistoryIcon,
  InfoIcon,
  KeyboardIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  LightbulbIcon,
  LinkIcon,
  ListChecksIcon,
  ListTodoIcon,
  ListPlusIcon,
  LoaderIcon,
  MailIcon,
  MessageCircleQuestionIcon,
  MessageSquareIcon,
  MonitorIcon,
  MonitorSmartphoneIcon,
  MousePointer2Icon,
  MousePointerClickIcon,
  MousePointerIcon,
  NetworkIcon,
  NotebookTabsIcon,
  PauseIcon,
  PencilIcon,
  PhoneCallIcon,
  PhoneIcon,
  PhoneOutgoingIcon,
  PlaneIcon,
  PlayIcon,
  PlugIcon,
  PlugZapIcon,
  PlusSquareIcon,
  PresentationIcon,
  RepeatIcon,
  RocketIcon,
  RouteIcon,
  SaveIcon,
  ScanIcon,
  ScrollTextIcon,
  SearchIcon,
  SendIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  StoreIcon,
  TerminalIcon,
  TimerIcon,
  TimerOffIcon,
  Trash2Icon,
  UploadIcon,
  UsersIcon,
  VideoIcon,
  VideoOffIcon,
  WrenchIcon,
  XCircleIcon,
  XIcon,
  type LucideIcon,
  ScanSearchIcon,
  FileJsonIcon,
  BlocksIcon,
  ArrowDownToLineIcon,
  ListIcon,
  PlusIcon,
} from "lucide-react";
import { isValidElement } from "react";

import { CodeBlock } from "./code-block";

export type ToolProps = ComponentProps<typeof Collapsible>;

export const Tool = ({ className, ...props }: ToolProps) => (
  <Collapsible
    className={cn("group not-prose mb-4 w-full rounded-md border", className)}
    {...props}
  />
);

export type ToolPart = ToolUIPart | DynamicToolUIPart;

export type ToolHeaderProps = {
  title?: string;
  className?: string;
} & (
  | { type: ToolUIPart["type"]; state: ToolUIPart["state"]; toolName?: never }
  | {
      type: DynamicToolUIPart["type"];
      state: DynamicToolUIPart["state"];
      toolName: string;
    }
);

const statusLabels: Record<ToolPart["state"], string> = {
  "approval-requested": "Awaiting Approval",
  "approval-responded": "Responded",
  "input-available": "Running",
  "input-streaming": "Pending",
  "output-available": "Completed",
  "output-denied": "Denied",
  "output-error": "Error",
};

const statusIcons: Record<ToolPart["state"], ReactNode> = {
  "approval-requested": <ClockIcon className="size-4 text-yellow-600" />,
  "approval-responded": <CheckCircleIcon className="size-4 text-blue-600" />,
  "input-available": <ClockIcon className="size-4 animate-pulse" />,
  "input-streaming": <CircleIcon className="size-4" />,
  "output-available": <CheckCircleIcon className="size-4 text-green-600" />,
  "output-denied": <XCircleIcon className="size-4 text-orange-600" />,
  "output-error": <XCircleIcon className="size-4 text-red-600" />,
};

export const getStatusBadge = (status: ToolPart["state"]) => (
  <Badge className="gap-1.5 rounded-full text-xs" variant="secondary">
    {statusIcons[status]}
    {statusLabels[status]}
  </Badge>
);

/*
 * Tool names are matched after normalization (lowercase letters only), so
 * "computerClick", "computer_click" and "chusky_click" all resolve the same way.
 * Order matters: the first matching rule wins, so specific names come before
 * the broader families they belong to (e.g. "forgetMemory" must match the memory
 * rules before the "forge" rule).
 */
const toolIconRules: [RegExp, LucideIcon][] = [
  [/skill/, GraduationCapIcon],
  [/pdf/, FileType2Icon],
  [/spreadsheet|sheet/, FileSpreadsheetIcon],
  [/worddocument/, FileTextIcon],
  [/questionnaire/, MessageCircleQuestionIcon],
  [/calculate/, CalculatorIcon],
  [/dashboard/, LayoutDashboardIcon],
  [/showpage/, PresentationIcon],
  [/autopilot/, PlaneIcon],
  [/followup/, ListChecksIcon],
  [/proactive/, BellRingIcon],
  [/delegate|subagent/, BotIcon],
  [/businessfacts/, BookOpenIcon],
  [/manageconnections/, PlugIcon],
  [/findtools/, ScanSearchIcon],
  [/toolschema/, FileJsonIcon],
  [/multiexecute/, PlugIcon],
  [/weather/, CloudSunIcon],
  [/notifyowner/, BellIcon],
  [/sendfile/, FileUpIcon],
  [/businessreport|report/, ChartNoAxesCombinedIcon],
  [/chart|diagram|visual/, ChartNoAxesCombinedIcon],
  [/datemath/, CalendarDaysIcon],
  [/gettime|timezone/, ClockIcon],
  [/timercancel/, TimerOffIcon],
  [/timerrecurring/, RepeatIcon],
  [/timer/, TimerIcon],
  [/approval/, ShieldCheckIcon],
  [/^conversation/, HistoryIcon],
  [/createtask/, ListPlusIcon],
  [/task/, ListTodoIcon],
  [/plan/, RouteIcon],
  [/savememory/, BookmarkPlusIcon],
  [/forgetmemory/, BookmarkXIcon],
  [/^listmemory$/, BookmarkIcon],
  [/deletememoryfile/, Trash2Icon],
  [/listmemoryfiles/, FolderIcon],
  [/readmemoryfile/, FileTextIcon],
  [/searchmemoryfiles/, FileSearchIcon],
  [/writememoryfile/, FilePenIcon],
  [/knowledgepropose/, BookPlusIcon],
  [/knowledgeread/, BookOpenIcon],
  [/knowledge/, SearchIcon],
  [/leavemeeting/, VideoOffIcon],
  [/sendmeetingchat/, MessageSquareIcon],
  [/meetingjoin/, VideoIcon],
  [/meetingleave/, VideoOffIcon],
  [/meetinglist/, CalendarCheckIcon],
  [/meetingsendchat/, MessageSquareIcon],
  [/forgecall/, PlugZapIcon],
  [/callplace/, PhoneOutgoingIcon],
  [/callget/, PhoneCallIcon],
  [/calloptions/, SlidersHorizontalIcon],
  [/logoutcome/, NotebookTabsIcon],
  [/call|voice/, PhoneIcon],
  [/sandboxdelete/, Trash2Icon],
  [/sandboxeditfile|sandboxreplacetext/, PencilIcon],
  [/sandboxfilelink/, LinkIcon],
  [/sandboxlist/, FolderOpenIcon],
  [/sandboxfindfiles|sandboxsearchfiles/, FolderSearchIcon],
  [/sandboxmakefolder/, FolderPlusIcon],
  [/sandboxclonerepo/, GitBranchIcon],
  [/sandboxmovefile/, FolderInputIcon],
  [/sandboxpreviewlink/, EyeIcon],
  [/sandboxreadfile/, FileTextIcon],
  [/sandboxrun/, TerminalIcon],
  [/sandboxstop/, SquareIcon],
  [/sandboxwritefile/, FilePlusIcon],
  [/sandbox/, BoxIcon],
  [/reachdiscover/, SearchIcon],
  [/reachinspect/, InfoIcon],
  [/reachrunstatus/, LoaderIcon],
  [/reach/, SendIcon],
  [/missioncreate/, RocketIcon],
  [/missionlist/, ClipboardListIcon],
  [/missionpause/, PauseIcon],
  [/missionresume/, PlayIcon],
  [/missionstop/, SquareIcon],
  [/missionupdaterules/, SlidersHorizontalIcon],
  [/mission/, RocketIcon],
  [/forgetask|forgewatch/, ActivityIcon],
  [/forgesearch/, SearchIcon],
  [/forgeteamtools/, UsersIcon],
  [/forge/, PlugZapIcon],
  [/subagent|agent/, BotIcon],
  [/createdocument/, FilePlusIcon],
  [/updatedocument|editdocument/, FilePenIcon],
  [/requestsuggestion|suggestion/, LightbulbIcon],
  [/computersnapshotrestore/, HistoryIcon],
  [/computersnapshot/, SaveIcon],
  [/computerscreenshot/, CameraIcon],
  [/computeraccessibilitytree/, ScanIcon],
  [/computerclick/, MousePointerClickIcon],
  [/computermouse/, MousePointer2Icon],
  [/computertype|computerpresskey|computerhotkey/, KeyboardIcon],
  [/computerscroll/, ArrowUpDownIcon],
  [/computeropenurl/, GlobeIcon],
  [/computerprocesslogs/, ScrollTextIcon],
  [/computerprocess/, TerminalIcon],
  [/computerpause/, PauseIcon],
  [/computerresume/, PlayIcon],
  [/computerstatus/, ActivityIcon],
  [/computer/, MonitorIcon],
  [/merchant/, StoreIcon],
  [/vault/, KeyRoundIcon],
  [/cookie/, CookieIcon],
  [/handoff/, HandIcon],
  [/preset/, SlidersHorizontalIcon],
  [/proxy/, NetworkIcon],
  [/pay|buy|card/, CreditCardIcon],
  [/upload/, UploadIcon],
  [/download/, DownloadIcon],
  [/screenshot/, CameraIcon],
  [/navigate|chuskyback|chuskyforward|chuskyrefresh/, GlobeIcon],
  [/createtab/, PlusSquareIcon],
  [/closetab|dismiss/, XIcon],
  [/listtabs|chuskyactivate/, AppWindowIcon],
  [/click/, MousePointerClickIcon],
  [/type|chuskypress/, KeyboardIcon],
  [/select/, MousePointerIcon],
  [/scroll|mousewheel/, ArrowUpDownIcon],
  [/chuskydrag/, MousePointer2Icon],
  [/viewport/, MonitorSmartphoneIcon],
  [/evaluate|initscript/, CodeIcon],
  [/extract|tablerows/, FileTextIcon],
  [/chuskylinks/, LinkIcon],
  [/chuskyimages/, CameraIcon],
  [/snapshot|pagestate|chuskyax|actionables/, ScanIcon],
  [/storagestate|localstorage/, CookieIcon],
  [/wait/, TimerIcon],
  [/checkpoint/, SaveIcon],
  [/viewerlink|replaylink/, ExternalLinkIcon],
  [/trace/, ScrollTextIcon],
  [/session/, ActivityIcon],
  [/mail|email|message/, MailIcon],
  [/calendar|schedule|event/, CalendarDaysIcon],
  [/search|find|query|fetch/, SearchIcon],
  [/browser|web|url|chusky/, GlobeIcon],
];

const ACTION_ICONS: Record<ActionKind, LucideIcon> = {
  create: PlusIcon,
  delete: Trash2Icon,
  list: ListIcon,
  read: ArrowDownToLineIcon,
  search: SearchIcon,
  send: SendIcon,
  update: PencilIcon,
};

export function iconForTool(name: string): LucideIcon {
  const normalized = name
    .replace(/^COMPOSIO[_-]?/i, "")
    .replace(/[^a-z]/gi, "")
    .toLowerCase();
  const match = toolIconRules.find(([pattern]) => pattern.test(normalized));
  if (match) {
    return match[1];
  }
  // An app's action with no rule of its own: the icon for its verb, then a neutral block.
  const kind = actionKind(name);
  return kind ? ACTION_ICONS[kind] : BlocksIcon;
}

export const ToolHeader = ({
  className,
  title,
  type,
  state,
  toolName,
  ...props
}: ToolHeaderProps) => {
  const derivedName =
    type === "dynamic-tool" ? toolName : type.split("-").slice(1).join("-");
  const ToolIcon = iconForTool(derivedName);

  return (
    <CollapsibleTrigger
      className={cn(
        "flex w-full items-center justify-between gap-4 p-3",
        className
      )}
      {...props}
    >
      <div className="flex items-center gap-2">
        <ToolIcon aria-hidden="true" className="size-4 text-muted-foreground" />
        <span className="font-medium text-sm">{title ?? derivedName}</span>
        {getStatusBadge(state)}
      </div>
      <ChevronDownIcon className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
    </CollapsibleTrigger>
  );
};

export type ToolContentProps = ComponentProps<typeof CollapsibleContent>;

export const ToolContent = ({ className, ...props }: ToolContentProps) => (
  <CollapsibleContent
    className={cn(
      "max-h-[60dvh] overflow-y-auto overscroll-contain data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-2 data-[state=open]:slide-in-from-top-2 space-y-4 p-4 text-popover-foreground outline-none data-[state=closed]:animate-out data-[state=open]:animate-in",
      className
    )}
    {...props}
  />
);

export type ToolInputProps = ComponentProps<"div"> & {
  input: ToolPart["input"];
};

export const ToolInput = ({ className, input, ...props }: ToolInputProps) => (
  <div className={cn("space-y-2 overflow-hidden", className)} {...props}>
    <h4 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
      Parameters
    </h4>
    <div className="rounded-md bg-muted/50">
      <CodeBlock code={JSON.stringify(input, null, 2)} language="json" />
    </div>
  </div>
);

export type ToolOutputProps = ComponentProps<"div"> & {
  output: ToolPart["output"];
  errorText: ToolPart["errorText"];
};

export const ToolOutput = ({
  className,
  output,
  errorText,
  ...props
}: ToolOutputProps) => {
  if (!(output || errorText)) {
    return null;
  }

  let Output = <div>{output as ReactNode}</div>;

  if (typeof output === "object" && !isValidElement(output)) {
    Output = (
      <CodeBlock code={JSON.stringify(output, null, 2)} language="json" />
    );
  } else if (typeof output === "string") {
    Output = <CodeBlock code={output} language="json" />;
  }

  return (
    <div className={cn("space-y-2", className)} {...props}>
      <h4 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {errorText ? "Error" : "Result"}
      </h4>
      <div
        className={cn(
          "overflow-x-auto rounded-md text-xs [&_table]:w-full",
          errorText && "bg-destructive/10 text-destructive"
        )}
      >
        {errorText && <div>{errorText}</div>}
        {Output}
      </div>
    </div>
  );
};
