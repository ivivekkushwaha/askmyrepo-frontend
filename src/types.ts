export type User = { id: string | number; login: string; avatar: string; asksLeft: number; indexesLeft: number }
export type IndexState = 'QUEUED' | 'INDEXING' | 'READY' | 'FAILED'
export type IndexStatus = { state: IndexState; done: number; total: number; message: string }
export type Source = { path: string; startLine: number; endLine: number }
export type Answer = { answer: string; sources: Source[] }
export type IndexedRepo = { id: number; userId: string; repoKey: string; repoUrl: string; status: IndexState; chunkCount: number; updatedAt: string }
export type SavedMessage = Answer & { id: number; question: string; createdAt: string }
export type ThreadItem = Answer & { question: string; repoUrl: string; id: string }
