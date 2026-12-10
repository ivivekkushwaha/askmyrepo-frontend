import { useRef, type ButtonHTMLAttributes, type ReactNode, type PointerEvent } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; as?: 'button' }
export function SpotlightCard({ children, className = '', as: _as, ...props }: Props) {
  const frame = useRef<number | null>(null)
  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== 'mouse' || frame.current !== null) return
    const element = event.currentTarget
    const x = event.clientX; const y = event.clientY
    frame.current = requestAnimationFrame(() => { const rect = element.getBoundingClientRect(); element.style.setProperty('--mouse-x', `${x - rect.left}px`); element.style.setProperty('--mouse-y', `${y - rect.top}px`); frame.current = null })
  }
  function onPointerLeave() { if (frame.current !== null) cancelAnimationFrame(frame.current); frame.current = null }
  return <button {...props} className={`spotlight-card ${className}`} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>{children}</button>
}
