import { useState } from 'react'
import { useTaskStore } from '../stores/taskStore'

export function TaskSubmit() {
  const [prompt, setPrompt] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submitTask = useTaskStore((s) => s.submitTask)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!prompt.trim() || submitting) return

    setSubmitting(true)
    try {
      await submitTask(prompt.trim())
      setPrompt('')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} style={styles.form}>
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Describe a task for the agent network..."
        style={styles.textarea}
        rows={3}
      />
      <button type="submit" disabled={submitting || !prompt.trim()} style={styles.button}>
        {submitting ? 'Submitting...' : 'Submit Task'}
      </button>
    </form>
  )
}

const styles: Record<string, React.CSSProperties> = {
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  textarea: {
    background: '#1a1a2e',
    border: '1px solid #333',
    borderRadius: '8px',
    color: '#e0e0e0',
    padding: '12px',
    fontSize: '14px',
    fontFamily: 'inherit',
    resize: 'vertical',
    outline: 'none',
  },
  button: {
    background: '#6c5ce7',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 20px',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    alignSelf: 'flex-end',
  },
}
