import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../store'
import { BASE_W, applyFilterCss, type Cue, type TextSettings } from '../types'
import { toWebUrl } from '../lib/native'

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const easeOut = (t: number) => 1 - (1 - t) ** 3

type Anim = { opacity: number; scale: number; dy: number; text: string }

function cueAnim(cue: Cue, time: number, s: TextSettings): Anim {
  const life = (time - cue.start) * 1000
  const remain = (cue.end - time) * 1000
  const ain = clamp01(life / Math.max(40, s.animationMs))
  const aout = clamp01(remain / 120)
  const base: Anim = { opacity: 1, scale: 1, dy: 0, text: cue.text }
  switch (s.animation) {
    case 'none':
      return { ...base, opacity: aout }
    case 'pop':
      return { ...base, opacity: aout * clamp01(ain * 1.6), scale: 0.72 + 0.28 * easeOut(ain) }
    case 'slide':
      return { ...base, opacity: aout, dy: (1 - easeOut(ain)) * cue.size * 0.85 }
    case 'typewriter':
      return { ...base, opacity: aout, text: cue.text.slice(0, Math.ceil(cue.text.length * ain)) }
    case 'flash':
      return { ...base, opacity: aout * (0.72 + 0.28 * Math.abs(Math.cos(life / 42))) }
    case 'fade_previous':
      return { ...base, opacity: Math.min(ain, aout * Math.max(ain, remain / Math.max(120, s.animationMs))) }
    default:
      return { ...base, opacity: clamp01(Math.min(ain, aout)) * (cue.alpha0 + (1 - cue.alpha0) * ain) }
  }
}

export default function PreviewStage({ time, playing, onToggle }: { time: number; playing: boolean; onToggle: () => void }) {
  const segments = useApp((s) => s.segments)
  const settings = useApp((s) => s.settings)
  const track = useApp((s) => s.track)
  const cues = useApp((s) => s.cues)

  const outerRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [scale, setScale] = useState(0.2)
  const loadedFor = useRef<string>('')

  useEffect(() => {
    const el = outerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setScale(el.clientWidth / BASE_W))
    ro.observe(el)
    setScale(el.clientWidth / BASE_W)
    return () => ro.disconnect()
  }, [])

  const active = useMemo(() => {
    for (let i = segments.length - 1; i >= 0; i--) {
      const s = segments[i]
      if (time >= s.start - 0.001) return s
    }
    return segments[0] ?? null
  }, [segments, time])

  const src = active ? toWebUrl(active.clip.path) : ''

  useEffect(() => {
    const v = videoRef.current
    if (!v || !active) return
    if (loadedFor.current !== active.clip.path) {
      loadedFor.current = active.clip.path
      v.src = src
      v.load()
    }
  }, [active, src])

  useEffect(() => {
    const v = videoRef.current
    if (!v || !active) return
    const target = active.sourceStart + (time - active.start)
    if (Number.isFinite(target) && Math.abs(v.currentTime - target) > 0.28) {
      try {
        v.currentTime = Math.max(0, target)
      } catch {
        /* ignore */
      }
    }
    if (playing) {
      if (v.paused) void v.play().catch(() => {})
    } else if (!v.paused) {
      v.pause()
    }
  }, [active, time, playing])

  const cue = useMemo(() => {
    const list = cues()
    return list.find((c) => time >= c.start && time <= c.end) ?? null
  }, [cues, time])

  const anim = cue ? cueAnim(cue, time, settings) : null
  const filter = applyFilterCss(settings.filterPreset, settings.filterStrength)
  const hasVideo = segments.length > 0 && track !== null

  return (
    <div className="preview-wrap">
      <div className="stage-outer" ref={outerRef}>
        <div className="stage" style={{ transform: `scale(${scale})` }}>
          {hasVideo && active ? (
            <video
              ref={videoRef}
              playsInline
              muted
              preload="auto"
              style={{ filter }}
              onLoadedMetadata={() => {
                const v = videoRef.current
                if (!v || !active) return
                try {
                  v.currentTime = Math.max(0, active.sourceStart)
                } catch {
                  /* ignore */
                }
              }}
            />
          ) : (
            <div className="stage-empty">
              {track
                ? 'Добавьте видео во вкладке «Медиа»,\nчтобы увидеть превью'
                : 'Выберите трек и клипы,\nчтобы собрать вертикальное видео'}
            </div>
          )}
          {cue && anim && (
            <div
              className="cue"
              style={{
                left: cue.x,
                top: cue.y,
                fontSize: cue.size,
                fontFamily: `"${settings.font}", sans-serif`,
                fontWeight: 700,
                color: settings.color,
                opacity: anim.opacity,
                textShadow: settings.shadowEnabled
                  ? `${settings.shadowOffsetX}px ${settings.shadowOffsetY}px ${settings.shadowBlur}px ${hexAlpha(
                      settings.shadowColor,
                      1 - settings.shadowTransparency / 100,
                    )}`
                  : undefined,
                WebkitTextStroke: settings.outlineEnabled
                  ? `${settings.outlineWidth}px ${settings.outlineColor}`
                  : undefined,
                transform: `translate(-50%, -50%) translateY(${anim.dy}px) scale(${anim.scale})`,
              }}
            >
              {anim.text}
            </div>
          )}
          {!playing && hasVideo && (
            <div className="play-overlay" onClick={onToggle}>
              <div className="play-badge">▶</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function hexAlpha(hex: string, alpha: number) {
  const m = hex.replace('#', '')
  if (m.length !== 6) return hex
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0')
  return `#${m}${a}`
}
