import { nanoid } from 'nanoid'
import pino from 'pino'
import type {
  MessageType,
  MessagePayloadMap,
  P2PMessage,
} from '@salvia/core'
import { messageEnvelopeSchema, validatePayload, TIMEOUTS } from '@salvia/core'
import type { SalviaNode } from './node.js'

const logger = pino({ name: 'salvia:pubsub' })

type MessageHandler<T extends MessageType> = (
  message: P2PMessage<T>,
) => void | Promise<void>

interface PubSubService {
  subscribe(topic: string): void
  publish(topic: string, data: Uint8Array): Promise<unknown>
  addEventListener(event: string, handler: (evt: CustomEvent) => void): void
  removeEventListener(event: string, handler: (evt: CustomEvent) => void): void
  getTopics(): string[]
}

export class TypedPubSub {
  private readonly node: SalviaNode
  private readonly pubsub: PubSubService
  private readonly seenMessages = new Map<string, number>()
  private readonly dedupInterval: ReturnType<typeof setInterval>
  private readonly topicHandlers = new Map<string, Map<MessageType, Set<MessageHandler<MessageType>>>>()
  private readonly subscribedTopics = new Set<string>()
  private readonly globalHandler: (evt: CustomEvent) => void
  private readonly localEvents: Array<{ event: string; data: unknown }> = []
  private readonly localListeners = new Set<(event: string, data: unknown) => void>()

  constructor(node: SalviaNode) {
    this.node = node
    this.pubsub = node.services.pubsub as unknown as PubSubService

    this.dedupInterval = setInterval(() => {
      const cutoff = Date.now() - TIMEOUTS.MESSAGE_DEDUP_WINDOW_MS
      for (const [id, ts] of this.seenMessages) {
        if (ts < cutoff) {
          this.seenMessages.delete(id)
        }
      }
    }, 60_000)

    // Single global message handler for all topics
    this.globalHandler = (evt: CustomEvent) => {
      const detail = evt.detail as { topic: string; data: Uint8Array }
      this.handleMessage(detail.topic, detail.data)
    }

    this.pubsub.addEventListener('message', this.globalHandler)
  }

  private handleMessage(topic: string, data: Uint8Array): void {
    try {
      const raw = JSON.parse(new TextDecoder().decode(data))
      const envelope = messageEnvelopeSchema.parse(raw)

      if (this.seenMessages.has(envelope.messageId)) return
      this.seenMessages.set(envelope.messageId, envelope.timestamp)

      const typeHandlers = this.topicHandlers.get(topic)
      if (!typeHandlers) return

      const handlers = typeHandlers.get(envelope.type as MessageType)
      if (!handlers || handlers.size === 0) return

      const validatedPayload = validatePayload(
        envelope.type as MessageType,
        envelope.payload,
      )

      const typedMessage = {
        ...envelope,
        payload: validatedPayload,
      } as P2PMessage

      logger.info({ topic, type: envelope.type, messageId: envelope.messageId }, 'Received message')

      for (const handler of handlers) {
        try {
          handler(typedMessage)
        } catch (error) {
          logger.error({ error, topic, type: envelope.type }, 'Handler error')
        }
      }
    } catch (error) {
      logger.error({ error, topic }, 'Failed to process message')
    }
  }

  async publish<T extends MessageType>(
    topic: string,
    type: T,
    payload: MessagePayloadMap[T],
  ): Promise<void> {
    const message: P2PMessage<T> = {
      messageId: nanoid(),
      type,
      senderId: this.node.peerId.toString(),
      timestamp: Date.now(),
      payload,
    }

    // Also deliver to local handlers (gossipsub emitSelf is false)
    const data = new TextEncoder().encode(JSON.stringify(message))

    // Ensure topic is subscribed before publishing
    if (!this.subscribedTopics.has(topic)) {
      this.pubsub.subscribe(topic)
      this.subscribedTopics.add(topic)
    }

    await this.pubsub.publish(topic, data)

    // Deliver locally since emitSelf is false
    this.handleMessage(topic, data)

    // Notify local listeners (for WebSocket forwarding)
    for (const listener of this.localListeners) {
      listener(type, payload)
    }

    logger.info({ topic, type, messageId: message.messageId }, 'Published message')
  }

  subscribe<T extends MessageType>(
    topic: string,
    type: T,
    handler: MessageHandler<T>,
  ): () => void {
    // Ensure topic is subscribed in gossipsub
    if (!this.subscribedTopics.has(topic)) {
      this.pubsub.subscribe(topic)
      this.subscribedTopics.add(topic)
      logger.info({ topic }, 'Subscribed to topic')
    }

    // Register handler
    if (!this.topicHandlers.has(topic)) {
      this.topicHandlers.set(topic, new Map())
    }
    const typeHandlers = this.topicHandlers.get(topic)!
    if (!typeHandlers.has(type)) {
      typeHandlers.set(type, new Set())
    }
    typeHandlers.get(type)!.add(handler as MessageHandler<MessageType>)

    return () => {
      typeHandlers.get(type)?.delete(handler as MessageHandler<MessageType>)
    }
  }

  async subscribeTopic(topic: string): Promise<void> {
    if (!this.subscribedTopics.has(topic)) {
      this.pubsub.subscribe(topic)
      this.subscribedTopics.add(topic)
      logger.info({ topic }, 'Subscribed to topic')
    }
  }

  onLocalEvent(listener: (event: string, data: unknown) => void): () => void {
    this.localListeners.add(listener)
    return () => this.localListeners.delete(listener)
  }

  destroy(): void {
    clearInterval(this.dedupInterval)
    this.pubsub.removeEventListener('message', this.globalHandler)
    this.topicHandlers.clear()
    this.seenMessages.clear()
    this.localListeners.clear()
  }
}
