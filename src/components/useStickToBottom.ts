import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export function useStickToBottom(asking: boolean, messageCount: number, resetKey: string) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const nearBottom = useRef(true)
  const previous = useRef({ asking, messageCount })
  const [showJump, setShowJump] = useState(false)

  const scrollTo = useCallback((target: HTMLElement | null, bottom = false) => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const top = bottom ? scroller.scrollHeight : target ? scroller.scrollTop + target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 20 : 0
    scroller.scrollTo({ top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }, [])

  useEffect(() => {
    const root = scrollerRef.current
    const sentinel = sentinelRef.current
    if (!root || !sentinel) return
    const observer = new IntersectionObserver(([entry]) => {
      nearBottom.current = entry.isIntersecting
      setShowJump(!entry.isIntersecting)
    }, { root, rootMargin: '0px 0px 80px 0px', threshold: 0 })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'instant' })
    nearBottom.current = true
    previous.current = { asking, messageCount }
  // A reset is a distinct event, not a reaction to message updates.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey])

  useLayoutEffect(() => {
    const was = previous.current
    if (!was.asking && asking && nearBottom.current) scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: 'instant' })
    if (was.asking && messageCount > was.messageCount && nearBottom.current) {
      scrollTo(scrollerRef.current?.querySelector<HTMLElement>('.thread-item:last-child .answer-message') ?? null)
    }
    previous.current = { asking, messageCount }
  }, [asking, messageCount, scrollTo])

  return { scrollerRef, sentinelRef, showJump, jumpToLatest: () => scrollTo(null, true) }
}
