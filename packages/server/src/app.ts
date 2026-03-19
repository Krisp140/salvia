import Fastify from 'fastify'
import cors from '@fastify/cors'
import websocket from '@fastify/websocket'
import type { TypedPubSub, PeerTracker } from '@salvia/network'
import type { Orchestrator } from '@salvia/orchestrator'
import type { AgentRegistry } from '@salvia/agent'
import { registerTaskRoutes } from './routes/tasks.js'
import { registerAgentRoutes } from './routes/agents.js'
import { registerWebSocket } from './ws.js'

export interface ServerConfig {
  readonly port: number
  readonly host?: string
}

export interface ServerDeps {
  readonly pubsub: TypedPubSub
  readonly peerTracker: PeerTracker
  readonly orchestrator: Orchestrator
  readonly registry: AgentRegistry
}

export async function createServer(config: ServerConfig, deps: ServerDeps) {
  const app = Fastify({ logger: true })

  await app.register(cors, { origin: true })
  await app.register(websocket)

  registerTaskRoutes(app, deps.orchestrator)
  registerAgentRoutes(app, deps.registry, deps.peerTracker)
  registerWebSocket(app, deps.orchestrator, deps.pubsub)

  await app.listen({ port: config.port, host: config.host ?? '0.0.0.0' })
  return app
}
