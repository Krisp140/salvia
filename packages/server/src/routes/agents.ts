import type { FastifyInstance } from 'fastify'
import type { AgentRegistry } from '@salvia/agent'
import type { PeerTracker } from '@salvia/network'

export function registerAgentRoutes(
  app: FastifyInstance,
  registry: AgentRegistry,
  peerTracker: PeerTracker,
): void {
  app.get('/agents', async (_request, reply) => {
    const local = registry.getLocalAgents().map((agent) => ({
      agentId: agent.identity.agentId,
      role: agent.identity.role,
      peerId: agent.identity.peerId,
      status: agent.status,
      local: true,
    }))

    const remote = registry.getRemoteAgents().map((announcement) => ({
      agentId: announcement.identity.agentId,
      role: announcement.identity.role,
      peerId: announcement.identity.peerId,
      status: announcement.status,
      local: false,
    }))

    return reply.send({
      success: true,
      data: [...local, ...remote],
      meta: { total: local.length + remote.length },
    })
  })

  app.get('/network/peers', async (_request, reply) => {
    const peers = peerTracker.getConnectedPeers()

    return reply.send({
      success: true,
      data: peers,
      meta: { total: peers.length },
    })
  })
}
