import pino from 'pino'
import type { AgentRole, AgentAnnouncement } from '@salvia/core'
import type { BaseAgent } from './base-agent.js'

const logger = pino({ name: 'salvia:registry' })

export class AgentRegistry {
  private readonly localAgents = new Map<string, BaseAgent>()
  private readonly remoteAgents = new Map<string, AgentAnnouncement>()

  registerLocal(agent: BaseAgent): void {
    this.localAgents.set(agent.identity.agentId, agent)
    logger.info(
      { agentId: agent.identity.agentId, role: agent.identity.role },
      'Registered local agent',
    )
  }

  unregisterLocal(agentId: string): void {
    this.localAgents.delete(agentId)
  }

  updateRemote(announcement: AgentAnnouncement): void {
    this.remoteAgents.set(announcement.identity.agentId, announcement)
  }

  removeRemote(agentId: string): void {
    this.remoteAgents.delete(agentId)
  }

  getLocalAgent(agentId: string): BaseAgent | undefined {
    return this.localAgents.get(agentId)
  }

  getLocalAgentsByRole(role: AgentRole): readonly BaseAgent[] {
    return [...this.localAgents.values()].filter(
      (agent) => agent.identity.role === role,
    )
  }

  getLocalAgents(): readonly BaseAgent[] {
    return [...this.localAgents.values()]
  }

  getRemoteAgents(): readonly AgentAnnouncement[] {
    return [...this.remoteAgents.values()]
  }

  getAllAgentsByRole(role: AgentRole): readonly { agentId: string; peerId: string; local: boolean }[] {
    const local = [...this.localAgents.values()]
      .filter((a) => a.identity.role === role)
      .map((a) => ({ agentId: a.identity.agentId, peerId: a.identity.peerId, local: true }))

    const remote = [...this.remoteAgents.values()]
      .filter((a) => a.identity.role === role)
      .map((a) => ({
        agentId: a.identity.agentId,
        peerId: a.identity.peerId,
        local: false,
      }))

    return [...local, ...remote]
  }

  pruneStaleRemotes(maxAgeMs: number): void {
    const cutoff = Date.now() - maxAgeMs
    for (const [id, announcement] of this.remoteAgents) {
      if (announcement.timestamp < cutoff) {
        this.remoteAgents.delete(id)
        logger.info({ agentId: id }, 'Pruned stale remote agent')
      }
    }
  }
}
