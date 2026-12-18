import { useRef, useState, type PointerEvent } from 'react'
import { Undo2, RotateCcw, Download, Upload, Check, Camera, Eye, EyeOff, Trash2 } from 'lucide-react'
import { shapes, project, parse, pixel, type Config, type Point, type Shape, type Key } from './calibration'
import { download } from './capture'
import type { Engine } from './engine'
function layerHint(key: Key, usb: boolean) {
  switch (key) {
    case 'Christmas tree':
      return 'Drag the base of the decorated fir. Its star, lights and gifts move with it.'
    case 'Garland':
      return 'Align the garland with the top of the window.'
    case 'Cabinet lights':
      return 'Align the center of the lights with the front edge of the cupboard.'
    case 'Wall lights':
      return 'Align the light outline with the red tree on the wall.'
    case 'Greeting':
      return 'Drag to center the greeting inside the red tree. Reset layer restores automatic alignment.'
    case 'Santa':
    case 'Deer':
      if (!usb)
        return 'Drag the target to the middle of the walking route at foot level. Size changes both height and walking distance.'
      return key === 'Deer'
        ? 'Place the hooves on the floor beside the cupboard. The deer and its patch of grass stay together.'
        : 'Set Santa’s boots at floor level for the photo. Santa walks across the screen at this height.'
    default:
      return 'Drag the target to position the snow inside its mask.'
  }
}

