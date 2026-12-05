// Reactions that count as feedback on an agent reply. Pure, so it is testable.
// Telegram, Slack and Photon name the same reactions differently, so each form
// is listed.

const UP = new Set(["👍", "+1", "thumbs_up", "thumbsup", "like"]);
const DOWN = new Set(["👎", "-1", "thumbs_down", "thumbsdown", "dislike"]);

// The reaction the agent adds while it works on a message.
export const ACK_EMOJI = "👀";

export function feedbackForReaction(rawEmoji: string): "up" | "down" | null {
  const key = rawEmoji.trim().toLowerCase();
  if (UP.has(key)) {
    return "up";
  }
  if (DOWN.has(key)) {
    return "down";
  }
  return null;
}
