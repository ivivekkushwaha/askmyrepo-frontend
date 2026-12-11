export type PlanTier = 'FREE' | 'PRO' | 'ADMIN'
export type User = {
  id: string | number
  login: string
  avatar: string
  plan: PlanTier
  planExpiresAt: string | null
  unlimited: boolean
  asksLimit: number
  indexesLimit: number
  asksLeft: number
  indexesLeft: number
  proPriceInr: number
  proDurationDays?: number
  freeAsksLimit?: number
  freeIndexesLimit?: number
  proAsksLimit?: number
  proIndexesLimit?: number
}
export type IndexState = 'QUEUED' | 'INDEXING' | 'READY' | 'FAILED'
export type IndexStatus = { state: IndexState; done: number; total: number; message: string }
export type Source = { path: string; startLine: number; endLine: number }
export type Answer = { answer: string; sources: Source[] }
export type IndexedRepo = { id: number; userId: string; repoKey: string; repoUrl: string; status: IndexState; chunkCount: number; updatedAt: string }
export type SavedMessage = Answer & { id: number; question: string; createdAt: string }
export type ThreadItem = Answer & { question: string; repoUrl: string; id: string }
export type DeleteRepoResponse = { deleted: boolean; repoKey: string; repoUrl: string }
export type ActiveProUser = { userId: string; login: string | null; startsAt: string; expiresAt: string; daysLeft: number }
export type PlanGrantLogEntry = { id: number; userId: string; login: string | null; plan: string; days: number; action: string; grantedBy: string; source: string; note: string | null; createdAt: string }
export type AdminPlansResponse = { activeProUsers: ActiveProUser[]; recentLogs: PlanGrantLogEntry[] }
export type RevokePlanResponse = { revoked: boolean; userId: string; login: string | null }
