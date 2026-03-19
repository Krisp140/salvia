import { create } from 'zustand'

interface LogMessage {
  id: string
  event: string
  data: unknown
  timestamp: number
}

interface MessageStore {
  messages: LogMessage[]
  addMessage: (event: string, data: unknown) => void
  clear: () => void
}

let counter = 0

export const useMessageStore = create<MessageStore>((set) => ({
  messages: [],

  addMessage: (event, data) => {
    set((state) => ({
      messages: [
        { id: `msg_${++counter}`, event, data, timestamp: Date.now() },
        ...state.messages,
      ].slice(0, 200),
    }))
  },

  clear: () => set({ messages: [] }),
}))
