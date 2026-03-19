import { z } from 'zod'
import { AGENT_ROLES } from '../types/agent.js'

export const agentRoleSchema = z.enum(AGENT_ROLES)

export const agentCapabilitySchema = z.object({
  role: agentRoleSchema,
  description: z.string(),
  tools: z.array(z.string()),
})

export const agentIdentitySchema = z.object({
  agentId: z.string(),
  peerId: z.string(),
  role: agentRoleSchema,
  capabilities: agentCapabilitySchema,
  startedAt: z.number(),
})

export const agentStatusSchema = z.enum(['idle', 'busy', 'offline'])

export const agentAnnouncementSchema = z.object({
  identity: agentIdentitySchema,
  status: agentStatusSchema,
  timestamp: z.number(),
})

export const artifactSchema = z.object({
  name: z.string(),
  type: z.enum(['code', 'text', 'data']),
  content: z.string(),
  language: z.string().optional(),
})

export const subtaskResultSchema = z.object({
  subtaskId: z.string(),
  agentId: z.string(),
  output: z.string(),
  artifacts: z.array(artifactSchema),
  completedAt: z.number(),
})

export const subtaskStatusSchema = z.enum([
  'pending',
  'ready',
  'claimed',
  'executing',
  'completed',
  'failed',
])

export const subtaskSchema = z.object({
  subtaskId: z.string(),
  taskId: z.string(),
  description: z.string(),
  requiredRole: agentRoleSchema,
  dependencies: z.array(z.string()),
  status: subtaskStatusSchema,
  claimedBy: z.string().nullable(),
  claimedAt: z.number().nullable(),
  result: subtaskResultSchema.nullable(),
  attempt: z.number(),
  maxAttempts: z.number(),
})

export const taskStatusSchema = z.enum([
  'pending',
  'decomposing',
  'in_progress',
  'completed',
  'failed',
])

export const taskSchema = z.object({
  taskId: z.string(),
  prompt: z.string(),
  status: taskStatusSchema,
  subtasks: z.array(subtaskSchema),
  result: z.string().nullable(),
  createdAt: z.number(),
  updatedAt: z.number(),
})

export const messageTypeSchema = z.enum([
  'agent:announce',
  'agent:withdraw',
  'task:submit',
  'task:decomposed',
  'task:result',
  'subtask:available',
  'subtask:claim',
  'subtask:claim_ack',
  'subtask:claim_reject',
  'subtask:progress',
  'subtask:complete',
  'subtask:failed',
])

export const messageEnvelopeSchema = z.object({
  messageId: z.string(),
  type: messageTypeSchema,
  senderId: z.string(),
  timestamp: z.number(),
  payload: z.unknown(),
})

const payloadSchemas = {
  'agent:announce': agentAnnouncementSchema,
  'agent:withdraw': z.object({ agentId: z.string() }),
  'task:submit': z.object({ taskId: z.string(), prompt: z.string() }),
  'task:decomposed': z.object({
    taskId: z.string(),
    subtasks: z.array(subtaskSchema),
  }),
  'task:result': z.object({
    taskId: z.string(),
    result: z.string(),
    task: taskSchema,
  }),
  'subtask:available': z.object({
    taskId: z.string(),
    subtask: subtaskSchema,
  }),
  'subtask:claim': z.object({
    taskId: z.string(),
    subtaskId: z.string(),
    agentId: z.string(),
  }),
  'subtask:claim_ack': z.object({
    taskId: z.string(),
    subtaskId: z.string(),
    agentId: z.string(),
  }),
  'subtask:claim_reject': z.object({
    taskId: z.string(),
    subtaskId: z.string(),
    agentId: z.string(),
    reason: z.string(),
  }),
  'subtask:progress': z.object({
    taskId: z.string(),
    subtaskId: z.string(),
    agentId: z.string(),
    chunk: z.string(),
  }),
  'subtask:complete': z.object({
    taskId: z.string(),
    subtaskId: z.string(),
    result: subtaskResultSchema,
  }),
  'subtask:failed': z.object({
    taskId: z.string(),
    subtaskId: z.string(),
    agentId: z.string(),
    error: z.string(),
  }),
} as const

export type PayloadSchemas = typeof payloadSchemas

export function validatePayload<T extends keyof PayloadSchemas>(
  type: T,
  data: unknown,
): z.infer<PayloadSchemas[T]> {
  const schema = payloadSchemas[type]
  return schema.parse(data) as z.infer<PayloadSchemas[T]>
}
