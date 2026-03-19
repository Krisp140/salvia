import type { FastifyInstance } from 'fastify'
import type { Orchestrator } from '@salvia/orchestrator'

export function registerTaskRoutes(
  app: FastifyInstance,
  orchestrator: Orchestrator,
): void {
  app.post<{ Body: { prompt: string } }>('/tasks', async (request, reply) => {
    const { prompt } = request.body

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return reply.status(400).send({
        success: false,
        error: 'prompt is required',
      })
    }

    const task = await orchestrator.submitTask(prompt.trim())

    return reply.status(201).send({
      success: true,
      data: task,
    })
  })

  app.get<{ Params: { id: string } }>('/tasks/:id', async (request, reply) => {
    const task = orchestrator.getTask(request.params.id)

    if (!task) {
      return reply.status(404).send({
        success: false,
        error: 'Task not found',
      })
    }

    return reply.send({
      success: true,
      data: task,
    })
  })

  app.get('/tasks', async (_request, reply) => {
    const tasks = orchestrator.getAllTasks()

    return reply.send({
      success: true,
      data: tasks,
      meta: { total: tasks.length },
    })
  })
}
