import { createLibp2p, type Libp2p } from 'libp2p'
import { tcp } from '@libp2p/tcp'
import { webSockets } from '@libp2p/websockets'
import { noise } from '@chainsafe/libp2p-noise'
import { yamux } from '@chainsafe/libp2p-yamux'
import { gossipsub } from '@chainsafe/libp2p-gossipsub'
import { mdns } from '@libp2p/mdns'
import { bootstrap } from '@libp2p/bootstrap'
import { identify } from '@libp2p/identify'
import pino from 'pino'

export interface SalviaNodeConfig {
  readonly listenPort?: number
  readonly wsPort?: number
  readonly bootstrapPeers?: readonly string[]
  readonly enableMdns?: boolean
}

export type SalviaNode = Libp2p

const logger = pino({ name: 'salvia:network' })

export async function createSalviaNode(
  config: SalviaNodeConfig = {},
): Promise<SalviaNode> {
  const {
    listenPort = 0,
    wsPort = 0,
    bootstrapPeers = [],
    enableMdns = true,
  } = config

  const peerDiscovery = []
  if (enableMdns) {
    peerDiscovery.push(mdns())
  }
  if (bootstrapPeers.length > 0) {
    peerDiscovery.push(bootstrap({ list: [...bootstrapPeers] }))
  }

  const node = await createLibp2p({
    addresses: {
      listen: [
        `/ip4/0.0.0.0/tcp/${listenPort}`,
        `/ip4/0.0.0.0/tcp/${wsPort}/ws`,
      ],
    },
    transports: [tcp(), webSockets()],
    connectionEncrypters: [noise()],
    streamMuxers: [yamux()],
    peerDiscovery,
    services: {
      pubsub: gossipsub({
        emitSelf: false,
        allowPublishToZeroTopicPeers: true,
        heartbeatInterval: 1000,
      }),
      identify: identify(),
    },
  })

  node.addEventListener('peer:discovery', (evt) => {
    const peerId = evt.detail.id
    logger.info({ peer: peerId.toString() }, 'Peer discovered via mDNS')

    // Auto-dial discovered peers
    if (!node.getPeers().some((p) => p.equals(peerId))) {
      node.dial(peerId).catch((err) => {
        logger.debug({ peer: peerId.toString(), err: err.message }, 'Failed to dial discovered peer')
      })
    }
  })

  node.addEventListener('peer:connect', (evt) => {
    logger.info({ peer: evt.detail.toString() }, 'Peer connected')
  })

  node.addEventListener('peer:disconnect', (evt) => {
    logger.info({ peer: evt.detail.toString() }, 'Peer disconnected')
  })

  logger.info(
    {
      peerId: node.peerId.toString(),
      addresses: node.getMultiaddrs().map((a) => a.toString()),
    },
    'Salvia node started',
  )

  return node
}
