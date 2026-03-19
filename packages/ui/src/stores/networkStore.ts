import { create } from 'zustand'

interface AgentInfo {
  agentId: string
  role: string
  peerId: string
  status: string
  local: boolean
}

interface PeerInfo {
  peerId: string
  connectedAt: number
}

interface NetworkStore {
  agents: AgentInfo[]
  peers: PeerInfo[]
  connected: boolean
  setConnected: (connected: boolean) => void
  updateAgent: (agent: AgentInfo) => void
  removeAgent: (agentId: string) => void
  fetchAgents: () => Promise<void>
  fetchPeers: () => Promise<void>
}

const API_BASE = '/api'

export const useNetworkStore = create<NetworkStore>((set) => ({
  agents: [],
  peers: [],
  connected: false,

  setConnected: (connected) => set({ connected }),

  updateAgent: (agent) => {
    set((state) => {
      const existing = state.agents.findIndex((a) => a.agentId === agent.agentId)
      const agents = [...state.agents]
      if (existing >= 0) {
        agents[existing] = agent
      } else {
        agents.push(agent)
      }
      return { agents }
    })
  },

  removeAgent: (agentId) => {
    set((state) => ({
      agents: state.agents.filter((a) => a.agentId !== agentId),
    }))
  },

  fetchAgents: async () => {
    try {
      const res = await fetch(`${API_BASE}/agents`)
      const json = await res.json()
      if (json.success) {
        set({ agents: json.data })
      }
    } catch {
      // Server not available
    }
  },

  fetchPeers: async () => {
    try {
      const res = await fetch(`${API_BASE}/network/peers`)
      const json = await res.json()
      if (json.success) {
        set({ peers: json.data })
      }
    } catch {
      // Server not available
    }
  },
}))
