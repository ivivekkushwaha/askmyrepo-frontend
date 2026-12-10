import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Highlight, themes, type Language } from 'prism-react-renderer'

export default function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => { if (!copied) return; const timeout = window.setTimeout(() => setCopied(false), 1500); return () => window.clearTimeout(timeout) }, [copied])
  async function copy() { try { await navigator.clipboard.writeText(code); setCopied(true) } catch { setCopied(false) } }
  return <div className="code-block"><div className="code-header"><span>{language}</span><button type="button" onClick={() => void copy()} aria-label={copied ? 'Copied code' : 'Copy code'}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy'}</button><span className="sr-only" aria-live="polite">{copied ? 'Code copied' : ''}</span></div><Highlight theme={themes.vsDark} code={code} language={language as Language}>{({ className, style, tokens, getLineProps, getTokenProps }) => <pre className={className} style={style}>{tokens.map((line, i) => <div key={i} {...getLineProps({ line })}>{line.map((token, key) => <span key={key} {...getTokenProps({ token })} />)}</div>)}</pre>}</Highlight></div>
}
