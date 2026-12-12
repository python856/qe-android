import { useApp } from '../../store'
import { QuickEditRender } from '../../lib/native'

export default function ExportPanel() {
  const phase = useApp((s) => s.phase)
  const progress = useApp((s) => s.progress)
  const status = useApp((s) => s.status)
  const error = useApp((s) => s.error)
  const track = useApp((s) => s.track)
  const clips = useApp((s) => s.clips)
  const segments = useApp((s) => s.segments)
  const beats = useApp((s) => s.beats)
  const settings = useApp((s) => s.settings)
  const edit = useApp((s) => s.edit)
  const setEdit = useApp((s) => s.setEdit)
  const analyze = useApp((s) => s.analyze)
  const applyGrid = useApp((s) => s.applyGrid)
  const replan = useApp((s) => s.replan)
  const render = useApp((s) => s.render)
  const saveToGallery = useApp((s) => s.saveToGallery)
  const resultPath = useApp((s) => s.resultPath)
  const savedPath = useApp((s) => s.savedPath)
  const bpmDraft = useApp((s) => s.bpmDraft)
  const offsetDraft = useApp((s) => s.offsetDraft)
  const setBpmDraft = useApp((s) => s.setBpmDraft)
  const setOffsetDraft = useApp((s) => s.setOffsetDraft)

  const total = segments.length ? segments[segments.length - 1].start + segments[segments.length - 1].duration : 0
  const busy = phase === 'rendering' || phase === 'analyzing' || phase === 'saving'

  return (
    <>
      {error && <div className="err">{error}</div>}

      <div className="section">
        <h3>Шаг 1 · Ритм</h3>
        <button className="btn block primary" disabled={!track || busy} onClick={() => void analyze()}>
          {phase === 'analyzing' ? 'Анализирую…' : beats ? 'Пересчитать биты' : 'Анализ битов'}
        </button>
        {phase === 'analyzing' && (
          <>
            <div className="progress">
              <i style={{ width: `${progress}%` }} />
            </div>
            <div className="hint">{status}</div>
          </>
        )}
        {beats && (
          <div className="note">
            {Math.round(beats.bpm)} BPM · {beats.times.length} долей · старт {beats.offset.toFixed(2)} с
          </div>
        )}
        <div className="row">
          <input
            className="field grow"
            inputMode="decimal"
            value={bpmDraft}
            onChange={(e) => setBpmDraft(e.target.value)}
            placeholder="BPM"
          />
          <input
            className="field grow"
            inputMode="decimal"
            value={offsetDraft}
            onChange={(e) => setOffsetDraft(e.target.value)}
            placeholder="Старт, с"
          />
        </div>
        <button className="btn block" disabled={!track || busy} onClick={applyGrid}>
          Применить сетку вручную
        </button>
        <div className="hint">Если биты «поплыли» — впишите BPM из плеера и сдвиг первой доли.</div>
      </div>

      <div className="section">
        <h3>Шаг 2 · Нарезка</h3>
        <div className="chips">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              className={`chip-select${edit.beatStep === n ? ' active' : ''}`}
              onClick={() => {
                setEdit({ beatStep: n })
                setTimeout(replan, 0)
              }}
            >
              Каждые {n} {n === 1 ? 'долю' : 'доли'}
            </button>
          ))}
        </div>
        <div className="chips">
          {(
            [
              { id: 'random', label: 'Вразброс' },
              { id: 'scenes', label: 'По сценам' },
              { id: 'mixed', label: 'Смешанно' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              className={`chip-select${edit.cutMode === m.id ? ' active' : ''}`}
              onClick={() => {
                setEdit({ cutMode: m.id })
                setTimeout(replan, 0)
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
        <label className="switch">
          <span>Отбрасывать плохие фрагменты</span>
          <input
            type="checkbox"
            checked={edit.excludeBadChunks}
            onChange={(e) => {
              setEdit({ excludeBadChunks: e.target.checked })
              setTimeout(replan, 0)
            }}
          />
        </label>
        <div className="kv">
          <span>Отрезков</span>
          <b>{segments.length}</b>
        </div>
        <div className="kv">
          <span>Длительность</span>
          <b>{total.toFixed(1)} с</b>
        </div>
        <button className="btn block" disabled={!clips.length || busy} onClick={replan}>
          Пересобрать нарезку
        </button>
      </div>

      <div className="section">
        <h3>Шаг 3 · Рендер</h3>
        <div className="kv">
          <span>Формат</span>
          <b>1080×1920 · H.264 · AAC</b>
        </div>
        <div className="kv">
          <span>Фильтр</span>
          <b>{settings.filterPreset === 'none' ? 'без фильтра' : settings.filterPreset}</b>
        </div>
        {busy && phase === 'rendering' && (
          <>
            <div className="progress">
              <i style={{ width: `${progress}%` }} />
            </div>
            <div className="hint">
              {status} {progress}%
            </div>
          </>
        )}
        {phase !== 'rendering' ? (
          <button className="btn block primary" disabled={!segments.length || phase === 'analyzing'} onClick={() => void render()}>
            Создать видео
          </button>
        ) : (
          <button
            className="btn block danger"
            onClick={() => {
              void QuickEditRender.cancel()
            }}
          >
            Отменить рендер
          </button>
        )}
        {status && phase !== 'rendering' && phase !== 'analyzing' && <div className="ok">{status}</div>}
        {resultPath && (
          <>
            <div className="hint" style={{ wordBreak: 'break-all' }}>
              {resultPath}
            </div>
            <button className="btn block primary" disabled={phase === 'saving'} onClick={() => void saveToGallery()}>
              {phase === 'saving' ? 'Сохраняю…' : 'Скачать в галерею'}
            </button>
          </>
        )}
        {savedPath && <div className="ok">В галерее: {savedPath}</div>}
      </div>
    </>
  )
}
