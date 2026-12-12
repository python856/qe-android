import { ANIMATIONS, FILTERS, FONTS, PALETTE, type TextSettings } from '../../types'
import { useApp } from '../../store'

const Slider = ({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onChange: (v: number) => void
}) => (
  <div>
    <div className="kv">
      <span>{label}</span>
      <b>
        {value}
        {suffix}
      </b>
    </div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
  </div>
)

export default function TextPanel() {
  const lyrics = useApp((s) => s.lyrics)
  const settings = useApp((s) => s.settings)
  const setLyrics = useApp((s) => s.setLyrics)
  const setSettings = useApp((s) => s.setSettings)
  const cues = useApp((s) => s.cues)
  const lyricsWords = lyrics.split(/\s+/).filter(Boolean).length
  const cueCount = cues().length

  const patch = (p: Partial<TextSettings>) => setSettings(p)

  return (
    <>
      <div className="section">
        <h3>Текст песни</h3>
        <textarea
          className="field"
          value={lyrics}
          placeholder={'Вставьте текст — по строке на фразу\nКаждая строка = новая фраза'}
          onChange={(e) => setLyrics(e.target.value)}
        />
        <div className="hint">
          {lyricsWords} слов · {cueCount} фраз на таймлайне. Слова распределяются по длительности трека автоматически.
        </div>
      </div>

      <div className="section">
        <h3>Шрифт</h3>
        <div className="chips">
          {FONTS.map((f) => (
            <button
              key={f.id}
              className={`chip-select${settings.font === f.id ? ' active' : ''}`}
              style={{ fontFamily: `"${f.id}"` }}
              onClick={() => patch({ font: f.id })}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Slider
          label="Размер"
          value={settings.fontSize}
          min={40}
          max={140}
          onChange={(v) => patch({ fontSize: v })}
        />
        <label className="switch">
          <span>Подгонять под ширину</span>
          <input type="checkbox" checked={settings.autoFit} onChange={(e) => patch({ autoFit: e.target.checked })} />
        </label>
      </div>

      <div className="section">
        <h3>Цвет и появление</h3>
        <div className="palette">
          {PALETTE.map((c) => (
            <button
              key={c}
              className={`swatch${settings.color.toLowerCase() === c.toLowerCase() ? ' active' : ''}`}
              style={{ background: c }}
              onClick={() => patch({ color: c })}
              aria-label={c}
            />
          ))}
        </div>
        <div className="chips">
          {ANIMATIONS.map((a) => (
            <button
              key={a.id}
              className={`chip-select${settings.animation === a.id ? ' active' : ''}`}
              onClick={() => patch({ animation: a.id })}
            >
              {a.label}
            </button>
          ))}
        </div>
        <Slider
          label="Длительность анимации"
          value={settings.animationMs}
          min={80}
          max={1500}
          step={10}
          suffix=" мс"
          onChange={(v) => patch({ animationMs: v })}
        />
        <div className="chips">
          {(
            [
              { id: 'center', label: 'По центру' },
              { id: 'chessboard', label: 'Шахматка' },
              { id: 'random', label: 'Вразброс' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              className={`chip-select${settings.positionMode === p.id ? ' active' : ''}`}
              onClick={() => patch({ positionMode: p.id })}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="chips">
          {([1, 2] as const).map((n) => (
            <button
              key={n}
              className={`chip-select${settings.wordsPerCue === n ? ' active' : ''}`}
              onClick={() => patch({ wordsPerCue: n })}
            >
              {n === 1 ? 'По слову' : 'По 2 слова'}
            </button>
          ))}
        </div>
      </div>

      <div className="section">
        <h3>Обводка, тень, свечение</h3>
        <label className="switch">
          <span>Обводка</span>
          <input type="checkbox" checked={settings.outlineEnabled} onChange={(e) => patch({ outlineEnabled: e.target.checked })} />
        </label>
        {settings.outlineEnabled && (
          <Slider label="Толщина" value={settings.outlineWidth} min={0} max={15} onChange={(v) => patch({ outlineWidth: v })} />
        )}
        <label className="switch">
          <span>Тень</span>
          <input type="checkbox" checked={settings.shadowEnabled} onChange={(e) => patch({ shadowEnabled: e.target.checked })} />
        </label>
        {settings.shadowEnabled && (
          <Slider
            label="Прозрачность тени"
            value={settings.shadowTransparency}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => patch({ shadowTransparency: v })}
          />
        )}
        <label className="switch">
          <span>Свечение</span>
          <input type="checkbox" checked={settings.glowEnabled} onChange={(e) => patch({ glowEnabled: e.target.checked })} />
        </label>
        {settings.glowEnabled && (
          <Slider label="Радиус" value={settings.glowRadius} min={0} max={40} onChange={(v) => patch({ glowRadius: v })} />
        )}
      </div>

      <div className="section">
        <h3>Фильтр видео</h3>
        <div className="chips">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              className={`chip-select${settings.filterPreset === f.id ? ' active' : ''}`}
              onClick={() => patch({ filterPreset: f.id })}
            >
              {f.label}
            </button>
          ))}
        </div>
        {settings.filterPreset !== 'none' && (
          <Slider
            label="Сила"
            value={settings.filterStrength}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => patch({ filterStrength: v })}
          />
        )}
      </div>

      <div className="section">
        <h3>Синхронизация</h3>
        <Slider
          label="Сдвиг текста"
          value={settings.syncOffsetMs}
          min={-500}
          max={500}
          step={10}
          suffix=" мс"
          onChange={(v) => patch({ syncOffsetMs: v })}
        />
        <Slider
          label="Запас перед словом"
          value={settings.syncLeadMs}
          min={0}
          max={150}
          step={5}
          suffix=" мс"
          onChange={(v) => patch({ syncLeadMs: v })}
        />
        <label className="switch">
          <span>Привязка к битам</span>
          <input type="checkbox" checked={settings.beatSnap} onChange={(e) => patch({ beatSnap: e.target.checked })} />
        </label>
        {settings.beatSnap && (
          <Slider
            label="Допуск привязки"
            value={settings.beatSnapMs}
            min={20}
            max={200}
            step={5}
            suffix=" мс"
            onChange={(v) => patch({ beatSnapMs: v })}
          />
        )}
      </div>
    </>
  )
}
