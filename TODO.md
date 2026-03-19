# Salvia - Working TODO

## Phase 1: Core P2P Node + Basic Agent Framework

- [x] Init monorepo (pnpm workspaces, tsconfig, turbo)
- [x] `packages/core`: Types, Zod schemas, constants
- [x] `packages/network`: libp2p node (TCP, WS, mDNS, gossipsub, noise, yamux)
- [x] `packages/network`: TypedPubSub with message dedup
- [x] `packages/network`: PeerTracker for discovery
- [x] `packages/agent`: BaseAgent with LLM reasoning loop
- [x] `packages/agent`: LLMClient (OpenAI, p-queue, p-retry)
- [x] `packages/agent`: AgentRegistry (local + remote)
- [x] `packages/agent`: ResearcherAgent specialization
- [x] `apps/node`: Bootstrap, config parsing, agent announcements
- [x] **Verify**: Two nodes discover each other via mDNS and exchange agent announcements
- [x] Fix: mDNS discovers peers but doesn't auto-dial (added auto-dial on peer:discovery)

## Phase 2: Task Orchestration + Multi-Agent Collaboration

- [x] `packages/agent/roles`: Coder, Analyst, Critic, Executor agents
- [x] `packages/orchestrator`: Task decomposition via LLM structured output
- [x] `packages/orchestrator`: TaskGraph (DAG with dependency tracking)
- [x] `packages/orchestrator`: ClaimManager (first-valid-claim, timeout revocation)
- [x] `packages/orchestrator`: ResultAggregator (LLM synthesis)
- [x] Wire orchestrator into node entry point
- [x] Failure handling (retry up to 3 attempts)
- [ ] **Verify**: 3-node cluster processes "Research Fibonacci, implement, review" end-to-end
- [ ] Fix: Remote agent subtask dispatch over gossipsub (currently only local agents execute)
- [ ] Fix: Subtask progress streaming (`subtask:progress` messages during LLM execution)

## Phase 3: Web UI with Real-Time Visualization

- [x] `packages/server`: Fastify + CORS + WebSocket
- [x] `packages/server`: REST routes (POST/GET tasks, GET agents, GET peers)
- [x] `packages/server`: WebSocket streaming of pubsub events
- [x] `packages/ui`: Vite + React + Zustand stores
- [x] `packages/ui`: TaskSubmit component
- [x] `packages/ui`: TaskProgress with subtask status colors
- [x] `packages/ui`: AgentPanel
- [x] `packages/ui`: NetworkGraph (canvas-based)
- [x] `packages/ui`: MessageLog
- [x] `pnpm dev:cluster` script
- [ ] **Verify**: Full browser end-to-end flow
- [ ] Fix: UI WebSocket reconnect shows proper connection status
- [ ] Fix: UI should show ALL agents (local + remote from all nodes)
- [ ] Improve: NetworkGraph should use react-force-graph-2d instead of manual canvas
- [ ] Improve: TaskProgress should show streaming LLM output per subtask

## Current Bugs / Issues

- [x] mDNS peer discovery fixed — needed auto-dial on `peer:discovery` event
- [x] The `--` arg from pnpm interferes with config parsing (fixed by filtering)
- [x] Agent announcements via pubsub: local delivery added (gossipsub `emitSelf: false`)
- [x] Rewrote TypedPubSub with single global handler, proper topic tracking
- [ ] gossipsub message routing between peers untested end-to-end
- [ ] All nodes now start API server — verify no port conflicts in cluster mode

## Phase 4: Advanced Features (stretch)

- [ ] **Tools**: Web search (Tavily/SerpAPI) tool for researcher agent
- [ ] **Tools**: Sandboxed code execution for coder/executor agents
- [ ] **Tools**: File I/O tools
- [ ] **Persistence**: SQLite via better-sqlite3 for task history
- [ ] **Remote networking**: Bootstrap peers, circuit relay for NAT traversal
- [ ] **Security**: Shared secret or peer ID allowlist
- [ ] **Token budgets**: Per-task OpenAI spending limits
- [ ] **Tests**: Vitest unit tests for Zod schemas, TaskGraph DAG, ClaimManager, message dedup
- [ ] **DX**: pino-pretty formatting in dev mode for all packages
- [ ] **UI**: Dark theme polish, responsive layout
- [ ] **UI**: Task history / persistence across page reloads
