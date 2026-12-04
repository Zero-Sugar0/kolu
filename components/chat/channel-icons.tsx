import { MessageSquareIcon } from "lucide-react";
import { siTelegram } from "simple-icons";

// Telegram's mark, from Simple Icons, in Telegram's brand colour.
export function TelegramIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-label="Telegram"
      className={className}
      role="img"
      viewBox="0 0 24 24"
    >
      <title>Telegram</title>
      <path d={siTelegram.path} fill={`#${siTelegram.hex}`} />
    </svg>
  );
}

// Slack's logo is not in the Simple Icons package any more, so Slack uses a
// neutral glyph until its official mark is supplied.
export function SlackIcon({ className }: { className?: string }) {
  return <MessageSquareIcon aria-label="Slack" className={className} />;
}
