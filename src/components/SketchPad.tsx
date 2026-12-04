import React, { useCallback, useEffect, useRef, useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'

// A small, from-scratch freehand pen: draw on the canvas, then drag the
// smoothness slider to see the same stroke smoothed live. At 0 the stroke is
// drawn exactly as captured. A ring previews the pen tip under the pointer.
// (Built for this site to show the idea; it shares no code with Alined.)

type Pt = { x: number; y: number }

const MAX_STROKES = 40
const PEN_WIDTH = 3

// Drop points closer than `min` px: raw pointer input is jittery and dense.
function resample(points: Pt[], min = 2.5): Pt[] {
  if (points.length < 3) return points
  const out = [points[0]]
  for (const p of points) {
    const q = out[out.length - 1]
    if (Math.hypot(p.x - q.x, p.y - q.y) >= min) out.push(p)
  }
  const last = points[points.length - 1]
  if (out[out.length - 1] !== last) out.push(last)
  return out
}

// Repeated neighbour averaging (endpoints fixed). More passes = smoother.
// Eased so the whole slider range does something: low values clean up hand
// jitter, high values round the stroke into broad curves.
function smooth(points: Pt[], amount: number): Pt[] {
  const passes = Math.round(Math.pow(amount / 100, 1.4) * 30)
  if (passes === 0 || points.length < 3) return points
  let cur = points
  for (let k = 0; k < passes; k++) {
    const next = [cur[0]]
    for (let i = 1; i < cur.length - 1; i++) {
      next.push({ x: (cur[i - 1].x + 2 * cur[i].x + cur[i + 1].x) / 4, y: (cur[i - 1].y + 2 * cur[i].y + cur[i + 1].y) / 4 })
    }
    next.push(cur[cur.length - 1])
    cur = next
  }
  return cur
}

function tracePolyline(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
}

// Quadratic curves through the midpoints: continuous, no corners
function traceCurve(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  if (pts.length < 3) { for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y); return }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my)
  }
  const last = pts[pts.length - 1]
  ctx.lineTo(last.x, last.y)
}

const SketchPad = ({ accent = '#a855f7', height = 170 }: { accent?: string; height?: number }) => {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Pt[][]>([])
  const drawing = useRef<Pt[] | null>(null)
  const pointer = useRef<Pt | null>(null)
  const size = useRef({ w: 0, h: height })
  const [amount, setAmount] = useState(55)
  const [hasInk, setHasInk] = useState(false)
  const amountRef = useRef(amount)
  amountRef.current = amount

  const render = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const { w, h } = size.current
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    // dot grid, like a sketching app's paper
    ctx.fillStyle = 'rgba(255,255,255,0.07)'
    for (let x = 12; x < w; x += 18) for (let y = 12; y < h; y += 18) ctx.fillRect(x, y, 1.2, 1.2)

    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const all = drawing.current ? [...strokes.current, drawing.current] : strokes.current
    for (const raw of all) {
      if (raw.length < 2) {
        if (raw.length === 1) { ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(raw[0].x, raw[0].y, PEN_WIDTH / 2, 0, Math.PI * 2); ctx.fill() }
        continue
      }
      const pts = resample(raw)
      const a = amountRef.current
      if (a > 0) {
        // the stroke as captured, faint, so the effect of smoothing is visible
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'
        ctx.lineWidth = 1
        ctx.setLineDash([3, 4])
        tracePolyline(ctx, pts)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.strokeStyle = accent
        ctx.lineWidth = PEN_WIDTH
        ctx.shadowColor = accent
        ctx.shadowBlur = 8
        traceCurve(ctx, smooth(pts, a))
        ctx.stroke()
        ctx.shadowBlur = 0
      } else {
        // smoothness 0: exactly what the pointer drew
        ctx.strokeStyle = accent
        ctx.lineWidth = PEN_WIDTH
        tracePolyline(ctx, pts)
        ctx.stroke()
      }
    }

    // pen-tip preview that follows the pointer
    if (pointer.current) {
      ctx.strokeStyle = accent
      ctx.globalAlpha = drawing.current ? 0.9 : 0.55
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(pointer.current.x, pointer.current.y, 7, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }, [accent])

  // Size the canvas to its box (and keep it crisp on high-DPI screens)
  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current
    if (!wrap || !canvas) return
    const fit = () => {
      const w = wrap.clientWidth
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      size.current = { w, h: height }
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${height}px`
      render()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [height, render])

  useEffect(() => { render() }, [amount, render])

  const at = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  return (
    <div className="select-none" data-no-tour-scroll>
      <div ref={wrapRef} className="relative rounded-2xl overflow-hidden border border-white/10 bg-black/60">
        <canvas
          ref={canvasRef}
          className="block"
          style={{ touchAction: 'none' }}
          aria-label="Sketch pad: draw a line with your mouse or finger"
          onPointerDown={(e) => {
            e.stopPropagation()
            e.currentTarget.setPointerCapture(e.pointerId)
            drawing.current = [at(e)]
            pointer.current = at(e)
            render()
          }}
          onPointerMove={(e) => {
            const p = at(e)
            pointer.current = p
            if (drawing.current) {
              // coalesced events give the full-resolution path on fast moves
              const evs = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? []
              if (evs.length) {
                const r = e.currentTarget.getBoundingClientRect()
                for (const ce of evs) drawing.current.push({ x: ce.clientX - r.left, y: ce.clientY - r.top })
              } else drawing.current.push(p)
            }
            render()
          }}
          onPointerUp={() => {
            if (drawing.current) {
              strokes.current = [...strokes.current, drawing.current].slice(-MAX_STROKES)
              drawing.current = null
              setHasInk(true)
            }
            render()
          }}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !drawing.current) { pointer.current = null; render() } }}
          onPointerCancel={() => { drawing.current = null; render() }}
        />
        {!hasInk && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-[13px] text-white/40">
            Draw a line here
          </p>
        )}
      </div>

      <div className="flex items-center gap-3 mt-3">
        <label className="flex-1 flex items-center gap-3 text-[12px] text-white/60">
          <span className="shrink-0">Smoothness</span>
          <input
            type="range" min={0} max={100} step={1}
            value={amount}
            onChange={(e) => setAmount(+e.target.value)}
            className="flex-1 min-w-0"
            style={{ accentColor: accent }}
            aria-label="Stroke smoothness"
          />
          <span className="w-7 text-right tabular-nums text-white/80">{amount}</span>
        </label>
        <button
          onClick={() => { strokes.current = strokes.current.slice(0, -1); setHasInk(strokes.current.length > 0); render() }}
          title="Undo last stroke"
          className="p-2 rounded-full border border-white/10 text-white/60 hover:text-white hover:border-white/30 transition-colors"
        >
          <RotateCcw size={14} />
        </button>
        <button
          onClick={() => { strokes.current = []; setHasInk(false); render() }}
          title="Clear"
          className="p-2 rounded-full border border-white/10 text-white/60 hover:text-white hover:border-white/30 transition-colors"
        >
          <Trash2 size={14} />
        </button>
      </div>
      <p className="text-[11px] text-white/35 mt-2">
        A small from-scratch version of a freehand pen with adjustable smoothing. The dashed line is the raw stroke.
      </p>
    </div>
  )
}

export default SketchPad
