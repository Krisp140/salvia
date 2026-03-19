import type { Subtask, SubtaskStatus } from '@salvia/core'

export class TaskGraph {
  private readonly subtasks: Map<string, Subtask>

  constructor(subtasks: readonly Subtask[]) {
    this.subtasks = new Map(subtasks.map((s) => [s.subtaskId, s]))
  }

  getSubtask(subtaskId: string): Subtask | undefined {
    return this.subtasks.get(subtaskId)
  }

  getAllSubtasks(): readonly Subtask[] {
    return [...this.subtasks.values()]
  }

  getReadySubtasks(): readonly Subtask[] {
    return [...this.subtasks.values()].filter((subtask) => {
      if (subtask.status !== 'ready' && subtask.status !== 'pending') {
        return false
      }
      return this.areDependenciesMet(subtask)
    })
  }

  private areDependenciesMet(subtask: Subtask): boolean {
    return subtask.dependencies.every((depId) => {
      const dep = this.subtasks.get(depId)
      return dep?.status === 'completed'
    })
  }

  updateStatus(subtaskId: string, status: SubtaskStatus): TaskGraph {
    const subtask = this.subtasks.get(subtaskId)
    if (!subtask) return this

    const updated = new Map(this.subtasks)
    updated.set(subtaskId, { ...subtask, status })
    const newGraph = new TaskGraph([])
    ;(newGraph as unknown as { subtasks: Map<string, Subtask> }).subtasks = updated
    return newGraph
  }

  updateSubtask(subtaskId: string, updates: Partial<Subtask>): TaskGraph {
    const subtask = this.subtasks.get(subtaskId)
    if (!subtask) return this

    const updated = new Map(this.subtasks)
    updated.set(subtaskId, { ...subtask, ...updates })
    const newGraph = new TaskGraph([])
    ;(newGraph as unknown as { subtasks: Map<string, Subtask> }).subtasks = updated
    return newGraph
  }

  isComplete(): boolean {
    return [...this.subtasks.values()].every(
      (s) => s.status === 'completed' || s.status === 'failed',
    )
  }

  hasFailures(): boolean {
    return [...this.subtasks.values()].some((s) => s.status === 'failed')
  }

  getCompletedResults(): ReadonlyMap<string, Subtask> {
    const completed = new Map<string, Subtask>()
    for (const [id, subtask] of this.subtasks) {
      if (subtask.status === 'completed') {
        completed.set(id, subtask)
      }
    }
    return completed
  }
}
