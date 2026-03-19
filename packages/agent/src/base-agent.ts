import { nanoid } from 'nanoid'
import pino from 'pino'
import type {
  AgentRole,
  AgentIdentity,
  AgentCapability,
  AgentStatus,
  Subtask,
  SubtaskResult,
  Artifact,
} from '@salvia/core'
import { TOPICS, TIMEOUTS } from '@salvia/core'
import type { TypedPubSub } from '@salvia/network'
import { LLMClient, type ChatMessage } from './llm-client.js'

const logger = pino({ name: 'salvia:agent' })

export interface AgentConfig {
  readonly role: AgentRole
  readonly peerId: string
  readonly systemPrompt: string
  readonly tools?: readonly string[]
  readonly llmClient: LLMClient
  readonly pubsub: TypedPubSub
}

export abstract class BaseAgent {
  readonly identity: AgentIdentity
  readonly capabilities: AgentCapability
  protected readonly llm: LLMClient
  protected readonly pubsub: TypedPubSub
  protected readonly systemPrompt: string
  private _status: AgentStatus = 'idle'
  private announceInterval: ReturnType<typeof setInterval> | null = null

  constructor(config: AgentConfig) {
    this.capabilities = {
      role: config.role,
      description: this.getDescription(),
      tools: config.tools ? [...config.tools] : [],
    }

    this.identity = {
      agentId: nanoid(),
      peerId: config.peerId,
      role: config.role,
      capabilities: this.capabilities,
      startedAt: Date.now(),
    }

    this.llm = config.llmClient
    this.pubsub = config.pubsub
    this.systemPrompt = config.systemPrompt
  }

  get status(): AgentStatus {
    return this._status
  }

  protected set status(value: AgentStatus) {
    this._status = value
  }

  abstract getDescription(): string

  canHandle(subtask: Subtask): boolean {
    return subtask.requiredRole === this.identity.role
  }

  async startAnnouncing(): Promise<void> {
    await this.announce()
    this.announceInterval = setInterval(
      () => this.announce(),
      TIMEOUTS.ANNOUNCE_INTERVAL_MS,
    )
  }

  stopAnnouncing(): void {
    if (this.announceInterval) {
      clearInterval(this.announceInterval)
      this.announceInterval = null
    }
  }

  private async announce(): Promise<void> {
    await this.pubsub.publish(TOPICS.AGENTS, 'agent:announce', {
      identity: this.identity,
      status: this._status,
      timestamp: Date.now(),
    })
  }

  async execute(subtask: Subtask, context: string = ''): Promise<SubtaskResult> {
    this.status = 'busy'
    logger.info(
      { agentId: this.identity.agentId, subtaskId: subtask.subtaskId },
      'Executing subtask',
    )

    try {
      const messages = this.buildMessages(subtask, context)
      const response = await this.llm.chat(messages)
      const artifacts = this.extractArtifacts(response.content)

      const result: SubtaskResult = {
        subtaskId: subtask.subtaskId,
        agentId: this.identity.agentId,
        output: response.content,
        artifacts,
        completedAt: Date.now(),
      }

      await this.pubsub.publish(
        TOPICS.taskTopic(subtask.taskId),
        'subtask:complete',
        {
          taskId: subtask.taskId,
          subtaskId: subtask.subtaskId,
          result,
        },
      )

      return result
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error)
      await this.pubsub.publish(
        TOPICS.taskTopic(subtask.taskId),
        'subtask:failed',
        {
          taskId: subtask.taskId,
          subtaskId: subtask.subtaskId,
          agentId: this.identity.agentId,
          error: errorMsg,
        },
      )
      throw error
    } finally {
      this.status = 'idle'
    }
  }

  protected buildMessages(
    subtask: Subtask,
    context: string,
  ): readonly ChatMessage[] {
    const messages: ChatMessage[] = [
      { role: 'system', content: this.systemPrompt },
    ]

    if (context) {
      messages.push({
        role: 'user',
        content: `Previous context from other agents:\n${context}`,
      })
    }

    messages.push({
      role: 'user',
      content: `Task: ${subtask.description}`,
    })

    return messages
  }

  protected extractArtifacts(content: string): readonly Artifact[] {
    const artifacts: Artifact[] = []
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g
    let match

    while ((match = codeBlockRegex.exec(content)) !== null) {
      artifacts.push({
        name: `code_${artifacts.length + 1}`,
        type: 'code',
        content: match[2].trim(),
        language: match[1] || 'text',
      })
    }

    return artifacts
  }
}
