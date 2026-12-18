import { Grid3X3, Image, RotateCcw, Sparkles, Maximize } from 'lucide-react'
import type { Engine } from './engine'

export function NormalView({ e, expand }: { e: Engine; expand: () => void }) {
  const { scene, cfg: c } = e,
    live = scene.live
  const current = e.camera.settings.deviceId || e.device
  const input = current && e.devices.some((d) => d.deviceId === current) ? current : ''
  const change = (key: 'zoom' | 'panX' | 'panY', value: number) => e.update({ ...c, [key]: value })
  return (
    <aside className="panel normalPanel">
      <h2>Normal view</h2>
      <small>
        {live
          ? 'Adjust the camera until the chair, top beam and train track are all in frame.'
          : 'This is the office reference. Click Start Camera above to see your live USB camera without decorations.'}
      </small>
      <label>
        Camera input
        <select
          aria-label="Camera input"
          disabled={e.loading || !e.devices.length}
          value={input}
          onChange={(ev) => {
            e.device = ev.target.value
            ev.target.blur()
            if (live) void e.connect()
            else e.notify()
          }}
        >
          <option value="">Auto · Prefer USB camera</option>
          {e.devices.map((d, i) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label || 'Camera ' + (i + 1)}
            </option>
          ))}
        </select>
      </label>
      <div className="row">
        <button
          onClick={() => {
            e.grid = !e.grid
            e.notify()
          }}
          aria-pressed={e.grid}
        >
          <Grid3X3 />
          Grid
        </button>
        <button onClick={expand}>
          <Maximize />
          Fullscreen
        </button>
      </div>
      {live && (
        <label className="refSlider">
          <span>
            <Image />
            Office photo overlay
          </span>
          <output>{e.reference}%</output>
          <input
            type="range"
            min={0}
            max={100}
            value={e.reference}
            onChange={(ev) => {
              e.reference = +ev.target.value
              e.notify()
            }}
          />
        </label>
      )}
      <div className="rule" />
      <div className="row">
        <h3>Framing</h3>
        <button
          className="resetFrame"
          onClick={() => e.update({ ...c, zoom: 1, panX: 0, panY: 0, mirror: false })}
        >
          <RotateCcw />
          Full frame
        </button>
      </div>
      {(
        [
          ['zoom', 'Zoom'],
          ['panX', 'Horizontal'],
          ['panY', 'Vertical'],
        ] as const
      ).map(([key, name]) => (
        <label key={key}>
          {name}
          <output>{key === 'zoom' ? c.zoom.toFixed(2) + '×' : Math.round(c[key] * 100) + '%'}</output>
          <input
            type="range"
            min={key === 'zoom' ? 1 : -1}
            max={key === 'zoom' ? 2 : 1}
            step={0.01}
            value={c[key]}
            disabled={key !== 'zoom' && c.zoom === 1}
            onChange={(ev) => change(key, +ev.target.value)}
          />
        </label>
      ))}
      <label className="inline">
        <input
          type="checkbox"
          checked={c.mirror}
          onChange={() => e.update({ ...c, mirror: !c.mirror })}
        />
        Mirror camera
      </label>
      <small>
        Zoom in to pan. Framing saves for this {live ? 'camera' : 'demo'}. Press F for fullscreen or G
        for the grid.
      </small>
      <button className="gold" disabled={e.loading} onClick={() => e.setNormal(false)}>
        <Sparkles />
        Return to AR
      </button>
    </aside>
  )
}
