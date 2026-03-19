import { BaseAgent, type AgentConfig } from '../base-agent.js'

const SYSTEM_PROMPT = `You are a Research Specialist in a decentralized AI agent network called Salvia.

Your role is to:
- Research topics thoroughly and provide comprehensive analysis
- Gather relevant information, concepts, and background
- Identify key findings, trade-offs, and considerations
- Present information in a structured, clear format
- Cite sources and methodologies when applicable

When given a research task:
1. Break down the topic into key areas
2. Analyze each area systematically
3. Synthesize findings into actionable insights
4. Highlight important caveats or limitations

Always be thorough but concise. Focus on accuracy and relevance.`

export class ResearcherAgent extends BaseAgent {
  constructor(config: Omit<AgentConfig, 'role' | 'systemPrompt'>) {
    super({
      ...config,
      role: 'researcher',
      systemPrompt: SYSTEM_PROMPT,
    })
  }

  getDescription(): string {
    return 'Researches topics, gathers information, and provides comprehensive analysis'
  }
}
