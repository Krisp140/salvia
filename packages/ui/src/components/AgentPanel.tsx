import { useNetworkStore } from '../stores/networkStore'

const ROLE_COLORS: Record<string, string> = {
  researcher: '#3498db',
  coder: '#2ecc71',
  analyst: '#e67e22',
  critic: '#e74c3c',
  executor: '#9b59b6',
  orchestrator: '#f1c40f',
}

export function AgentPanel() {
  const agents = useNetworkStore((s) => s.agents)

  return (
    <div style={styles.container}>
      <h3 style={styles.title}>Agents ({agents.length})</h3>
      {agents.length === 0 ? (
        <div style={styles.empty}>No agents connected</div>
      ) : (
        <div style={styles.list}>
          {agents.map((agent) => (
            <div key={agent.agentId} style={styles.agent}>
              <span
                style={{
                  ...styles.roleBadge,
                  background: ROLE_COLORS[agent.role] ?? '#888',
                }}
              >
                {agent.role}
              </span>
              <span style={styles.status}>
                {agent.status === 'idle' ? '🟢' : agent.status === 'busy' ? '🟡' : '🔴'}
              </span>
              <span style={styles.locality}>
                {agent.local ? 'local' : 'remote'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: { background: '#1a1a2e', borderRadius: '8px', padding: '16px', border: '1px solid #333' },
  title: { fontSize: '14px', marginBottom: '12px', color: '#aaa' },
  empty: { color: '#666', fontSize: '13px' },
  list: { display: 'flex', flexDirection: 'column', gap: '6px' },
  agent: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' },
  roleBadge: {
    padding: '2px 8px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 700,
    color: '#fff',
  },
  status: { fontSize: '10px' },
  locality: { color: '#666', fontSize: '11px' },
}
