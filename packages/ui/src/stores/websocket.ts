type WSMessage = {
  event: string
  data: unknown
  timestamp: number
}

type MessageHandler = (msg: WSMessage) => void

export class WebSocketClient {
  private ws: WebSocket | null = null
  private readonly url: string
  private readonly handlers = new Set<MessageHandler>()
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null

  constructor(url: string) {
    this.url = url
  }

  connect(): void {
    this.ws = new WebSocket(this.url)

    this.ws.onopen = () => {
      this.notify({ event: 'connected', data: null, timestamp: Date.now() })
    }

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as WSMessage
        this.notify(msg)
      } catch {
        // ignore
      }
    }

    this.ws.onclose = () => {
      this.notify({ event: 'disconnected', data: null, timestamp: Date.now() })
      this.reconnectTimer = setTimeout(() => this.connect(), 3000)
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
    }
    this.ws?.close()
    this.ws = null
  }

  send(type: string, data: Record<string, unknown>): void {
    this.ws?.send(JSON.stringify({ type, ...data }))
  }

  onMessage(handler: MessageHandler): () => void {
    this.handlers.add(handler)
    return () => this.handlers.delete(handler)
  }

  private notify(msg: WSMessage): void {
    for (const handler of this.handlers) {
      handler(msg)
    }
  }
}
