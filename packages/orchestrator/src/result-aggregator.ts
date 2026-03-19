import type { Subtask, Task } from '@salvia/core'
import type { LLMClient } from '@salvia/agent'

export class ResultAggregator {
  private readonly llm: LLMClient

  constructor(llm: LLMClient) {
    this.llm = llm
  }

  async aggregate(task: Task, completedSubtasks: readonly Subtask[]): Promise<string> {
    const subtaskSummaries = completedSubtasks
      .map((s) => {
        const output = s.result?.output ?? '(no output)'
        return `## ${s.requiredRole}: ${s.description}\n\n${output}`
      })
      .join('\n\n---\n\n')

    const response = await this.llm.chat([
      {
        role: 'system',
        content: `You are a result synthesizer. You receive outputs from multiple specialist agents and combine them into a cohesive, well-structured final response.

Rules:
- Preserve key insights from each specialist
- Resolve any contradictions by favoring the most well-reasoned argument
- Present the final result in a clear, structured format
- Include any code artifacts inline
- Credit which specialist contributed what (briefly)`,
      },
      {
        role: 'user',
        content: `Original task: ${task.prompt}

Specialist outputs:

${subtaskSummaries}

Synthesize these into a final, cohesive response.`,
      },
    ])

    return response.content
  }
}
