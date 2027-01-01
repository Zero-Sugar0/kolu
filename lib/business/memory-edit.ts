import { PublicError } from "@/lib/public-error";

// Targeted memory-file edits. Pure, so the tool and tests share the same rules.

export function applyMemoryFileEdit(input: {
  content: string;
  newString: string;
  oldString: string;
  replaceAll?: boolean;
}): string {
  const { content, newString, oldString } = input;
  if (!oldString) {
    throw new PublicError("old_string cannot be empty.");
  }
  const first = content.indexOf(oldString);
  if (first < 0) {
    throw new PublicError("old_string was not found in that memory file.");
  }
  if (input.replaceAll) {
    return content.split(oldString).join(newString);
  }
  const second = content.indexOf(oldString, first + oldString.length);
  if (second >= 0) {
    throw new PublicError(
      "old_string matches more than once. Pass replace_all to change every match, or use a longer unique passage."
    );
  }
  return `${content.slice(0, first)}${newString}${content.slice(first + oldString.length)}`;
}
