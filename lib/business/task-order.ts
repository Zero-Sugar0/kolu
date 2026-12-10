// Task priorities from most to least urgent. The task list sorts by this order,
// so an urgent task with no due date still appears above a low-priority one.
// Kept in its own file, without database imports, so tests can check it directly.
export const TASK_PRIORITIES = ["urgent", "high", "medium", "low"] as const;

export type TaskPriorityLevel = (typeof TASK_PRIORITIES)[number];
