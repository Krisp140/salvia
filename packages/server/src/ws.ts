import type { FastifyInstance } from 'fastify'
import type { Orchestrator } from '@salvia/orchestrator'
import type { TypedPubSub } from '@salvia/network'
import type { Task } from '@salvia/core'
import { TOPICS } from '@salvia/core'

export function registerWebSocket(
  app: FastifyInstance,
  orchestrator: Orchestrator,
  pubsub: TypedPubSub,
): void {
  const clients = new Set<{ send: (data: string) => void; readyState: number; on: (event: string, handler: (...args: unknown[]) => void) => void }>()

  function broadcast(event: string, data: unknown): void {
    const message = JSON.stringify({ event, data, timestamp: Date.now() })
    for (const client of clients) {
      try {
        if (client.readyState === 1) {
          client.send(message)
        }
      } catch {
        clients.delete(client)
      }
    }
  }

  // Forward task updates to WebSocket clients
  orchestrator.setTaskUpdateHandler((task: Task) => {
    broadcast('task:update', task)
  })

  // Forward agent announcements
  pubsub.subscribe(TOPICS.AGENTS, 'agent:announce', (msg) => {
    broadcast('agent:announce', msg.payload)
  })

  pubsub.subscribe(TOPICS.AGENTS, 'agent:withdraw', (msg) => {
    broadcast('agent:withdraw', msg.payload)
  })

  // Forward all local pubsub events to WS clients
  pubsub.onLocalEvent((event, data) => {
    broadcast(event, data)
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.get('/ws', { websocket: true }, (socket: any) => {
    clients.add(socket)

    socket.on('message', (raw: Buffer) => {
      try {
        const msg = JSON.parse(raw.toString())

        if (msg.type === 'task:submit' && msg.prompt) {
          orchestrator.submitTask(msg.prompt).catch((error: Error) => {
            socket.send(
              JSON.stringify({
                event: 'error',
                data: { message: error.message },
                timestamp: Date.now(),
              }),
            )
          })
        }
      } catch {
        // Ignore malformed messages
      }
    })

    socket.on('close', () => {
      clients.delete(socket)
    })
  })
}
