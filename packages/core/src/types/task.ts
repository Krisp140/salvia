import type { AgentRole } from './agent.js'

export type TaskStatus =
  | 'pending'
  | 'decomposing'
  | 'in_progress'
  | 'completed'
  | 'failed'

export type SubtaskStatus =
  | 'pending'
  | 'ready'
  | 'claimed'
  | 'executing'
  | 'completed'
  | 'failed'

export interface Task {
  readonly taskId: string
  readonly prompt: string
  readonly status: TaskStatus
  readonly subtasks: readonly Subtask[]
  readonly result: string | null
  readonly createdAt: number
  readonly updatedAt: number
}

export interface Subtask {
  readonly subtaskId: string
  readonly taskId: string
  readonly description: string
  readonly requiredRole: AgentRole
  readonly dependencies: readonly string[]
  readonly status: SubtaskStatus
  readonly claimedBy: string | null
  readonly claimedAt: number | null
  readonly result: SubtaskResult | null
  readonly attempt: number
  readonly maxAttempts: number
}

export interface SubtaskResult {
  readonly subtaskId: string
  readonly agentId: string
  readonly output: string
  readonly artifacts: readonly Artifact[]
  readonly completedAt: number
}

export interface Artifact {
  readonly name: string
  readonly type: 'code' | 'text' | 'data'
  readonly content: string
  readonly language?: string
}