export function useSetup(e: Engine) {
  const [selection, pick] = useState<Shape | Key | 'Framing'>('Framing')
  const [drawing, setDrawing] = useState(false),
    [active, setActive] = useState(0)
  const [draft, setDraft] = useState<Point[] | null>(null)
  const drag = useRef(-1),
    history = useRef<Config[]>([]),
    input = useRef<HTMLInputElement>(null)
  const c = e.cfg,
    k = selection as Key,
    key = selection as Shape,
    l = c.layers[k],
    path = c.paths[key]
  function change(data: Partial<Config>, remember = true) {
    if (remember) history.current = [...history.current.slice(-49), c]
    e.update({ ...c, ...data })
  }
  function editLayer(data: Partial<typeof l>, save = true) {
    change({ layers: { ...c.layers, [k]: { ...l, ...data } } }, save)
  }
  function editPath(points: Point[], save = true) {
    change({ paths: { ...c.paths, [key]: points } }, save)
  }
  function pointer(ev: PointerEvent<SVGSVGElement>) {
    const r = ev.currentTarget.getBoundingClientRect()
    const p = project(c, [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height], true).map((x) =>
      Math.max(0, Math.min(1, x)),
    ) as Point
    const index = Number((ev.target as SVGElement).dataset.index ?? -1)
    if (ev.type === 'pointerdown') {
      if (drawing) {
        if (draft) {
          if (draft.length < 200) setDraft([...draft, p])
          return
        }
        if (path.length >= 200) return
        editPath([...path, p])
        return
      }
      if (index < 0 && !l) return
      drag.current = l ? 0 : index
      setActive(drag.current)
      ev.currentTarget.setPointerCapture(ev.pointerId)
    } else if (drag.current < 0) return
    if (l) editLayer({ pos: p }, ev.type === 'pointerdown')
    if (path)
      editPath(
        path.map((a, i) => (i === drag.current ? p : a)),
        ev.type === 'pointerdown',
      )
  }
  function pos(p: Point) {
    return pixel(project(c, p))
  }
  const pts = (draft ?? path)?.map(pos)
  const center = l && pos(k === 'Greeting' || k === 'Wall lights' ? e.scene.greeting.center(l) : l.pos)
  const guides = e.calibrating && !e.scene.before && selection !== 'Framing' && (
    <svg
      className="guides"
      viewBox="0 0 1280 963"
      preserveAspectRatio="none"
      onPointerDown={pointer}
      onPointerMove={pointer}
      onLostPointerCapture={() => (drag.current = -1)}
    >
      {path && (
        <>
          <polyline
            points={[...pts, ...(drawing ? [] : [pts[0]])].join(' ')}
            stroke="#ffdf81"
            fill="rgba(255,215,124,.09)"
            strokeWidth="4"
          />
          {pts.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="10"
              data-index={i}
              fill={active === i ? '#ff654d' : '#fff7cf'}
              stroke="#285346"
              strokeWidth="3"
            />
          ))}
        </>
      )}
      {center && (
        <g transform={'translate(' + center.join(' ') + ')'}>
          <circle r="26" fill="#193d2c96" stroke="#ffdb70" strokeWidth="3" />
          <path d="M-16 0H16M0 -16V16" stroke="white" strokeWidth="3" />
        </g>
      )}
    </svg>
  )
  function slider(
    name: string,
    val: number,
    min: number,
    max: number,
    step: number,
    cb: (n: number) => void,
  ) {
    return (
      <label>
        {name} <output>{val}</output>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={val}
          onChange={(ev) => cb(+ev.target.value)}
        />
      </label>
    )
  }
  function toggle() {
    e.publicScreen.blank()
    setDraft(null)
    e.calibrating = !e.calibrating
    e.scene.before = false
    e.scene.freeze = false
    e.message = ''
    history.current = []
    pick('Framing')
    setDrawing(false)
    e.notify()
  }
  const controls = (
    <aside className="panel setup">
      <div className="row">
        <h2>Calibrate</h2>
        <button className="gold" onClick={toggle}>
          <Check />
          Done
        </button>
      </div>
      <div className="row">
        <button
          onClick={() => {
            e.scene.freeze = !e.scene.freeze
            e.notify()
          }}
        >
          <Camera />
          {e.scene.freeze ? 'Resume live' : 'Freeze frame'}
        </button>
        <button
          onClick={() => {
            e.scene.before = !e.scene.before
            e.notify()
          }}
        >
          {e.scene.before ? <Eye /> : <EyeOff />}
          {e.scene.before ? 'After' : 'Before'}
        </button>
      </div>
      <label>
        Layer or path
        <select
          value={selection}
          onChange={(ev) => {
            pick(ev.target.value as Key)
            setDrawing(false)
            setDraft(null)
            setActive(0)
          }}
        >
          <option>Framing</option>
          <optgroup label="Scene layers">
            {Object.keys(e.preset.layers).map((a) => (
              <option key={a}>{a}</option>
            ))}
          </optgroup>
          <optgroup label="Masks and paths">
            {Object.keys(shapes).map((a) => (
              <option key={a}>{a}</option>
            ))}
          </optgroup>
        </select>
      </label>
      {selection === 'Framing' && (
        <>
          {slider('Zoom', c.zoom, 1, 2, 0.01, (zoom) => change({ zoom }))}
          {slider('Horizontal', c.panX, -1, 1, 0.01, (panX) => change({ panX }))}
          {slider('Vertical', c.panY, -1, 1, 0.01, (panY) => change({ panY }))}
          <label className="inline">
            <input type="checkbox" checked={c.mirror} onChange={() => change({ mirror: !c.mirror })} /> Mirror
            camera
          </label>
          <small>Check the window, chair and floor after cropping. Use the layer menu to realign them.</small>
        </>
      )}
      {l && (
        <>
          <small>{layerHint(k, e.scene.office)}</small>
          {slider('Size', l.size, 0.1, 3, 0.01, (size) => editLayer({ size }))}
          {slider('Rotation', l.angle, -180, 180, 1, (angle) => editLayer({ angle }))}
          {slider('Opacity', l.opacity, 0, 1, 0.01, (opacity) => editLayer({ opacity }))}
          <label className="inline">
            <input type="checkbox" checked={l.visible} onChange={() => editLayer({ visible: !l.visible })} />{' '}
            Show layer
          </label>
        </>
      )}
      {path && (
        <>
          <small>
            {drawing
              ? 'Click to add points at the end of the path. Finish after three or more.'
              : 'Drag the points to align. Select a point to delete it. Use Add points to extend the path.'}
          </small>
          <div className="row">
            <button
              disabled={!!draft && draft.length < 3}
              onClick={() => {
                if (draft) {
                  editPath(draft)
                  setDraft(null)
                }
                setDrawing(!drawing)
              }}
            >
              {drawing ? 'Finish' : 'Add points'}
            </button>
            <button
              disabled={!!draft || path.length <= 3}
              onClick={() => {
                editPath(path.filter((_, i) => i !== active))
                setActive(0)
              }}
            >
              <Trash2 />
              Point
            </button>
          </div>
          <button
            onClick={() => {
              setDraft(draft ? null : [])
              setDrawing(!draft)
            }}
          >
            {draft ? 'Cancel new path' : 'Draw new path'}
          </button>
        </>
      )}
      <div className="row">
        <button disabled={!history.current.length} onClick={() => e.update(history.current.pop()!)}>
          <Undo2 />
          Undo
        </button>
        <button
          onClick={() => {
            if (l) editLayer(e.preset.layers[k])
            else if (path) editPath(e.preset.paths[key])
            else change({ zoom: 1, panX: 0, panY: 0, mirror: false })
          }}
        >
          <RotateCcw />
          Reset layer
        </button>
      </div>
      <div className="row">
        <button
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' }),
            )
            download(url, 'booth-calibration.json')
            setTimeout(() => URL.revokeObjectURL(url), 2000)
          }}
        >
          <Download />
          Export
        </button>
        <button onClick={() => input.current?.click()}>
          <Upload />
          Import
        </button>
      </div>
      <input
        type="file"
        ref={input}
        accept=".json"
        hidden
        onChange={async (ev) => {
          const f = ev.target.files?.[0]
          ev.target.value = ''
          if (f)
            try {
              change(parse(await f.text(), e.preset))
              e.alert('Calibration imported. Verify alignment.')
            } catch {
              e.alert('Invalid calibration file. Choose an exported booth JSON.')
            }
        }}
      />
      <button onClick={() => change(structuredClone(e.preset))}>Reset all calibration</button>
      <small>
        {e.scene.office
          ? 'USB office layout · Reset restores the measured positions.'
          : 'Saved locally for this camera and resolution.'}
      </small>
    </aside>
  )
  return { guides, controls, toggle }
}
