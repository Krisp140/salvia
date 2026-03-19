import { useMessageStore } from '../stores/messageStore'

export function MessageLog() {
  const messages = useMessageStore((s) => s.messages)
  const clear = useMessageStore((s) => s.clear)

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h3 style={styles.title}>Message Log ({messages.length})</h3>
        <button onClick={clear} style={styles.clearBtn}>
          Clear
        </button>
      </div>
      <div style={styles.log}>
        {messages.length === 0 ? (
          <div style={styles.empty}>No messages yet</div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} style={styles.entry}>
              <span style={styles.time}>
                {new Date(msg.timestamp).toLocaleTimeString()}
              </span>
              <span style={styles.event}>{msg.event}</span>
              <span style={styles.data}>
                {typeof msg.data === 'string'
                  ? msg.data
                  : JSON.stringify(msg.data, null, 0)?.slice(0, 120)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: '#1a1a2e',
    borderRadius: '8px',
    padding: '16px',
    border: '1px solid #333',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
  },
  title: { fontSize: '14px', color: '#aaa' },
  clearBtn: {
    background: 'transparent',
    border: '1px solid #555',
    color: '#888',
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '11px',
    cursor: 'pointer',
  },
  log: {
    maxHeight: '300px',
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  empty: { color: '#666', fontSize: '13px' },
  entry: {
    display: 'flex',
    gap: '8px',
    fontSize: '12px',
    fontFamily: 'monospace',
    padding: '2px 0',
    borderBottom: '1px solid #1f1f3a',
  },
  time: { color: '#666', flexShrink: 0 },
  event: { color: '#6c5ce7', fontWeight: 600, flexShrink: 0 },
  data: { color: '#999', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
}
