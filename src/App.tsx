import { useRef, useState, useCallback, useEffect } from 'react'
import { useAnimate, type AnimationPlaybackControlsWithThen } from 'motion/react'
import './App.css'

// Mimics animation-motion driver pattern
function useMotionAnimation() {
  const [scope, animate] = useAnimate()
  const lastStyleRef = useRef<Record<string, unknown> | null>(null)
  const controlsRef = useRef<AnimationPlaybackControlsWithThen | null>(null)

  const animateTo = useCallback(
    (nextStyle: Record<string, unknown>, options?: { type?: string; damping?: number; stiffness?: number }) => {
      if (!scope.current) return

      // Get diff like animation-motion driver does
      const diff = getDiff(lastStyleRef.current, nextStyle)

      if (diff) {
        controlsRef.current = animate(scope.current, diff, {
          type: 'spring',
          damping: options?.damping ?? 20,
          stiffness: options?.stiffness ?? 200,
          ...options,
        })
      }

      lastStyleRef.current = nextStyle
    },
    [animate, scope]
  )

  return { scope, animateTo }
}

function getDiff<T extends Record<string, unknown>>(
  previous: T | null,
  next: T
): Record<string, unknown> | null {
  if (!previous) {
    return next
  }

  let diff: Record<string, unknown> | null = null
  for (const key in next) {
    if (next[key] !== previous[key]) {
      diff ||= {}
      diff[key] = next[key]
    }
  }
  return diff
}

// CPU load simulator
function useCPULoad(loadLevel: number) {
  useEffect(() => {
    if (loadLevel === 0) return

    let running = true

    const blockMainThread = () => {
      if (!running) return

      // Block main thread based on load level
      // loadLevel 1 = ~50%, 2 = ~100%, 3 = ~150%, 4 = ~200%
      const blockDuration = loadLevel * 8 // ms to block
      const start = performance.now()

      while (performance.now() - start < blockDuration) {
        // Busy loop
        Math.random() * Math.random()
      }

      // Schedule next block
      requestAnimationFrame(blockMainThread)
    }

    requestAnimationFrame(blockMainThread)

    return () => {
      running = false
    }
  }, [loadLevel])
}

interface CircleProps {
  index: number
  onHover: (index: number, x: number, y: number) => void
  onLeave: () => void
}

function Circle({ index, onHover, onLeave }: CircleProps) {
  const { scope, animateTo } = useMotionAnimation()
  const [hovered, setHovered] = useState(false)
  const circleRef = useRef<HTMLDivElement>(null)

  const handleMouseEnter = () => {
    setHovered(true)

    if (circleRef.current) {
      const rect = circleRef.current.getBoundingClientRect()
      onHover(index, rect.left + rect.width / 2, rect.top - 30)
    }

    // Animate multiple properties like tamagui does
    animateTo({
      scale: 1.3,
      backgroundColor: `hsl(${index * 36}, 80%, 60%)`,
      borderRadius: '8px',
    })
  }

  const handleMouseLeave = () => {
    setHovered(false)
    onLeave()

    animateTo({
      scale: 1,
      backgroundColor: `hsl(${index * 36}, 70%, 50%)`,
      borderRadius: '50%',
    })
  }

  return (
    <div
      ref={(el) => {
        circleRef.current = el
        // @ts-expect-error - scope assignment
        scope.current = el
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        width: 60,
        height: 60,
        borderRadius: '50%',
        backgroundColor: `hsl(${index * 36}, 70%, 50%)`,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        fontWeight: 'bold',
        fontSize: 14,
        userSelect: 'none',
      }}
    >
      {index + 1}
    </div>
  )
}

