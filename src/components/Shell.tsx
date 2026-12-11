import { Code2, Github, LogOut, Plus, ShieldCheck, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import type { User } from '../types'
import { apiUrl } from '../api'

function daysUntil(iso: string | null): number | null {
  if (!iso) return null
  const diff = new Date(iso).getTime() - Date.now()
  if (Number.isNaN(diff)) return null
  return Math.max(0, Math.ceil(diff / 86_400_000))
}

function shortDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function Shell({ children, user, onLogout, onNewChat, canNewChat, onUpgrade, onNavigateAdmin, onNavigateHome, isAdminRoute }: {
  children: ReactNode
  user?: User
  onLogout: () => void
  onNewChat: () => void
  canNewChat: boolean
  onUpgrade?: () => void
  onNavigateAdmin?: () => void
  onNavigateHome?: () => void
  isAdminRoute?: boolean
}) {
  const plan = user?.plan ?? (user?.unlimited ? 'ADMIN' : 'FREE')
  const unlimited = plan === 'ADMIN' || !!user?.unlimited
  const asksLeft = typeof user?.asksLeft === 'number' ? user.asksLeft : 0
  const indexesLeft = typeof user?.indexesLeft === 'number' ? user.indexesLeft : 0
  const asksLimit = typeof user?.asksLimit === 'number' ? user.asksLimit : undefined
  const indexesLimit = typeof user?.indexesLimit === 'number' ? user.indexesLimit : undefined
  const proDaysLeft = plan === 'PRO' ? daysUntil(user?.planExpiresAt ?? null) : null
  const proUntil = plan === 'PRO' ? shortDate(user?.planExpiresAt ?? null) : ''
  const expiringSoon = proDaysLeft !== null && proDaysLeft <= 3

  return (
    <div className="app-shell">
      <div className="background-layer" aria-hidden="true" />
      <header className="topbar">
        <a
          className="brand"
          href="/"
          onClick={event => {
            if (onNavigateHome) {
              event.preventDefault()
              onNavigateHome()
            }
          }}
        >
          <span className="logo-mark"><Code2 size={19} /></span>
          <span>AskMyRepo<span className="brand-dot">.</span></span>
        </a>
        <div className="top-actions">
          {user && (
            <div className="plan-status">
              <span className={`plan-badge plan-${plan.toLowerCase()}`}>{plan}</span>
              {unlimited ? (
                <div className="quotas" aria-label="Unlimited asks and unlimited indexes">
                  <span><b>Unlimited</b> asks</span>
                  <span className="quota-separator">·</span>
                  <span><b>Unlimited</b> indexes</span>
                </div>
              ) : (
                <div
                  className="quotas"
                  aria-label={
                    asksLimit !== undefined && indexesLimit !== undefined
                      ? `${asksLeft} of ${asksLimit} asks left today and ${indexesLeft} of ${indexesLimit} indexes left today`
                      : `${asksLeft} asks left today and ${indexesLeft} indexes left today`
                  }
                >
                  <span><b>{asksLeft}</b>{asksLimit !== undefined ? ` / ${asksLimit}` : ''} asks left today</span>
                  <span className="quota-separator">·</span>
                  <span><b>{indexesLeft}</b>{indexesLimit !== undefined ? ` / ${indexesLimit}` : ''} indexes left today</span>
                </div>
              )}
              {plan === 'PRO' && proUntil && (
                <span className={`quota-expiry ${expiringSoon ? 'expiring' : ''}`}>
                  Pro until {proUntil}{expiringSoon ? ` (${proDaysLeft}d left)` : ''}
                </span>
              )}
              {plan === 'FREE' && onUpgrade && (
                <button type="button" className="upgrade-trigger" onClick={onUpgrade}>
                  <Sparkles size={13} /> <span>Upgrade to Pro</span>
                </button>
              )}
              {plan === 'ADMIN' && onNavigateAdmin && onNavigateHome && (
                <button
                  type="button"
                  className="admin-nav"
                  onClick={isAdminRoute ? onNavigateHome : onNavigateAdmin}
                >
                  <ShieldCheck size={14} /> <span>{isAdminRoute ? 'Workspace' : 'Admin'}</span>
                </button>
              )}
            </div>
          )}
          {!isAdminRoute && (
            <button className="new-chat" onClick={onNewChat} disabled={!canNewChat} aria-label="New chat">
              <Plus size={16} /> <span>New chat</span>
            </button>
          )}
          {user ? (
            <div className="user-menu">
              <img src={user.avatar} alt="" />
              <span>{user.login}</span>
              <button onClick={onLogout} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
            </div>
          ) : (
            <a className="signin" href={apiUrl('/oauth2/authorization/github')}>
              <Github size={17} /><span>Sign in with GitHub</span>
            </a>
          )}
        </div>
      </header>
      {children}
      <footer className="app-footer">
        <nav className="app-footer-links" aria-label="Site links">
          <a href="/about.html">About</a>
          <a href="/faq.html">FAQ</a>
          <a href="https://github.com/ivivekkushwaha/askmyrepo-frontend" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href="https://github.com/ivivekkushwaha/askmyrepo" target="_blank" rel="noopener noreferrer">Backend</a>
        </nav>
      </footer>
    </div>
  )
}
