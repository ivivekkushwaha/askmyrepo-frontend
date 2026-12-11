import { useEffect, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import useSWR, { useSWRConfig } from 'swr'
import { ApiError, askRepo, deleteRepo, getMe, getMessages, getRepos, getStatus, indexRepo, logout, normalizeRepo } from './api'
import type { IndexedRepo, IndexStatus, Source, ThreadItem } from './types'
import { Shell } from './components/Shell'
import { RepositoryPanel } from './components/RepositoryPanel'
import { Conversation } from './components/Conversation'
import { CitationInspector } from './components/CitationInspector'
import { UpgradeModal } from './components/UpgradeModal'
import { AdminPage } from './components/AdminPage'

const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.'
const selectionKey = (userId: string) => `askmyrepo:selected-repo:${userId}`
function savedSelection(userId: string): string | null { try { return window.localStorage.getItem(selectionKey(userId)) } catch { return null } }
function rememberSelection(userId: string, repo: string) { try { window.localStorage.setItem(selectionKey(userId), repo) } catch { /* Storage can be unavailable in private browsing. */ } }
function clearSelection(userId: string) { try { window.localStorage.removeItem(selectionKey(userId)) } catch { /* Storage can be unavailable in private browsing. */ } }
type Selection = { userId: string; repo: string; input: string }

export default function App() {
  const { mutate: mutateCache } = useSWRConfig()
  const { data: session, error: sessionError, isLoading: sessionLoading, mutate: refreshUser } = useSWR('me', getMe, { shouldRetryOnError: false, revalidateOnFocus: true })
  const [signedOut, setSignedOut] = useState(false)
  const user = signedOut || (sessionError instanceof ApiError && sessionError.status === 401) ? undefined : session
  const userId = user ? String(user.id) : ''
  const [selection, setSelection] = useState<Selection | null>(null)
  const [repoError, setRepoError] = useState('')
  const [busy, setBusy] = useState(false)
  const [deletingRepo, setDeletingRepo] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [indexRateLimited, setIndexRateLimited] = useState(false)
  const [askRateLimitedRepo, setAskRateLimitedRepo] = useState('')
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [route, setRoute] = useState(() => window.location.pathname)
  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
  function navigate(path: string) {
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path)
    }
    setRoute(path)
  }
  const [question, setQuestion] = useState('')
  const [askingRepo, setAskingRepo] = useState('')
  const [pendingQuestion, setPendingQuestion] = useState('')
  const [repoDrawerOpen, setRepoDrawerOpen] = useState(false)
  const [resetVersion, setResetVersion] = useState(0)
  const [askError, setAskError] = useState<{ repo: string; text: string } | null>(null)
  const [hiddenMessages, setHiddenMessages] = useState<Record<string, string[]>>({})
  const [selectedSource, setSelectedSource] = useState<{ source: Source; repo: string } | null>(null)
  const onApiError = (error: unknown) => { if (error instanceof ApiError && error.status === 401) { setSignedOut(true); void refreshUser(undefined, { revalidate: false }) } }
  const { data: repos, error: reposError, isLoading: reposLoading, mutate: refreshRepos } = useSWR(userId ? ['repos', userId] : null, getRepos, { shouldRetryOnError: false, onError: onApiError })
  const storedRepo = userId && repos?.find(repo => repo.repoUrl === savedSelection(userId))
  const activeRepo = selection?.userId === userId ? selection.repo : (storedRepo || repos?.[0])?.repoUrl || ''
  const repoInput = selection?.userId === userId ? selection.input : activeRepo
  const activeRecord = repos?.find(repo => repo.repoUrl === activeRepo)
  const { data: liveStatus, error: statusError, mutate: mutateStatus } = useSWR<IndexStatus, ApiError>(userId && activeRepo ? ['status', userId, activeRepo] : null, ([, , repo]: [string, string, string]) => getStatus(repo), {
    shouldRetryOnError: false, refreshInterval: data => data?.state === 'QUEUED' || data?.state === 'INDEXING' ? 2500 : 0, revalidateOnFocus: true, onError: onApiError,
    onSuccess: () => { void refreshRepos() },
  })
  const status = statusError?.status === 404 ? activeRecord && (activeRecord.status === 'READY' || activeRecord.status === 'FAILED') ? { state: activeRecord.status, done: activeRecord.chunkCount, total: activeRecord.chunkCount, message: activeRecord.status === 'READY' ? 'Saved index is ready.' : 'The saved index failed. Try indexing again.' } : undefined : liveStatus
  const historyKey = userId && activeRepo ? ['messages', userId, activeRepo] : null
  const { data: thread, error: historyError, isLoading: historyLoading, mutate: refreshHistory } = useSWR<ThreadItem[], ApiError>(historyKey, async ([, , repo]: [string, string, string]) => (await getMessages(repo)).map(item => ({ ...item, id: String(item.id), repoUrl: repo })), { shouldRetryOnError: false, onError: onApiError })
  const visibleThread = (thread || []).filter(item => !(hiddenMessages[`${userId}:${activeRepo}`] || []).includes(item.id))
  function chooseRepo(repo: string) { setRepoDrawerOpen(false); setSelection({ userId, repo, input: repo }); if (userId) rememberSelection(userId, repo); setRepoError(''); setDeleteError(''); setIndexRateLimited(false); setAskRateLimitedRepo(''); setQuestion(''); setAskError(null); setSelectedSource(null) }
  function selectInput() { const repo = normalizeRepo(repoInput); if (!repo) { setRepoError('Enter a valid public GitHub repository URL, like https://github.com/owner/repo.'); return null } chooseRepo(repo); return repo }
  async function handleIndex(event: FormEvent) {
    event.preventDefault(); const repo = selectInput(); if (!repo || !userId || (user && !user.unlimited && user.indexesLeft <= 0)) return
    setBusy(true)
    setIndexRateLimited(false)
    try { const result = await indexRepo(repo); await mutateCache(['status', userId, repo], result, { revalidate: false }); void refreshRepos(); void refreshUser() }
    catch (error) {
      onApiError(error)
      if (error instanceof ApiError && error.status === 429) {
        setIndexRateLimited(true)
        void refreshUser(current => current && !current.unlimited ? { ...current, indexesLeft: 0 } : current, { revalidate: false })
      }
      setRepoError(message(error))
    } finally { setBusy(false) }
  }
  async function handleDelete(repoUrl: string) {
    if (!userId || deletingRepo) return
    setDeletingRepo(repoUrl)
    setDeleteError('')
    try {
      await deleteRepo(repoUrl)
      const remaining = (repos || []).filter(item => item.repoUrl !== repoUrl)
      await mutateCache<IndexedRepo[]>(['repos', userId], remaining, { revalidate: false })
      await mutateCache(['messages', userId, repoUrl], undefined, { revalidate: false })
      await mutateCache(['status', userId, repoUrl], undefined, { revalidate: false })
      setHiddenMessages(current => {
        const key = `${userId}:${repoUrl}`
        if (!(key in current)) return current
        const { [key]: _removed, ...rest } = current
        return rest
      })
      if (savedSelection(userId) === repoUrl) {
        clearSelection(userId)
      }
      if (activeRepo === repoUrl) {
        const nextRepo = remaining[0]?.repoUrl || ''
        if (nextRepo) {
          rememberSelection(userId, nextRepo)
          setSelection({ userId, repo: nextRepo, input: nextRepo })
        } else {
          setSelection(null)
          setRepoDrawerOpen(false)
        }
        setQuestion('')
        setRepoError('')
      }
      setAskError(current => current?.repo === repoUrl ? null : current)
      setSelectedSource(current => current?.repo === repoUrl ? null : current)
    } catch (error) {
      onApiError(error)
      setDeleteError(message(error))
    } finally {
      setDeletingRepo('')
    }
  }
  async function handleAsk(event: FormEvent) {
    event.preventDefault(); const text = question.trim(); const repo = activeRepo; const currentUser = userId
    if (!repo || !currentUser || status?.state !== 'READY' || !thread || historyError || !text || text.length > 500 || askingRepo || (user && !user.unlimited && user.asksLeft <= 0)) return
    setPendingQuestion(text); setAskingRepo(repo); setAskError(null); setAskRateLimitedRepo('')
    try { const result = await askRepo(repo, text); setQuestion(current => current.trim() === text ? '' : current); await mutateCache<ThreadItem[]>(['messages', currentUser, repo], current => [...(current || []), { ...result, question: text, repoUrl: repo, id: crypto.randomUUID() }], { revalidate: false }); void mutateCache(['messages', currentUser, repo]); void refreshUser() }
    catch (error) {
      onApiError(error)
      if (error instanceof ApiError && error.status === 429) {
        setAskRateLimitedRepo(repo)
        void refreshUser(current => current && !current.unlimited ? { ...current, asksLeft: 0 } : current, { revalidate: false })
      }
      setAskError({ repo, text: message(error) })
      void mutateCache(['status', currentUser, repo])
    } finally { setAskingRepo('') }
  }
  async function handleLogout() {
    const previousUserId = userId
    setSignedOut(true)
    setSelection(null)
    setQuestion('')
    setAskError(null)
    setRepoError('')
    setDeleteError('')
    setDeletingRepo('')
    setIndexRateLimited(false)
    setAskRateLimitedRepo('')
    setUpgradeOpen(false)
    setSelectedSource(null)
    void refreshUser(undefined, { revalidate: false })
    if (previousUserId) {
      void mutateCache(
        key => Array.isArray(key) && (key[0] === 'repos' || key[0] === 'status' || key[0] === 'messages' || key[0] === 'admin-plans') && key[1] === previousUserId,
        undefined,
        { revalidate: false },
      )
    }
    try {
      await logout()
    } catch {
      // Keep the user signed out locally even if the backend request fails.
    }
    if (window.location.pathname !== '/' || window.location.search || window.location.hash) {
      window.location.replace('/')
    }
  }
  function newChat() { if (!activeRepo) return; setHiddenMessages(current => ({ ...current, [`${userId}:${activeRepo}`]: (thread || []).map(item => item.id) })); setQuestion(''); setAskError(null); setSelectedSource(null); setResetVersion(value => value + 1) }
  const sessionMessage = sessionError && !(sessionError instanceof ApiError && sessionError.status === 401) ? message(sessionError) : undefined
  const statusMessage = repoError || (statusError?.status === 404 ? activeRecord?.status === 'READY' || activeRecord?.status === 'FAILED' ? '' : activeRecord ? 'Live status is unavailable. Index again to restart.' : 'This repository has not been indexed yet.' : statusError?.message || '')
  const effectivePlan = user?.plan ?? (user?.unlimited ? 'ADMIN' : 'FREE')
  const isAdminRoute = route === '/admin'
  const isFree = !!user && effectivePlan === 'FREE'
  const repoPanel = <RepositoryPanel value={repoInput} onChange={value => setSelection({ userId, repo: activeRepo, input: value })} onIndex={handleIndex} onCheck={() => { const repo = selectInput(); if (repo && repo === activeRepo) void mutateStatus() }} busy={busy} status={status} statusError={statusMessage} indexRateLimited={isFree && (indexRateLimited || ((user?.indexesLeft ?? 0) <= 0 && !!repoError))} onUpgrade={isFree ? () => setUpgradeOpen(true) : undefined} authenticated={!!user} activeRepo={activeRepo} repos={repos} reposLoading={reposLoading} reposError={reposError ? message(reposError) : ''} onSelect={chooseRepo} onRetryRepos={() => void refreshRepos()} onDelete={handleDelete} deletingRepo={deletingRepo} deleteError={deleteError} activeRecord={activeRecord} indexQuota={user?.indexesLeft} unlimited={user?.unlimited} />
  return <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 260, damping: 24 }}><Shell user={user} onLogout={handleLogout} onNewChat={newChat} canNewChat={!!activeRepo && !!user && askingRepo !== activeRepo} onUpgrade={isFree ? () => setUpgradeOpen(true) : undefined} onNavigateAdmin={() => navigate('/admin')} onNavigateHome={() => navigate('/')} isAdminRoute={isAdminRoute}><main>{user && isAdminRoute ? <AdminPage user={user} onBack={() => navigate('/')} onApiError={onApiError} onPlansChanged={() => void refreshUser()} /> : <AnimatePresence mode="wait">{!user || !activeRepo ? <motion.div key="landing" className="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><div className="hero"><motion.div className="eyebrow" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .05 }}><span className="status-dot" /> YOUR CODEBASE, IN CONTEXT</motion.div><motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .12 }}>Understand any<br /><span>codebase.</span></motion.h1><motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .2 }}>Go from unfamiliar code to confident answers. Ask questions and follow every answer back to its source.</motion.p><motion.div className="landing-command" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .28 }}>{repoPanel}</motion.div>{sessionLoading && <p className="session-note" role="status">Checking your session…</p>}{sessionMessage && <p className="inline-error" role="alert">{sessionMessage} <button onClick={() => void refreshUser()}>Retry</button></p>}</div><div className="landing-bottom"><span>BUILT FOR THE CURIOUS</span><span>PUBLIC GITHUB REPOSITORIES</span></div></motion.div> : <motion.div key="workspace" className="workspace" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>{repoDrawerOpen && <button type="button" className="overlay-scrim repo-scrim" aria-label="Close repository control" onClick={() => setRepoDrawerOpen(false)} />}<aside className={`repo-column ${repoDrawerOpen ? 'repo-drawer-open' : ''}`}><div className="repo-drawer-header"><span>Repository control</span><button type="button" aria-label="Close repository control" onClick={() => setRepoDrawerOpen(false)}><X size={20} /></button></div>{repoPanel}</aside><Conversation pendingQuestion={pendingQuestion} resetVersion={resetVersion} onOpenRepo={() => setRepoDrawerOpen(true)} authenticated={!!user} sessionLoading={sessionLoading} sessionError={sessionMessage} ready={status?.state === 'READY' && !historyError && !!thread} question={question} setQuestion={setQuestion} submit={handleAsk} asking={askingRepo === activeRepo} thread={visibleThread} historyLoading={!!activeRepo && historyLoading} historyError={historyError ? message(historyError) : ''} onRetryHistory={() => void refreshHistory()} error={askError?.repo === activeRepo ? askError.text : ''} askRateLimited={isFree && askRateLimitedRepo === activeRepo} onUpgrade={isFree ? () => setUpgradeOpen(true) : undefined} activeRepo={activeRepo} asksLeft={user?.asksLeft ?? 0} unlimited={user?.unlimited} onSource={(source, repo) => setSelectedSource({ source, repo })} /><CitationInspector selection={selectedSource} onClose={() => setSelectedSource(null)} /></motion.div>}</AnimatePresence>}</main></Shell>{upgradeOpen && isFree && user && <UpgradeModal user={user} onClose={() => setUpgradeOpen(false)} />}</MotionConfig>
}