function FloatingIndicator({ x, y, visible }: { x: number; y: number; visible: boolean }) {
  const { scope, animateTo } = useMotionAnimation()
  const lastVisible = useRef(visible)
  const lastPos = useRef({ x, y })

  useEffect(() => {
    // This mimics rapid animation updates like in tamagui
    // When you quickly move mouse over circles, this fires many times
    if (visible) {
      animateTo({
        opacity: 1,
        x: x,
        y: y,
        scale: 1,
      })
    } else if (lastVisible.current) {
      animateTo({
        opacity: 0,
        scale: 0.5,
      })
    }

    lastVisible.current = visible
    lastPos.current = { x, y }
  }, [visible, x, y, animateTo])

  return (
    <div
      ref={scope}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: 24,
        height: 24,
        borderRadius: '50%',
        backgroundColor: '#ff4444',
        boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
        pointerEvents: 'none',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: 0,
      }}
    >
      <span style={{ color: 'white', fontSize: 12, fontWeight: 'bold' }}>×</span>
    </div>
  )
}

function App() {
  const [cpuLoad, setCPULoad] = useState(0)
  const [indicatorPos, setIndicatorPos] = useState({ x: 0, y: 0, visible: false, index: -1 })

  useCPULoad(cpuLoad)

  const handleCircleHover = useCallback((index: number, x: number, y: number) => {
    setIndicatorPos({ x: x - 12, y: y - 12, visible: true, index })
  }, [])

  const handleCircleLeave = useCallback(() => {
    setIndicatorPos(prev => ({ ...prev, visible: false }))
  }, [])

  return (
    <div style={{ padding: 40, fontFamily: 'system-ui, sans-serif' }}>
      <h1>Motion Animation Bug Reproduction</h1>

      <div style={{ marginBottom: 30 }}>
        <h2>CPU Load Control</h2>
        <p style={{ color: '#666', marginBottom: 10 }}>
          Increase CPU load to see animation "jumping" instead of smooth interpolation.
          Try quickly moving mouse over circles with high CPU load.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={() => setCPULoad(l => Math.max(0, l - 1))}
            style={{ padding: '8px 16px', fontSize: 18 }}
          >
            −
          </button>
          <div style={{
            padding: '8px 20px',
            backgroundColor: cpuLoad === 0 ? '#e0e0e0' : `hsl(${120 - cpuLoad * 30}, 70%, 50%)`,
            borderRadius: 4,
            minWidth: 120,
            textAlign: 'center',
            fontWeight: 'bold',
            color: cpuLoad > 2 ? 'white' : 'black',
          }}>
            {cpuLoad === 0 ? 'Off' : `Load: ${cpuLoad * 50}%`}
          </div>
          <button
            onClick={() => setCPULoad(l => Math.min(4, l + 1))}
            style={{ padding: '8px 16px', fontSize: 18 }}
          >
            +
          </button>
        </div>
      </div>

      <div style={{ marginBottom: 30 }}>
        <h2>Hover Circles Quickly</h2>
        <p style={{ color: '#666', marginBottom: 10 }}>
          The red × indicator should smoothly follow your mouse. With CPU load, it may "jump" to positions.
        </p>
        <div style={{
          display: 'flex',
          gap: 15,
          padding: 20,
          backgroundColor: '#f5f5f5',
          borderRadius: 8,
        }}>
          {Array.from({ length: 10 }, (_, i) => (
            <Circle
              key={i}
              index={i}
              onHover={handleCircleHover}
              onLeave={handleCircleLeave}
            />
          ))}
        </div>
      </div>

      <FloatingIndicator
        x={indicatorPos.x}
        y={indicatorPos.y}
        visible={indicatorPos.visible}
      />

      <div style={{ marginTop: 30, padding: 20, backgroundColor: '#fff3cd', borderRadius: 8 }}>
        <h3>Bug Description</h3>
        <p>
          When the main thread is busy (CPU load &gt; 0) and you quickly move your mouse over the circles:
        </p>
        <ul style={{ marginTop: 10 }}>
          <li>The red × indicator should smoothly animate to each circle position</li>
          <li>Instead, it "jumps" directly to positions, skipping the animation</li>
          <li>This happens because motion triggers new animations faster than one frame</li>
          <li>The animation doesn't smoothly continue from current position</li>
        </ul>
      </div>

      <div style={{ marginTop: 20, color: '#666', fontSize: 12 }}>
        <p>This reproduces the issue seen on tamagui.dev when using the motion animation driver.</p>
        <p>Pattern used: Similar to @tamagui/animations-motion's useAnimate + getDiff approach.</p>
      </div>
    </div>
  )
}

export default App
