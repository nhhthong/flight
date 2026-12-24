import { Component, Suspense, useEffect, useRef, useState } from 'react'

let gl
/** True when the browser can draw WebGL 2. Asked once. */
export function hasGL() {
  if (gl === undefined) {
    try {
      const c = document.createElement('canvas').getContext('webgl2')
      gl = !!c
      c?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      gl = false
    }
  }
  return gl
}

class Guard extends Component {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  render() {
    return this.state.broken ? this.props.fallback : this.props.children
  }
}

/**
 * Holds a lazily loaded 3D scene. It mounts when the reader is a screen away and passes `live`,
 * true only while on screen, so that a scene out of sight costs nothing. `fallback` stands in while
 * the scene loads, and for good where WebGL is missing or the chunk fails.
 */
export function Stage({ children, fallback = null, className = '', label }) {
  const ref = useRef(null)
  const [near, setNear] = useState(false)
  const [live, setLive] = useState(false)
  useEffect(() => {
    if (!hasGL()) return
    const a = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '100% 0px' })
    const b = new IntersectionObserver(([e]) => setLive(e.isIntersecting))
    a.observe(ref.current)
    b.observe(ref.current)
    return () => {
      a.disconnect()
      b.disconnect()
    }
  }, [])
  return (
    <div ref={ref} className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      {near ? (
        <Guard fallback={fallback}>
          <Suspense fallback={fallback}>{children(live)}</Suspense>
        </Guard>
      ) : (
        fallback
      )}
    </div>
  )
}
