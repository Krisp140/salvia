import { useEffect, useRef } from 'react'
import { useNetworkStore } from '../stores/networkStore'

interface CanvasNode {
  id: string
  label: string
  x: number
  y: number
  color: string
}

interface CanvasEdge {
  source: string
  target: string
}

const ROLE_COLORS: Record<string, string> = {
  researcher: '#3498db',
  coder: '#2ecc71',
  analyst: '#e67e22',
  critic: '#e74c3c',
  executor: '#9b59b6',
  orchestrator: '#f1c40f',
}

export function NetworkGraph() {
  const agents = useNetworkStore((s) => s.agents)
  const peers = useNetworkStore((s) => s.peers)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const height = canvas.height

    ctx.fillStyle = '#0f0f1a'
    ctx.fillRect(0, 0, width, height)

    // Group agents by peer
    const peerGroups = new Map<string, typeof agents>()
    for (const agent of agents) {
      const pid = agent.peerId ?? 'unknown'
      const group = peerGroups.get(pid) ?? []
      group.push(agent)
      peerGroups.set(pid, group)
    }

    const peerIds = [...peerGroups.keys()]
    const nodes: CanvasNode[] = []
    const edges: CanvasEdge[] = []

    // Position peers in a circle
    peerIds.forEach((peerId, i) => {
      const angle = (2 * Math.PI * i) / Math.max(peerIds.length, 1)
      const radius = Math.min(width, height) * 0.3
      const cx = width / 2 + radius * Math.cos(angle)
      const cy = height / 2 + radius * Math.sin(angle)

      nodes.push({
        id: peerId,
        label: (peerId ?? '').slice(0, 8),
        x: cx,
        y: cy,
        color: '#444',
      })

      const group = peerGroups.get(peerId) ?? []
      group.forEach((agent, j) => {
        const subAngle = angle + ((j - group.length / 2) * 0.3)
        const subRadius = 40
        nodes.push({
          id: agent.agentId,
          label: agent.role,
          x: cx + subRadius * Math.cos(subAngle),
          y: cy + subRadius * Math.sin(subAngle),
          color: ROLE_COLORS[agent.role] ?? '#888',
        })
        edges.push({ source: peerId, target: agent.agentId })
      })

      // Connect peers
      for (let j = i + 1; j < peerIds.length; j++) {
        edges.push({ source: peerId, target: peerIds[j] })
      }
    })

    const nodeMap = new Map(nodes.map((n) => [n.id, n]))

    // Draw edges
    ctx.strokeStyle = '#333'
    ctx.lineWidth = 1
    for (const edge of edges) {
      const s = nodeMap.get(edge.source)
      const t = nodeMap.get(edge.target)
      if (s && t) {
        ctx.beginPath()
        ctx.moveTo(s.x, s.y)
        ctx.lineTo(t.x, t.y)
        ctx.stroke()
      }
    }

    // Draw nodes
    for (const node of nodes) {
      const isAgent = node.id !== node.label.slice(0, 8) || node.color !== '#444'
      const radius = isAgent ? 6 : 10

      ctx.beginPath()
      ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI)
      ctx.fillStyle = node.color
      ctx.fill()

      ctx.fillStyle = '#ccc'
      ctx.font = '10px monospace'
      ctx.textAlign = 'center'
      ctx.fillText(node.label, node.x, node.y + radius + 12)
    }

    if (nodes.length === 0) {
      ctx.fillStyle = '#666'
      ctx.font = '14px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('No peers connected', width / 2, height / 2)
    }
  }, [agents, peers])

  return (
    <div style={styles.container}>
      <h3 style={styles.title}>Network ({peers.length} peers)</h3>
      <canvas
        ref={canvasRef}
        width={400}
        height={300}
        style={styles.canvas}
      />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: { background: '#1a1a2e', borderRadius: '8px', padding: '16px', border: '1px solid #333' },
  title: { fontSize: '14px', marginBottom: '12px', color: '#aaa' },
  canvas: { width: '100%', height: '300px', borderRadius: '6px' },
}
