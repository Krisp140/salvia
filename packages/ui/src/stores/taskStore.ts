import { create } from 'zustand'

interface Subtask {
  subtaskId: string
  taskId: string
  description: string
  requiredRole: string
  dependencies: string[]
  status: string
  claimedBy: string | null
  result: { output: string; artifacts: { name: string; type: string; content: string; language?: string }[] } | null
}

interface Task {
  taskId: string
  prompt: string
  status: string
  subtasks: Subtask[]
  result: string | null
  createdAt: number
  updatedAt: number
}

interface TaskStore {
  tasks: Map<string, Task>
  upsertTask: (task: Task) => void
  submitTask: (prompt: string) => Promise<void>
  fetchTasks: () => Promise<void>
}

const API_BASE = '/api'

export const useTaskStore = create<TaskStore>((set, get) => ({
  tasks: new Map(),

  upsertTask: (task: Task) => {
    set((state) => {
      const updated = new Map(state.tasks)
      updated.set(task.taskId, task)
      return { tasks: updated }
    })
  },

  submitTask: async (prompt: string) => {
    const res = await fetch(`${API_BASE}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    })
    const json = await res.json()
    if (json.success) {
      get().upsertTask(json.data)
    }
  },

  fetchTasks: async () => {
    const res = await fetch(`${API_BASE}/tasks`)
    const json = await res.json()
    if (json.success) {
      for (const task of json.data) {
        get().upsertTask(task)
      }
    }
  },
}))
