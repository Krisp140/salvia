import pino from 'pino'
import type { SalviaNode } from './node.js'

const logger = pino({ name: 'salvia:discovery' })

export interface PeerInfo {
  readonly peerId: string
  readonly addresses: readonly string[]
  readonly connectedAt: number
}

export class PeerTracker {
  private readonly node: SalviaNode
  private readonly peers = new Map<string, PeerInfo>()

  constructor(node: SalviaNode) {
    this.node = node

    this.node.addEventListener('peer:connect', (evt) => {
      const peerId = evt.detail.toString()
      this.peers.set(peerId, {
        peerId,
        addresses: [],
        connectedAt: Date.now(),
      })
      logger.info({ peerId }, 'Peer discovered')
    })

    this.node.addEventListener('peer:disconnect', (evt) => {
      const peerId = evt.detail.toString()
      this.peers.delete(peerId)
      logger.info({ peerId }, 'Peer lost')
    })
  }

  getConnectedPeers(): readonly PeerInfo[] {
    return [...this.peers.values()]
  }

  getPeerCount(): number {
    return this.peers.size
  }

  hasPeer(peerId: string): boolean {
    return this.peers.has(peerId)
  }
}
