import type { AgentAnnouncement } from './agent.js'
import type { Subtask, SubtaskResult, Task } from './task.js'

export interface MessageEnvelope<T> {
  readonly messageId: string
  readonly type: MessageType
  readonly senderId: string
  readonly timestamp: number
  readonly payload: T
}

export type MessageType =
  | 'agent:announce'
  | 'agent:withdraw'
  | 'task:submit'
  | 'task:decomposed'
  | 'task:result'
  | 'subtask:available'
  | 'subtask:claim'
  | 'subtask:claim_ack'
  | 'subtask:claim_reject'
  | 'subtask:progress'
  | 'subtask:complete'
  | 'subtask:failed'

export interface MessagePayloadMap {
  'agent:announce': AgentAnnouncement
  'agent:withdraw': { readonly agentId: string }
  'task:submit': { readonly taskId: string; readonly prompt: string }
  'task:decomposed': {
    readonly taskId: string
    readonly subtasks: readonly Subtask[]
  }
  'task:result': {
    readonly taskId: string
    readonly result: string
    readonly task: Task
  }
  'subtask:available': {
    readonly taskId: string
    readonly subtask: Subtask
  }
  'subtask:claim': {
    readonly taskId: string
    readonly subtaskId: string
    readonly agentId: string
  }
  'subtask:claim_ack': {
    readonly taskId: string
    readonly subtaskId: string
    readonly agentId: string
  }
  'subtask:claim_reject': {
    readonly taskId: string
    readonly subtaskId: string
    readonly agentId: string
    readonly reason: string
  }
  'subtask:progress': {
    readonly taskId: string
    readonly subtaskId: string
    readonly agentId: string
    readonly chunk: string
  }
  'subtask:complete': {
    readonly taskId: string
    readonly subtaskId: string
    readonly result: SubtaskResult
  }
  'subtask:failed': {
    readonly taskId: string
    readonly subtaskId: string
    readonly agentId: string
    readonly error: string
  }
}

export type P2PMessage<T extends MessageType = MessageType> = MessageEnvelope<
  MessagePayloadMap[T]
>
