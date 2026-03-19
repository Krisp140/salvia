import { nanoid } from 'nanoid'
import { z } from 'zod'
import pino from 'pino'
import type { Task, Subtask, AgentRole } from '@salvia/core'
import { TOPICS, TIMEOUTS } from '@salvia/core'
import type { TypedPubSub } from '@salvia/network'
import { LLMClient, AgentRegistry, type BaseAgent } from '@salvia/agent'
import { TaskGraph } from './task-graph.js'
import { ClaimManager } from './claim-manager.js'
import { ResultAggregator } from './result-aggregator.js'

const logger = pino({ name: 'salvia:orchestrator' })

const decompositionSchema = z.object({
  subtasks: z.array(
    z.object({
      description: z.string(),
      requiredRole: z.enum([
        'researcher',
        'coder',
        'analyst',
        'critic',
        'executor',
      ]),
      dependencies: z.array(z.number()),
    }),
  ),
})

export type TaskEventHandler = (task: Task) => void

export class Orchestrator {
  private readonly pubsub: TypedPubSub
  private readonly llm: LLMClient
  private readonly registry: AgentRegistry
  private readonly claimManager: ClaimManager
  private readonly aggregator: ResultAggregator
  private readonly tasks = new Map<string, Task>()
  private readonly graphs = new Map<string, TaskGraph>()
  private readonly unsubscribers: (() => void)[] = []
  private onTaskUpdate: TaskEventHandler | null = null

  constructor(
    pubsub: TypedPubSub,
    llm: LLMClient,
    registry: AgentRegistry,
  ) {
    this.pubsub = pubsub
    this.llm = llm
    this.registry = registry
    this.claimManager = new ClaimManager()
    this.aggregator = new ResultAggregator(llm)
  }

  setTaskUpdateHandler(handler: TaskEventHandler): void {
    this.onTaskUpdate = handler
  }

  async start(): Promise<void> {
    this.unsubscribers.push(
      this.pubsub.subscribe(TOPICS.TASKS, 'task:submit', async (msg) => {
        await this.handleTaskSubmit(
          msg.payload.taskId,
          msg.payload.prompt,
        )
      }),
    )

    this.claimManager.startTimeoutChecks((subtaskId, agentId) => {
      logger.warn({ subtaskId, agentId }, 'Claim timed out, retrying')
      for (const [taskId, graph] of this.graphs) {
        const subtask = graph.getSubtask(subtaskId)
        if (subtask) {
          this.handleSubtaskRetry(taskId, subtask)
          break
        }
      }
    })

    logger.info('Orchestrator started')
  }

  stop(): void {
    this.unsubscribers.forEach((unsub) => unsub())
    this.unsubscribers.length = 0
    this.claimManager.stopTimeoutChecks()
  }

  async submitTask(prompt: string): Promise<Task> {
    const taskId = nanoid()
    const task: Task = {
      taskId,
      prompt,
      status: 'pending',
      subtasks: [],
      result: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }

    this.tasks.set(taskId, task)
    this.emitUpdate(task)

    await this.pubsub.publish(TOPICS.TASKS, 'task:submit', {
      taskId,
      prompt,
    })

    return task
  }

  getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId)
  }

  getAllTasks(): readonly Task[] {
    return [...this.tasks.values()]
  }

  private async handleTaskSubmit(
    taskId: string,
    prompt: string,
  ): Promise<void> {
    logger.info({ taskId }, 'Decomposing task')

    let task = this.tasks.get(taskId)
    if (!task) {
      task = {
        taskId,
        prompt,
        status: 'pending',
        subtasks: [],
        result: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      this.tasks.set(taskId, task)
    }

    this.updateTask(taskId, { status: 'decomposing' })

    try {
      const decomposition = await this.llm.chatWithStructuredOutput(
        [
          {
            role: 'system',
            content: `You are a task decomposer. Break the user's task into subtasks for specialist agents.

Available roles:
- researcher: Research topics, gather information
- coder: Write code implementations
- analyst: Analyze data, evaluate approaches
- critic: Review and critique code/content
- executor: Execute step-by-step procedures

Return JSON with this structure:
{
  "subtasks": [
    {
      "description": "Clear description of what this subtask should accomplish",
      "requiredRole": "researcher|coder|analyst|critic|executor",
      "dependencies": [0, 1]  // indices of subtasks this depends on (empty array if none)
    }
  ]
}

Rules:
- Use 2-5 subtasks
- Order matters: later subtasks can depend on earlier ones
- Dependencies reference subtask indices (0-based)
- Each subtask should be self-contained enough for one specialist`,
          },
          { role: 'user', content: prompt },
        ],
        decompositionSchema,
      )

      const subtasks: Subtask[] = decomposition.subtasks.map(
        (s, index) => ({
          subtaskId: nanoid(),
          taskId,
          description: s.description,
          requiredRole: s.requiredRole as AgentRole,
          dependencies: s.dependencies.map(
            (depIdx) => decomposition.subtasks[depIdx]
              ? `__pending_${depIdx}__`
              : '',
          ).filter(Boolean),
          status: 'pending' as const,
          claimedBy: null,
          claimedAt: null,
          result: null,
          attempt: 0,
          maxAttempts: TIMEOUTS.SUBTASK_MAX_ATTEMPTS,
        }),
      )

      // Fix dependency references to use actual subtask IDs
      const idMap = new Map(subtasks.map((s, i) => [`__pending_${i}__`, s.subtaskId]))
      const resolvedSubtasks: Subtask[] = subtasks.map((s) => ({
        ...s,
        dependencies: s.dependencies.map((dep) => idMap.get(dep) ?? dep),
        status: 'ready' as const,
      }))

      // Mark subtasks with unmet dependencies as pending
      const finalSubtasks: Subtask[] = resolvedSubtasks.map((s) => ({
        ...s,
        status: s.dependencies.length === 0 ? 'ready' as const : 'pending' as const,
      }))

      const graph = new TaskGraph(finalSubtasks)
      this.graphs.set(taskId, graph)

      this.updateTask(taskId, {
        status: 'in_progress',
        subtasks: finalSubtasks,
      })

      await this.pubsub.publish(TOPICS.TASKS, 'task:decomposed', {
        taskId,
        subtasks: finalSubtasks,
      })

      // Subscribe to task-specific topic
      await this.pubsub.subscribeTopic(TOPICS.taskTopic(taskId))
      this.subscribeToTaskEvents(taskId)

      // Dispatch ready subtasks
      const ready = graph.getReadySubtasks()
      for (const subtask of ready) {
        await this.dispatchSubtask(taskId, subtask)
      }
    } catch (error) {
      logger.error({ taskId, error }, 'Failed to decompose task')
      this.updateTask(taskId, { status: 'failed' })
    }
  }

  private subscribeToTaskEvents(taskId: string): void {
    const topic = TOPICS.taskTopic(taskId)

    this.unsubscribers.push(
      this.pubsub.subscribe(topic, 'subtask:claim', async (msg) => {
        const { subtaskId, agentId } = msg.payload
        const granted = this.claimManager.tryClaim(subtaskId, agentId)

        if (granted) {
          const graph = this.graphs.get(taskId)
          if (graph) {
            this.graphs.set(
              taskId,
              graph.updateSubtask(subtaskId, {
                status: 'executing',
                claimedBy: agentId,
                claimedAt: Date.now(),
              }),
            )
            this.syncTaskSubtasks(taskId)
          }

          await this.pubsub.publish(topic, 'subtask:claim_ack', {
            taskId,
            subtaskId,
            agentId,
          })
        } else {
          await this.pubsub.publish(topic, 'subtask:claim_reject', {
            taskId,
            subtaskId,
            agentId,
            reason: 'Already claimed',
          })
        }
      }),
    )

    this.unsubscribers.push(
      this.pubsub.subscribe(topic, 'subtask:complete', async (msg) => {
        const { subtaskId, result } = msg.payload
        this.claimManager.release(subtaskId)

        const graph = this.graphs.get(taskId)
        if (!graph) return

        const updatedGraph = graph.updateSubtask(subtaskId, {
          status: 'completed',
          result,
        })
        this.graphs.set(taskId, updatedGraph)
        this.syncTaskSubtasks(taskId)

        // Check for newly ready subtasks
        const ready = updatedGraph.getReadySubtasks()
        for (const subtask of ready) {
          if (subtask.status === 'ready' || subtask.status === 'pending') {
            await this.dispatchSubtask(taskId, subtask)
          }
        }

        // Check if all done
        if (updatedGraph.isComplete()) {
          await this.finalizeTask(taskId)
        }
      }),
    )

    this.unsubscribers.push(
      this.pubsub.subscribe(topic, 'subtask:failed', async (msg) => {
        const { subtaskId } = msg.payload
        this.claimManager.release(subtaskId)

        const graph = this.graphs.get(taskId)
        if (!graph) return

        const subtask = graph.getSubtask(subtaskId)
        if (!subtask) return

        if (subtask.attempt < subtask.maxAttempts) {
          this.handleSubtaskRetry(taskId, subtask)
        } else {
          const updatedGraph = graph.updateSubtask(subtaskId, {
            status: 'failed',
          })
          this.graphs.set(taskId, updatedGraph)
          this.syncTaskSubtasks(taskId)

          if (updatedGraph.isComplete()) {
            await this.finalizeTask(taskId)
          }
        }
      }),
    )
  }

  private async dispatchSubtask(
    taskId: string,
    subtask: Subtask,
  ): Promise<void> {
    // Try local agents first
    const localAgents = this.registry.getLocalAgentsByRole(subtask.requiredRole)
    const idleAgent = localAgents.find((a) => a.status === 'idle')

    if (idleAgent) {
      // Local agent available — claim and execute directly
      const granted = this.claimManager.tryClaim(
        subtask.subtaskId,
        idleAgent.identity.agentId,
      )
      if (granted) {
        const graph = this.graphs.get(taskId)
        if (graph) {
          this.graphs.set(
            taskId,
            graph.updateSubtask(subtask.subtaskId, {
              status: 'executing',
              claimedBy: idleAgent.identity.agentId,
              claimedAt: Date.now(),
            }),
          )
          this.syncTaskSubtasks(taskId)
        }

        // Build context from completed dependencies
        const context = this.buildContext(taskId, subtask)
        this.executeLocalAgent(idleAgent, subtask, context)
        return
      }
    }

    // Broadcast to network for remote agents
    const topic = TOPICS.taskTopic(taskId)
    await this.pubsub.publish(topic, 'subtask:available', {
      taskId,
      subtask,
    })
  }

  private buildContext(taskId: string, subtask: Subtask): string {
    const graph = this.graphs.get(taskId)
    if (!graph) return ''

    return subtask.dependencies
      .map((depId) => {
        const dep = graph.getSubtask(depId)
        if (!dep?.result) return ''
        return `[${dep.requiredRole}] ${dep.description}:\n${dep.result.output}`
      })
      .filter(Boolean)
      .join('\n\n---\n\n')
  }

  private executeLocalAgent(
    agent: BaseAgent,
    subtask: Subtask,
    context: string,
  ): void {
    agent.execute(subtask, context).catch((error) => {
      logger.error(
        { subtaskId: subtask.subtaskId, error },
        'Local agent execution failed',
      )
    })
  }

  private handleSubtaskRetry(taskId: string, subtask: Subtask): void {
    const graph = this.graphs.get(taskId)
    if (!graph) return

    const updatedGraph = graph.updateSubtask(subtask.subtaskId, {
      status: 'ready',
      claimedBy: null,
      claimedAt: null,
      attempt: subtask.attempt + 1,
    })
    this.graphs.set(taskId, updatedGraph)
    this.syncTaskSubtasks(taskId)

    this.dispatchSubtask(taskId, {
      ...subtask,
      status: 'ready',
      attempt: subtask.attempt + 1,
    }).catch((error) => {
      logger.error({ taskId, subtaskId: subtask.subtaskId, error }, 'Retry dispatch failed')
    })
  }

  private async finalizeTask(taskId: string): Promise<void> {
    const task = this.tasks.get(taskId)
    const graph = this.graphs.get(taskId)
    if (!task || !graph) return

    const completed = [...graph.getCompletedResults().values()]

    if (completed.length === 0) {
      this.updateTask(taskId, { status: 'failed', result: 'All subtasks failed' })
      return
    }

    try {
      const result = await this.aggregator.aggregate(task, completed)
      this.updateTask(taskId, { status: 'completed', result })

      await this.pubsub.publish(TOPICS.TASKS, 'task:result', {
        taskId,
        result,
        task: this.tasks.get(taskId)!,
      })
    } catch (error) {
      logger.error({ taskId, error }, 'Failed to aggregate results')
      this.updateTask(taskId, {
        status: 'failed',
        result: 'Failed to aggregate results',
      })
    }
  }

  private updateTask(taskId: string, updates: Partial<Task>): void {
    const task = this.tasks.get(taskId)
    if (!task) return

    const updated = { ...task, ...updates, updatedAt: Date.now() }
    this.tasks.set(taskId, updated)
    this.emitUpdate(updated)
  }

  private syncTaskSubtasks(taskId: string): void {
    const graph = this.graphs.get(taskId)
    if (!graph) return
    this.updateTask(taskId, { subtasks: graph.getAllSubtasks() })
  }

  private emitUpdate(task: Task): void {
    this.onTaskUpdate?.(task)
  }
}
