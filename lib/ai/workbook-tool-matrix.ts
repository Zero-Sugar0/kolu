// One Workbook tool list per agent surface. Tests lock this matrix so a
// surface cannot silently drop memory, knowledge, or calendar access.

export const WORKBOOK_TOOL_MATRIX = {
  autopilot: [
    "calendarList",
    "knowledgeSearch",
    "listMemory",
    "listMemoryFiles",
    "readMemoryFile",
    "saveMemory",
  ],
  channel: [
    "calendarList",
    "knowledgeSearch",
    "listMemory",
    "listMemoryFiles",
    "readMemoryFile",
    "saveMemory",
  ],
  chat: [
    "calendarList",
    "forgetMemory",
    "knowledgeSearch",
    "listMemory",
    "listMemoryFiles",
    "readMemoryFile",
    "saveMemory",
  ],
  "daily-check": [
    "calendarList",
    "knowledgeSearch",
    "listMemory",
    "listMemoryFiles",
    "readMemoryFile",
    "saveMemory",
  ],
  event: [
    "calendarList",
    "knowledgeSearch",
    "listMemory",
    "listMemoryFiles",
    "readMemoryFile",
    "saveMemory",
  ],
  meeting: ["knowledgeSearch", "listMemoryFiles", "readMemoryFile"],
  mission: [
    "calendarList",
    "knowledgeSearch",
    "listMemory",
    "listMemoryFiles",
    "readMemoryFile",
    "saveMemory",
  ],
  recipe: [
    "calendarList",
    "knowledgeSearch",
    "listMemory",
    "listMemoryFiles",
    "readMemoryFile",
    "saveMemory",
  ],
  timer: [
    "knowledgeSearch",
    "listMemory",
    "listMemoryFiles",
    "readMemoryFile",
    "saveMemory",
  ],
  voice: ["knowledgeSearch", "listMemory", "listMemoryFiles", "readMemoryFile"],
} as const;

export type WorkbookSurface = keyof typeof WORKBOOK_TOOL_MATRIX;
