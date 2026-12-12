import { useApp } from '../../store'
import { isNative } from '../../lib/native'

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} с`

export default function MediaPanel() {
  const clips = useApp((s) => s.clips)
  const track = useApp((s) => s.track)
  const beats = useApp((s) => s.beats)
  const error = useApp((s) => s.error)
  const pickVideos = useApp((s) => s.pickVideos)
  const pickTrack = useApp((s) => s.pickTrack)
  const removeClip = useApp((s) => s.removeClip)

  return (
    <>
      {!isNative() && (
        <div className="section">
          <p className="hint">
            Выбор файлов работает только в приложении на телефоне. В браузере доступен лишь предпросмотр интерфейса.
          </p>
        </div>
      )}
      {error && <div className="err">{error}</div>}

      <div className="section">
        <h3>Музыка</h3>
        {track ? (
          <>
            <div className="kv">
              <b>{track.name}</b>
              <span>{secs(track.durationMs)}</span>
            </div>
            {beats && (
              <div className="kv">
                <span>Доли</span>
                <b>
                  {Math.round(beats.bpm)} BPM · {beats.times.length} шт
                </b>
              </div>
            )}
          </>
        ) : (
          <div className="hint">Нужен один MP3/WAV — под него строится ритм и нарезка.</div>
        )}
        <button className="btn block" onClick={() => void pickTrack()}>
          {track ? 'Заменить трек' : 'Выбрать аудио'}
        </button>
      </div>

      <div className="section">
        <h3>Клипы · {clips.length}</h3>
        {clips.length === 0 ? (
          <div className="hint">Выберите 2–3 ролика из галереи. Приложение копирует их во временную папку.</div>
        ) : (
          <div className="thumb-list">
            {clips.map((c) => (
              <div className="thumb" key={c.id}>
                {c.thumb ? <img src={`data:image/jpeg;base64,${c.thumb}`} alt={c.name} /> : null}
                <button className="del" onClick={() => removeClip(c.id)} aria-label="Удалить">
                  ✕
                </button>
                <span className="dur">{secs(c.durationMs)}</span>
              </div>
            ))}
          </div>
        )}
        <button className="btn block" onClick={() => void pickVideos()}>
          Добавить видео
        </button>
      </div>
    </>
  )
}
