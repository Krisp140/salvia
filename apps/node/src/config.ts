import type { AgentRole } from '@salvia/core'

export interface SalviaConfig {
  readonly roles: readonly AgentRole[]
  readonly apiPort: number
  readonly listenPort: number
  readonly wsPort: number
  readonly bootstrapPeers: readonly string[]
  readonly enableMdns: boolean
}

export function parseConfig(args: readonly string[]): SalviaConfig {
  const config: SalviaConfig = {
    roles: parseRoles(findArg(args, '--roles') ?? 'orchestrator,researcher'),
    apiPort: parseInt(findArg(args, '--api-port') ?? '3001', 10),
    listenPort: parseInt(findArg(args, '--listen-port') ?? '0', 10),
    wsPort: parseInt(findArg(args, '--ws-port') ?? '0', 10),
    bootstrapPeers: (findArg(args, '--peers') ?? '')
      .split(',')
      .filter(Boolean),
    enableMdns: findArg(args, '--no-mdns') === undefined,
  }

  return config
}

function findArg(args: readonly string[], flag: string): string | undefined {
  const index = args.indexOf(flag)
  if (index === -1) return undefined
  return args[index + 1]
}

function parseRoles(rolesStr: string): readonly AgentRole[] {
  return rolesStr.split(',').map((r) => r.trim() as AgentRole)
}
