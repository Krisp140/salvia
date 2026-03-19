import pino from 'pino'
import { TIMEOUTS } from '@salvia/core'

const logger = pino({ name: 'salvia:claims' })

interface Claim {
  readonly subtaskId: string
  readonly agentId: string
  readonly claimedAt: number
}

export class ClaimManager {
  private readonly claims = new Map<string, Claim>()
  private readonly timeoutMs: number
  private checkInterval: ReturnType<typeof setInterval> | null = null

  constructor(timeoutMs: number = TIMEOUTS.CLAIM_TIMEOUT_MS) {
    this.timeoutMs = timeoutMs
  }

  tryClaim(subtaskId: string, agentId: string): boolean {
    const existing = this.claims.get(subtaskId)

    if (existing) {
      if (this.isExpired(existing)) {
        logger.info(
          { subtaskId, previousAgent: existing.agentId },
          'Revoking expired claim',
        )
        this.claims.delete(subtaskId)
      } else {
        return false
      }
    }

    this.claims.set(subtaskId, {
      subtaskId,
      agentId,
      claimedAt: Date.now(),
    })

    logger.info({ subtaskId, agentId }, 'Claim granted')
    return true
  }

  release(subtaskId: string): void {
    this.claims.delete(subtaskId)
  }

  getClaimant(subtaskId: string): string | null {
    const claim = this.claims.get(subtaskId)
    if (!claim) return null
    if (this.isExpired(claim)) {
      this.claims.delete(subtaskId)
      return null
    }
    return claim.agentId
  }

  startTimeoutChecks(onExpired: (subtaskId: string, agentId: string) => void): void {
    this.checkInterval = setInterval(() => {
      for (const [subtaskId, claim] of this.claims) {
        if (this.isExpired(claim)) {
          logger.warn({ subtaskId, agentId: claim.agentId }, 'Claim expired')
          this.claims.delete(subtaskId)
          onExpired(subtaskId, claim.agentId)
        }
      }
    }, 10_000)
  }

  stopTimeoutChecks(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval)
      this.checkInterval = null
    }
  }

  private isExpired(claim: Claim): boolean {
    return Date.now() - claim.claimedAt > this.timeoutMs
  }
}
