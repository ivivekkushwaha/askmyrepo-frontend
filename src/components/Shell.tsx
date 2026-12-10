import { Code2, Github, LogOut, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import type { User } from '../types'
import { apiUrl } from '../api'

export function Shell({ children, user, onLogout, onNewChat, canNewChat }: { children: ReactNode; user?: User; onLogout: () => void; onNewChat: () => void; canNewChat: boolean }) {
  return <div className="app-shell"><div className="background-layer" aria-hidden="true" /><header className="topbar"><a className="brand" href="/"><span className="logo-mark"><Code2 size={19} /></span><span>askmyrepo<span className="brand-dot">.</span></span></a><div className="top-actions">{user && <div className="quotas" aria-label={`${user.asksLeft} asks left and ${user.indexesLeft} indexes left`}><span><b>{user.asksLeft}</b> asks left</span><span className="quota-separator">·</span><span><b>{user.indexesLeft}</b> indexes left</span></div>}<button className="new-chat" onClick={onNewChat} disabled={!canNewChat} aria-label="New chat"><Plus size={16} /> <span>New chat</span></button>{user ? <div className="user-menu"><img src={user.avatar} alt="" /><span>{user.login}</span><button onClick={onLogout} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button></div> : <a className="signin" href={apiUrl('/oauth2/authorization/github')}><Github size={17} /><span>Sign in with GitHub</span></a>}</div></header>{children}</div>
}
