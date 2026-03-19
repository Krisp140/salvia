export const TOPICS = {
  AGENTS: 'salvia/agents',
  TASKS: 'salvia/tasks',
  taskTopic: (taskId: string) => `salvia/tasks/${taskId}`,
} as const

export const TIMEOUTS = {
  CLAIM_TIMEOUT_MS: 120_000,
  ANNOUNCE_INTERVAL_MS: 30_000,
  MESSAGE_DEDUP_WINDOW_MS: 300_000,
  SUBTASK_MAX_ATTEMPTS: 3,
} as const
