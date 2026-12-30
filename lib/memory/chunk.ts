const CHUNK_CHARS = 800;
const CHUNK_OVERLAP = 80;

// Split a memory file into overlapping windows so a long note can still match.
export function chunkMemoryText(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }
  if (trimmed.length <= CHUNK_CHARS) {
    return [trimmed];
  }
  const chunks: string[] = [];
  let start = 0;
  while (start < trimmed.length) {
    const end = Math.min(trimmed.length, start + CHUNK_CHARS);
    chunks.push(trimmed.slice(start, end));
    if (end >= trimmed.length) {
      break;
    }
    start = Math.max(end - CHUNK_OVERLAP, start + 1);
  }
  return chunks;
}
