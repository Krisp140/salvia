import type { AgentRole } from '@salvia/core'
import type { TypedPubSub } from '@salvia/network'
import type { BaseAgent } from './base-agent.js'
import { LLMClient } from './llm-client.js'
import { ResearcherAgent } from './roles/researcher.js'
import { CoderAgent } from './roles/coder.js'
import { AnalystAgent } from './roles/analyst.js'
import { CriticAgent } from './roles/critic.js'
import { ExecutorAgent } from './roles/executor.js'

const AGENT_CONSTRUCTORS: Record<
  Exclude<AgentRole, 'orchestrator'>,
  new (config: { peerId: string; llmClient: LLMClient; pubsub: TypedPubSub }) => BaseAgent
> = {
  researcher: ResearcherAgent,
  coder: CoderAgent,
  analyst: AnalystAgent,
  critic: CriticAgent,
  executor: ExecutorAgent,
}

export function createAgent(
  role: AgentRole,
  peerId: string,
  pubsub: TypedPubSub,
  llmClient: LLMClient,
): BaseAgent {
  if (role === 'orchestrator') {
    throw new Error('Orchestrator is not a standard agent — use the orchestrator package')
  }

  const Constructor = AGENT_CONSTRUCTORS[role]
  return new Constructor({ peerId, llmClient, pubsub })
}
