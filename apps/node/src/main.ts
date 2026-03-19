import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../../.env') })

import pino from 'pino'
import { TOPICS } from '@salvia/core'
import { createSalviaNode, TypedPubSub, PeerTracker } from '@salvia/network'
import { LLMClient, AgentRegistry, createAgent } from '@salvia/agent'
import { Orchestrator } from '@salvia/orchestrator'
import { createServer } from '@salvia/server'
import { parseConfig } from './config.js'

const logger = pino({
  name: 'salvia:node',
  transport: { target: 'pino-pretty' },
})

async function main(): Promise<void> {
  // Filter out '--' that pnpm injects
  const args = process.argv.slice(2).filter((a) => a !== '--')
  const config = parseConfig(args)
  logger.info({ config }, 'Starting Salvia node')

  // Create libp2p node
  const node = await createSalviaNode({
    listenPort: config.listenPort,
    wsPort: config.wsPort,
    bootstrapPeers: config.bootstrapPeers,
    enableMdns: config.enableMdns,
  })

  const peerId = node.peerId.toString()
  const pubsub = new TypedPubSub(node)
  const peerTracker = new PeerTracker(node)
  const registry = new AgentRegistry()

  // Subscribe to agent announcements from the network
  pubsub.subscribe(TOPICS.AGENTS, 'agent:announce', (msg) => {
    if (msg.payload.identity.peerId !== peerId) {
      registry.updateRemote(msg.payload)
      logger.info(
        {
          agentId: msg.payload.identity.agentId,
          role: msg.payload.identity.role,
          peerId: msg.payload.identity.peerId,
        },
        'Remote agent discovered',
      )
    }
  })

  // Create LLM client
  const llm = new LLMClient()

  // Create and register agents
  const isOrchestrator = config.roles.includes('orchestrator')
  let orchestrator: Orchestrator

  if (isOrchestrator) {
    orchestrator = new Orchestrator(pubsub, llm, registry)
    await orchestrator.start()
    logger.info('Orchestrator role active')
  } else {
    // Non-orchestrator nodes still need an orchestrator instance for the server
    // but it won't subscribe to task:submit
    orchestrator = new Orchestrator(pubsub, llm, registry)
  }

  const agentRoles = config.roles.filter((r) => r !== 'orchestrator')
  for (const role of agentRoles) {
    const agent = createAgent(role, peerId, pubsub, llm)
    registry.registerLocal(agent)
    await agent.startAnnouncing()
    logger.info({ role, agentId: agent.identity.agentId }, 'Agent started')

    // Listen for subtask availability (for remote dispatch)
    pubsub.subscribe(TOPICS.TASKS, 'task:decomposed', async (msg) => {
      const topic = TOPICS.taskTopic(msg.payload.taskId)
      await pubsub.subscribeTopic(topic)

      pubsub.subscribe(topic, 'subtask:available', async (subtaskMsg) => {
        const subtask = subtaskMsg.payload.subtask
        if (agent.canHandle(subtask) && agent.status === 'idle') {
          logger.info(
            { role, subtaskId: subtask.subtaskId, agentId: agent.identity.agentId },
            'Claiming subtask',
          )
          await pubsub.publish(topic, 'subtask:claim', {
            taskId: subtask.taskId,
            subtaskId: subtask.subtaskId,
            agentId: agent.identity.agentId,
          })

          // Wait for ack
          pubsub.subscribe(topic, 'subtask:claim_ack', async (ackMsg) => {
            if (
              ackMsg.payload.subtaskId === subtask.subtaskId &&
              ackMsg.payload.agentId === agent.identity.agentId
            ) {
              logger.info(
                { role, subtaskId: subtask.subtaskId },
                'Claim acknowledged, executing',
              )
              agent.execute(subtask).catch((error) => {
                logger.error({ error, subtaskId: subtask.subtaskId }, 'Execution failed')
              })
            }
          })
        }
      })
    })
  }

  // Start API server on all nodes (each node gets its own port)
  await createServer(
    { port: config.apiPort },
    { pubsub, peerTracker, orchestrator, registry },
  )
  logger.info({ port: config.apiPort }, 'API server started')

  // Prune stale remote agents periodically
  setInterval(() => {
    registry.pruneStaleRemotes(90_000)
  }, 30_000)

  // Graceful shutdown
  const shutdown = async () => {
    logger.info('Shutting down...')

    for (const agent of registry.getLocalAgents()) {
      agent.stopAnnouncing()
      await pubsub.publish(TOPICS.AGENTS, 'agent:withdraw', {
        agentId: agent.identity.agentId,
      })
    }

    orchestrator.stop()
    pubsub.destroy()
    await node.stop()
    process.exit(0)
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)

  logger.info(
    {
      peerId,
      roles: config.roles,
      addresses: node.getMultiaddrs().map((a) => a.toString()),
    },
    'Salvia node ready',
  )
}

main().catch((error) => {
  logger.error({ err: error, message: error?.message, stack: error?.stack }, 'Failed to start Salvia node')
  process.exit(1)
})
