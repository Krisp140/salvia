import { useEffect } from 'react'
import { TaskSubmit } from './components/TaskSubmit'
import { TaskProgress } from './components/TaskProgress'
import { AgentPanel } from './components/AgentPanel'
import { NetworkGraph } from './components/NetworkGraph'
import { MessageLog } from './components/MessageLog'
import { useTaskStore } from './stores/taskStore'
import { useNetworkStore } from './stores/networkStore'
import { useMessageStore } from './stores/messageStore'
import { WebSocketClient } from './stores/websocket'

const ws = new WebSocketClient(
  `ws://${window.location.hostname}:3001/ws`,
)

export function App() {
  const upsertTask = useTaskStore((s) => s.upsertTask)
  const fetchTasks = useTaskStore((s) => s.fetchTasks)
  const { setConnected, updateAgent, removeAgent, fetchAgents, fetchPeers } =
    useNetworkStore()
  const addMessage = useMessageStore((s) => s.addMessage)

  useEffect(() => {
    ws.connect()

    const unsub = ws.onMessage((msg) => {
      addMessage(msg.event, msg.data)

      switch (msg.event) {
        case 'connected':
          setConnected(true)
          fetchTasks()
          fetchAgents()
          fetchPeers()
          break
        case 'disconnected':
          setConnected(false)
          break
        case 'task:update':
          upsertTask(msg.data as Parameters<typeof upsertTask>[0])
          break
        case 'agent:announce': {
          const announcement = msg.data as {
            identity: { agentId: string; peerId: string; role: string }
            status: string
          }
          if (announcement.identity) {
            updateAgent({
              agentId: announcement.identity.agentId,
              role: announcement.identity.role,
              peerId: announcement.identity.peerId,
              status: announcement.status,
              local: false,
            })
          }
          break
        }
        case 'agent:withdraw': {
          const withdraw = msg.data as { agentId?: string; identity?: { agentId: string } }
          const id = withdraw.agentId ?? withdraw.identity?.agentId
          if (id) removeAgent(id)
          break
        }
      }
    })

    // Poll for updates
    const interval = setInterval(() => {
      fetchAgents()
      fetchPeers()
    }, 10_000)

    return () => {
      unsub()
      clearInterval(interval)
      ws.disconnect()
    }
  }, [])

  const connected = useNetworkStore((s) => s.connected)

  return (
    <div style={styles.app}>
      <header style={styles.header}>
        <h1 style={styles.logo}>salvia</h1>
        <span style={styles.subtitle}>Decentralized AI Agent Network</span>
        <span style={{ ...styles.connBadge, background: connected ? '#2ecc71' : '#e74c3c' }}>
          {connected ? 'Connected' : 'Disconnected'}
        </span>
      </header>

      <main style={styles.main}>
        <div style={styles.left}>
          <TaskSubmit />
          <TaskProgress />
        </div>
        <div style={styles.right}>
          <NetworkGraph />
          <AgentPanel />
          <MessageLog />
        </div>
      </main>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  app: { maxWidth: '1400px', margin: '0 auto', padding: '20px' },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '24px',
    paddingBottom: '16px',
    borderBottom: '1px solid #222',
  },
  logo: {
    fontSize: '24px',
    fontWeight: 800,
    background: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  subtitle: { color: '#666', fontSize: '14px' },
  connBadge: {
    marginLeft: 'auto',
    padding: '4px 12px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: 600,
    color: '#fff',
  },
  main: { display: 'grid', gridTemplateColumns: '1fr 380px', gap: '20px' },
  left: { display: 'flex', flexDirection: 'column', gap: '16px' },
  right: { display: 'flex', flexDirection: 'column', gap: '16px' },
}
