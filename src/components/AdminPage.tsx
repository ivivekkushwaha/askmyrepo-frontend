import { AlertCircle, ArrowLeft, Check, LoaderCircle, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { getAdminPlans, grantProPlan, revokeProPlan } from '../api'
import type { User } from '../types'

const formatDate = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

const formatDateTime = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function AdminPage({ user, onBack, onApiError, onPlansChanged }: {
  user?: User
  onBack: () => void
  onApiError: (error: unknown) => void
  onPlansChanged: () => void
}) {
  const isAdmin = (user?.plan ?? (user?.unlimited ? 'ADMIN' : 'FREE')) === 'ADMIN'
  const { data, error, isLoading, mutate } = useSWR(
    isAdmin && user ? ['admin-plans', String(user.id)] : null,
    getAdminPlans,
    { shouldRetryOnError: false, onError: onApiError },
  )

  const [targetUser, setTargetUser] = useState('')
  const [days, setDays] = useState('')
  const [note, setNote] = useState('')
  const [grantBusy, setGrantBusy] = useState(false)
  const [grantError, setGrantError] = useState('')
  const [grantSuccess, setGrantSuccess] = useState('')

  const [confirmingRevoke, setConfirmingRevoke] = useState<string | null>(null)
  const [revokingUser, setRevokingUser] = useState('')
  const [revokeError, setRevokeError] = useState('')

  if (!user || !isAdmin) {
    return (
      <section className="admin-page">
        <div className="admin-card">
          <span className="overline">RESTRICTED</span>
          <h1>Admin access required</h1>
          <p className="admin-muted">Only accounts listed in <code>ADMIN_GITHUB_IDS</code> can manage plans.</p>
          <button type="button" className="admin-back" onClick={onBack}>
            <ArrowLeft size={16} /> Back to workspace
          </button>
        </div>
      </section>
    )
  }

  async function handleGrant(event: FormEvent) {
    event.preventDefault()
    const trimmedUser = targetUser.trim()
    if (!trimmedUser || grantBusy) return

    let parsedDays: number | undefined
    if (days.trim()) {
      parsedDays = Number(days.trim())
      if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365) {
        setGrantError('Days must be a whole number between 1 and 365.')
        return
      }
    }

    setGrantBusy(true)
    setGrantError('')
    setGrantSuccess('')
    try {
      const granted = await grantProPlan({
        user: trimmedUser,
        ...(parsedDays !== undefined ? { days: parsedDays } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      })
      setTargetUser('')
      setDays('')
      setNote('')
      setGrantSuccess(`Pro active for ${granted.login ? `@${granted.login}` : granted.userId} until ${formatDate(granted.expiresAt)}.`)
      await mutate()
      onPlansChanged()
    } catch (err) {
      onApiError(err)
      setGrantError(err instanceof Error ? err.message : 'Could not grant Pro plan.')
    } finally {
      setGrantBusy(false)
    }
  }

  async function handleRevoke(userId: string) {
    if (revokingUser) return
    setRevokingUser(userId)
    setRevokeError('')
    try {
      await revokeProPlan({ user: userId })
      await mutate()
      onPlansChanged()
    } catch (err) {
      onApiError(err)
      setRevokeError(err instanceof Error ? err.message : 'Could not revoke Pro plan.')
    } finally {
      setRevokingUser('')
      setConfirmingRevoke(null)
    }
  }

  return (
    <section className="admin-page" aria-labelledby="admin-title">
      <div className="admin-top">
        <div>
          <span className="overline">ADMIN CONSOLE</span>
          <h1 id="admin-title"><ShieldCheck size={22} /> Plan management</h1>
        </div>
        <button type="button" className="admin-back" onClick={onBack}>
          <ArrowLeft size={16} /> Back to workspace
        </button>
      </div>

      <div className="admin-grid">
        <form className="admin-card admin-form" onSubmit={handleGrant}>
          <div className="section-label">GRANT OR EXTEND PRO</div>
          <p className="admin-muted">Enter a GitHub username or numeric user ID. Active Pro users are extended from their current expiry.</p>
          <label htmlFor="grant-user">GitHub username or ID</label>
          <input
            id="grant-user"
            type="text"
            placeholder="octocat or 583231"
            value={targetUser}
            onChange={e => setTargetUser(e.target.value)}
            required
          />
          <div className="admin-row">
            <div>
              <label htmlFor="grant-days">Days (optional)</label>
              <input
                id="grant-days"
                type="number"
                min={1}
                max={365}
                placeholder={String(user.proDurationDays ?? 30)}
                value={days}
                onChange={e => setDays(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="grant-note">Note (optional)</label>
              <input
                id="grant-note"
                type="text"
                maxLength={300}
                placeholder="UPI ref or reason"
                value={note}
                onChange={e => setNote(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="admin-submit" disabled={grantBusy || !targetUser.trim()}>
            {grantBusy ? <><LoaderCircle size={15} className="spin" /> Granting Pro…</> : <><Sparkles size={15} /> Grant Pro</>}
          </button>
          {grantError && <div className="inline-error" role="alert"><AlertCircle size={15} /> {grantError}</div>}
          {grantSuccess && <div className="inline-success" role="status"><Check size={15} /> {grantSuccess}</div>}
        </form>

        <div className="admin-card">
          <div className="section-label">ACTIVE PRO USERS <span>{data?.activeProUsers.length ?? '–'}</span></div>
          {isLoading ? (
            <p className="admin-muted"><LoaderCircle size={14} className="spin" /> Loading plans…</p>
          ) : error ? (
            <div className="inline-error" role="alert"><AlertCircle size={15} /> {error instanceof Error ? error.message : 'Failed to load plans.'}</div>
          ) : !data?.activeProUsers.length ? (
            <p className="admin-muted">No active Pro users right now.</p>
          ) : (
            <div className="admin-list">
              {data.activeProUsers.map(item => (
                <div key={item.userId} className="admin-user-row">
                  <div className="admin-user-meta">
                    <strong>{item.login ? `@${item.login}` : item.userId}</strong>
                    <span>ID {item.userId} · expires {formatDate(item.expiresAt)} · {item.daysLeft}d left</span>
                  </div>
                  {revokingUser === item.userId ? (
                    <button type="button" className="repo-delete" disabled aria-label="Revoking"><LoaderCircle size={14} className="spin" /></button>
                  ) : confirmingRevoke === item.userId ? (
                    <div className="repo-confirm-group">
                      <button type="button" className="repo-confirm" onClick={() => void handleRevoke(item.userId)} aria-label={`Confirm revoke ${item.login || item.userId}`} title="Confirm revoke"><Check size={14} /></button>
                      <button type="button" className="repo-cancel" onClick={() => setConfirmingRevoke(null)} aria-label="Cancel revoke" title="Cancel"><X size={14} /></button>
                    </div>
                  ) : (
                    <button type="button" className="admin-revoke" onClick={() => setConfirmingRevoke(item.userId)} disabled={!!revokingUser}>
                      <Trash2 size={14} /> Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {revokeError && <div className="inline-error" role="alert"><AlertCircle size={15} /> {revokeError}</div>}
        </div>
      </div>

      <div className="admin-card admin-history">
        <div className="section-label">RECENT GRANT HISTORY <span>{data?.recentLogs.length ?? '–'}</span></div>
        {!data?.recentLogs.length ? (
          <p className="admin-muted">No grant or revoke events yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>User</th>
                  <th>Days</th>
                  <th>Source</th>
                  <th>By</th>
                  <th>Note</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {data.recentLogs.map(entry => (
                  <tr key={entry.id}>
                    <td><span className={`log-action ${entry.action === 'REVOKE' ? 'revoke' : 'grant'}`}>{entry.action}</span></td>
                    <td>{entry.login ? `@${entry.login} (${entry.userId})` : entry.userId}</td>
                    <td>{entry.days}</td>
                    <td>{entry.source}</td>
                    <td>{entry.grantedBy}</td>
                    <td>{entry.note || '–'}</td>
                    <td>{formatDateTime(entry.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
