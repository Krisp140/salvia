import OpenAI from 'openai'
import PQueue from 'p-queue'
import pRetry from 'p-retry'
import pino from 'pino'

const logger = pino({ name: 'salvia:llm' })

export interface LLMClientConfig {
  readonly apiKey?: string
  readonly model?: string
  readonly maxConcurrency?: number
  readonly maxRetries?: number
}

export interface ChatMessage {
  readonly role: 'system' | 'user' | 'assistant'
  readonly content: string
}

export interface LLMResponse {
  readonly content: string
  readonly usage: {
    readonly promptTokens: number
    readonly completionTokens: number
    readonly totalTokens: number
  }
}

export class LLMClient {
  private readonly client: OpenAI
  private readonly model: string
  private readonly queue: PQueue
  private readonly maxRetries: number

  constructor(config: LLMClientConfig = {}) {
    const apiKey = config.apiKey ?? process.env.OPENAI_API_KEY
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY not configured')
    }

    this.client = new OpenAI({ apiKey })
    this.model = config.model ?? 'gpt-4o'
    this.queue = new PQueue({ concurrency: config.maxConcurrency ?? 3 })
    this.maxRetries = config.maxRetries ?? 3
  }

  async chat(messages: readonly ChatMessage[]): Promise<LLMResponse> {
    return this.queue.add(() =>
      pRetry(
        async () => {
          const response = await this.client.chat.completions.create({
            model: this.model,
            messages: messages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            temperature: 0.7,
          })

          const choice = response.choices[0]
          if (!choice?.message.content) {
            throw new Error('Empty response from LLM')
          }

          return {
            content: choice.message.content,
            usage: {
              promptTokens: response.usage?.prompt_tokens ?? 0,
              completionTokens: response.usage?.completion_tokens ?? 0,
              totalTokens: response.usage?.total_tokens ?? 0,
            },
          }
        },
        {
          retries: this.maxRetries,
          onFailedAttempt: (error) => {
            logger.warn(
              { attempt: error.attemptNumber, retriesLeft: error.retriesLeft },
              'LLM call failed, retrying',
            )
          },
        },
      ),
    ) as Promise<LLMResponse>
  }

  async chatWithStructuredOutput<T>(
    messages: readonly ChatMessage[],
    schema: { parse: (data: unknown) => T },
  ): Promise<T> {
    const response = await this.chat([
      ...messages,
      {
        role: 'user',
        content: 'Respond ONLY with valid JSON. No markdown, no explanation.',
      },
    ])

    try {
      const parsed = JSON.parse(response.content)
      return schema.parse(parsed)
    } catch (error) {
      logger.error({ error, content: response.content }, 'Failed to parse structured output')
      throw new Error(`Failed to parse LLM structured output: ${error}`)
    }
  }
}
