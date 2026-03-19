export const AGENT_ROLES = [
  'researcher',
  'coder',
  'analyst',
  'critic',
  'executor',
  'orchestrator',
] as const

export type AgentRole = (typeof AGENT_ROLES)[number]

export interface AgentCapability {
  readonly role: AgentRole
  readonly description: string
  readonly tools: readonly string[]
}

export interface AgentIdentity {
  readonly agentId: string
  readonly peerId: string
  readonly role: AgentRole
  readonly capabilities: AgentCapability
  readonly startedAt: number
}

export type AgentStatus = 'idle' | 'busy' | 'offline'

export interface AgentAnnouncement {
  readonly identity: AgentIdentity
  readonly status: AgentStatus
  readonly timestamp: number
}
