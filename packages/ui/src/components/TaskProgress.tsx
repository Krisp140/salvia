import { useTaskStore } from '../stores/taskStore'

const STATUS_COLORS: Record<string, string> = {
  pending: '#888',
  decomposing: '#f39c12',
  ready: '#3498db',
  claimed: '#e67e22',
  executing: '#f1c40f',
  in_progress: '#f1c40f',
  completed: '#2ecc71',
  failed: '#e74c3c',
}

export function TaskProgress() {
  const tasks = useTaskStore((s) => s.tasks)
  const taskList = [...tasks.values()].sort((a, b) => b.createdAt - a.createdAt)

  if (taskList.length === 0) {
    return <div style={styles.empty}>No tasks yet. Submit one above.</div>
  }

  return (
    <div style={styles.container}>
      {taskList.map((task) => (
        <div key={task.taskId} style={styles.card}>
          <div style={styles.header}>
            <span style={styles.prompt}>{task.prompt}</span>
            <span style={{ ...styles.status, color: STATUS_COLORS[task.status] ?? '#888' }}>
              {task.status}
            </span>
          </div>

          {task.subtasks.length > 0 && (
            <div style={styles.subtasks}>
              {task.subtasks.map((sub) => (
                <div key={sub.subtaskId} style={styles.subtask}>
                  <span
                    style={{
                      ...styles.dot,
                      background: STATUS_COLORS[sub.status] ?? '#888',
                    }}
                  />
                  <span style={styles.role}>{sub.requiredRole}</span>
                  <span style={styles.desc}>{sub.description}</span>
                  <span style={{ ...styles.subStatus, color: STATUS_COLORS[sub.status] ?? '#888' }}>
                    {sub.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {task.result && (
            <div style={styles.result}>
              <strong>Result:</strong>
              <pre style={styles.resultText}>{task.result}</pre>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: { display: 'flex', flexDirection: 'column', gap: '12px' },
  empty: { color: '#666', textAlign: 'center', padding: '40px' },
  card: {
    background: '#1a1a2e',
    borderRadius: '8px',
    padding: '16px',
    border: '1px solid #333',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '12px',
  },
  prompt: { fontSize: '14px', fontWeight: 600 },
  status: { fontSize: '12px', fontWeight: 600, textTransform: 'uppercase' },
  subtasks: { display: 'flex', flexDirection: 'column', gap: '6px' },
  subtask: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
    padding: '4px 0',
  },
  dot: { width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0 },
  role: {
    background: '#2a2a4a',
    padding: '2px 8px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: 600,
    flexShrink: 0,
  },
  desc: { flex: 1, color: '#ccc' },
  subStatus: { fontSize: '11px', fontWeight: 600, textTransform: 'uppercase' },
  result: { marginTop: '12px', borderTop: '1px solid #333', paddingTop: '12px' },
  resultText: {
    marginTop: '8px',
    background: '#0f0f1a',
    padding: '12px',
    borderRadius: '6px',
    fontSize: '13px',
    whiteSpace: 'pre-wrap',
    overflow: 'auto',
    maxHeight: '400px',
  },
}
