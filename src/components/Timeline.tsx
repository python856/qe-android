import { useMemo } from 'react'
import { useApp } from '../store'

const fmt = (t: number) => {
  const s = Math.max(0, t)
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  const cs = Math.floor((s - Math.floor(s)) * 10)
  return `${m}:${String(sec).padStart(2, '0')}.${cs}`
}

export default function Timeline({
  time,
  playing,
  onToggle,
  onSeek,
}: {
  time: number
  playing: boolean
  onToggle: () => void
  onSeek: (t: number) => void
}) {
  const segments = useApp((s) => s.segments)
  const beats = useApp((s) => s.beats)
  const track = useApp((s) => s.track)
  const duration = track ? track.durationMs / 1000 : 0
  const sheet = useApp((s) => s.sheet)
  const setSheet = useApp((s) => s.setSheet)

  const total = useMemo(() => {
    if (!segments.length) return duration || 1
    const last = segments[segments.length - 1]
    return Math.max(0.1, last.start + last.duration)
  }, [segments, duration])

  const pct = (t: number) => `${Math.max(0, Math.min(100, (t / total) * 100))}%`

  const seekFromEvent = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = (e.clientX - rect.left) / rect.width
    onSeek(Math.max(0, Math.min(total, ratio * total)))
  }

  return (
    <div className="timeline">
      <div className="transport">
        <button className="icon-btn" onClick={onToggle} aria-label={playing ? 'Пауза' : 'Играть'}>
          {playing ? '❚❚' : '▶'}
        </button>
        <span className="time">
          {fmt(time)} / {fmt(total)}
        </span>
        <span className="spacer" />
        <span className="chip">{segments.length} отрезков</span>
        {beats && <span className="chip">{Math.round(beats.bpm)} BPM</span>}
      </div>

      <div className="ruler" onClick={seekFromEvent}>
        {segments.length === 0 && (
          <div className="ruler-empty">
            {track ? 'Нет нарезки: добавьте клипы и нажмите «Анализ битов»' : 'Таймлайн пуст: выберите трек'}
          </div>
        )}
        {segments.map((s, i) => (
          <div
            key={`${s.clip.id}-${i}`}
            className="seg-block"
            style={{ position: 'absolute', left: pct(s.start), width: pct(s.duration), top: 4, bottom: 4, height: 'auto' }}
          >
            {s.clip.thumb && <img src={`data:image/jpeg;base64,${s.clip.thumb}`} alt="" />}
            <span>{s.clip.name.replace(/\.[^.]+$/, '').slice(0, 5)}</span>
          </div>
        ))}
        {beats?.times
          .filter((t) => t <= total)
          .map((t, i) => (
            <div key={`b${i}`} className={`beat-tick${beats.strong.includes(t) ? ' strong' : ''}`} style={{ left: pct(t) }} />
          ))}
        {segments.length > 0 && <div className="playhead" style={{ left: pct(time) }} />}
      </div>

      <div className="tabbar">
        <button className={sheet === 'media' ? 'active' : ''} onClick={() => setSheet(sheet === 'media' ? null : 'media')}>
          🎞 Медиа
        </button>
        <button className={sheet === 'text' ? 'active' : ''} onClick={() => setSheet(sheet === 'text' ? null : 'text')}>
          ✎ Текст
        </button>
        <button className={sheet === 'export' ? 'active' : ''} onClick={() => setSheet(sheet === 'export' ? null : 'export')}>
          ⇩ Экспорт
        </button>
      </div>
    </div>
  )
}
