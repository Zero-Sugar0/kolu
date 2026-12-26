// The pre-meeting brief: which meetings need one, and what it says. Pure, so it is tested. The runner
// fetches the owner's events and sends each brief once.

export const BRIEF_LEAD_MINUTES = 30;
export const BRIEF_WINDOW_MINUTES = 10;

export type BriefAttendee = { email: string; name?: string | null };
export type BriefEvent = {
  attendees: BriefAttendee[];
  cancelled: boolean;
  id: string;
  startsAt: Date;
  title: string;
};

const MINUTE = 60_000;

// Meetings that start in the brief window, with someone other than the owner attending, not cancelled, and
// not briefed already. The window is a few minutes wide, so a runner that checks every few minutes catches each
// meeting once.
export function eventsNeedingBrief(
  events: BriefEvent[],
  input: { alreadyBriefed: Set<string>; now: Date; ownerEmail: string }
): BriefEvent[] {
  const from = input.now.getTime() + BRIEF_LEAD_MINUTES * MINUTE;
  const to = from + BRIEF_WINDOW_MINUTES * MINUTE;
  const owner = input.ownerEmail.trim().toLowerCase();
  return events.filter((event) => {
    const start = event.startsAt.getTime();
    if (event.cancelled || start < from || start >= to) {
      return false;
    }
    if (input.alreadyBriefed.has(event.id)) {
      return false;
    }
    return event.attendees.some(
      (attendee) => attendee.email.trim().toLowerCase() !== owner
    );
  });
}

// The brief the owner receives: the meeting, when it starts, and who is attending.
export function formatBrief(event: BriefEvent, ownerEmail: string): string {
  const owner = ownerEmail.trim().toLowerCase();
  const others = event.attendees
    .filter((attendee) => attendee.email.trim().toLowerCase() !== owner)
    .map((attendee) => attendee.name?.trim() || attendee.email);
  const when = event.startsAt.toISOString().slice(11, 16);
  return `In ${BRIEF_LEAD_MINUTES} minutes: "${event.title}" at ${when} UTC with ${others.join(", ")}.`;
}
