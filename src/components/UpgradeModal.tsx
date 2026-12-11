import { ArrowUpRight, Check, Copy, Mail, MessageCircle, Smartphone, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { User } from '../types'

function parseWhatsappNumber(raw?: string): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  return /^\d{7,15}$/.test(trimmed) ? trimmed : null
}

function parseEmail(raw?: string): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : null
}

function parseUpiId(raw?: string): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  return /^[^\s@]+@[^\s@]+$/.test(trimmed) ? trimmed : null
}

export function UpgradeModal({ user, onClose }: { user: User; onClose: () => void }) {
  const login = user?.login || ''
  const freeAsks = user?.freeAsksLimit ?? user?.asksLimit ?? 15
  const freeIndexes = user?.freeIndexesLimit ?? user?.indexesLimit ?? 5
  const proAsks = user?.proAsksLimit ?? 50
  const proIndexes = user?.proIndexesLimit ?? 10
  const proPriceInr = user?.proPriceInr ?? 100
  const proDurationDays = user?.proDurationDays ?? 30

  const whatsapp = parseWhatsappNumber(import.meta.env.VITE_CONTACT_WHATSAPP)
  const email = parseEmail(import.meta.env.VITE_CONTACT_EMAIL)
  const upiId = parseUpiId(import.meta.env.VITE_UPI_ID)
  const upiName = (import.meta.env.VITE_UPI_NAME || '').trim() || 'AskMyRepo'
  const hasAnyContact = !!(whatsapp || email || upiId)

  const messageText = `Hi, I want AskMyRepo Pro (Rs ${proPriceInr}/month). My GitHub username is ${login}.`
  const whatsappUrl = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(messageText)}` : null
  const emailUrl = email
    ? `mailto:${email}?subject=${encodeURIComponent('AskMyRepo Pro request')}&body=${encodeURIComponent(messageText)}`
    : null
  const upiUrl = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&am=${proPriceInr}&cu=INR&tn=${encodeURIComponent(`AskMyRepo Pro - ${login}`)}`
    : null

  const [copiedField, setCopiedField] = useState<'username' | 'upi' | null>(null)
  const copyTimer = useRef<number | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const missing: string[] = []
    if (!whatsapp) missing.push('VITE_CONTACT_WHATSAPP')
    if (!email) missing.push('VITE_CONTACT_EMAIL')
    if (!upiId) missing.push('VITE_UPI_ID')
    if (!(import.meta.env.VITE_UPI_NAME || '').trim()) missing.push('VITE_UPI_NAME')
    if (missing.length > 0) {
      console.warn(`UpgradeModal: missing optional env variable(s): ${missing.join(', ')}`)
    }
  }, [whatsapp, email, upiId])

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeRef.current?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
      previousFocus?.focus()
    }
  }, [onClose])

  async function copyValue(value: string, field: 'username' | 'upi') {
    if (!value) return
    try {
      await navigator.clipboard?.writeText(value)
      setCopiedField(field)
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopiedField(null), 2000)
    } catch {
      /* Clipboard access can be unavailable in restricted contexts. */
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <section className="upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="upgrade-title">
        <div className="modal-header">
          <div>
            <span className="overline">ASKMYREPO PRO</span>
            <h2 id="upgrade-title">Upgrade to Pro<span className="brand-dot">.</span></h2>
          </div>
          <button ref={closeRef} type="button" className="modal-close" onClick={onClose} aria-label="Close upgrade dialog">
            <X size={18} />
          </button>
        </div>

        <div className="plan-grid">
          <div className="plan-card">
            <div className="plan-card-head">
              <span className="plan-badge plan-free">FREE</span>
              <span className="plan-price">₹0</span>
            </div>
            <ul>
              <li><Check size={14} /> {freeAsks} asks per day</li>
              <li><Check size={14} /> {freeIndexes} repo indexes per day</li>
              <li><Check size={14} /> Public GitHub repositories</li>
            </ul>
          </div>

          <div className="plan-card plan-card-pro">
            <div className="plan-card-head">
              <span className="plan-badge plan-pro"><Sparkles size={11} /> PRO</span>
              <span className="plan-price">₹{proPriceInr}<span>/month</span></span>
            </div>
            <ul>
              <li><Check size={14} /> {proAsks} asks per day</li>
              <li><Check size={14} /> {proIndexes} repo indexes per day</li>
              <li><Check size={14} /> Active for {proDurationDays} days</li>
            </ul>
          </div>
        </div>

        {hasAnyContact && (
          <>
            <div className="upgrade-note">
              <p className="upgrade-lead">Payments are handled manually for now.</p>
              <ol className="upgrade-steps">
                <li>Message me with your GitHub username.</li>
                <li>Pay ₹{proPriceInr} by UPI.</li>
                <li>Send me the payment screenshot or UTR number.</li>
                <li>I activate Pro for {proDurationDays} days, usually within a day.</li>
              </ol>

              <div className="copy-rows">
                <div className="username-copy-wrap">
                  <span className="overline">YOUR GITHUB USERNAME</span>
                  <div className="username-copy-box">
                    <code>{login}</code>
                    <button type="button" className="copy-handle-btn" onClick={() => void copyValue(login, 'username')} aria-label="Copy GitHub username">
                      {copiedField === 'username' ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
                    </button>
                  </div>
                </div>

                {upiId && (
                  <div className="username-copy-wrap">
                    <span className="overline">UPI ID</span>
                    <div className="username-copy-box">
                      <code>{upiId}</code>
                      <button type="button" className="copy-handle-btn" onClick={() => void copyValue(upiId, 'upi')} aria-label="Copy UPI ID">
                        {copiedField === 'upi' ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="modal-actions">
              {upiUrl && (
                <a className="upi-button" href={upiUrl}>
                  <Smartphone size={15} />
                  <span>Pay ₹{proPriceInr} with UPI</span>
                </a>
              )}
              {emailUrl && (
                <a className="secondary-button" href={emailUrl}>
                  <Mail size={15} />
                  <span>Email me</span>
                </a>
              )}
              {whatsappUrl && (
                <a className="contact-button" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={15} />
                  <span>Chat on WhatsApp</span>
                  <ArrowUpRight size={15} />
                </a>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
