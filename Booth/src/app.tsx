import { createRoot } from 'react-dom/client'
import { useEffect, useState, useRef, useReducer } from 'react'
import {
  Camera,
  Video,
  Maximize,
  SlidersHorizontal,
  Monitor,
  ScanLine,
  Activity,
  Timer,
  ChevronDown,
  Download,
  RotateCcw,
  Trash2,
  ArrowRight,
  RefreshCw,
  X,
  Check,
  CameraOff,
  Sparkles,
  ShieldCheck,
  PersonStanding,
  Settings,
  Blend,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource/berkshire-swash/latin-400.css'
import '@fontsource/great-vibes/latin-400.css'
import './styles.css'
import { NormalView } from './normal'
import { Eye } from 'lucide-react'
import { Engine } from './engine'
import { hosted, PhonePhoto, usePhonePhoto } from './phone'
import { type Mode, type Take, download } from './capture'
import { useSetup } from './setup'
const e = new Engine()

function retake() {
  const mode = e.take?.mode
  if (!mode || e.lock) return
  e.reset()
  void e.shoot(mode)
}

function GuestReview({ take, phone }: { take: Take; phone: ReturnType<typeof usePhonePhoto> }) {
  return (
    <section className="guestReview" role="dialog" aria-label="Review capture">
      <div className="guestMedia">
        {take.photo && <img src={take.photo} alt="Photo preview" draggable={false} />}
        {take.video && (
          <video
            aria-label="Video preview"
            src={take.video}
            controls
            controlsList="nofullscreen"
            playsInline
            disablePictureInPicture
          />
        )}
      </div>
      <aside className="guestActions panel">
        {take.photo && <PhonePhoto {...phone} />}
        {take.video && (
          <button onClick={() => download(take.video!, take.name + '.' + take.ext)}>
            <Download /> Save Video
          </button>
        )}
        {take.photo && <small>Finish downloading before you continue.</small>}
        <button onClick={retake}>
          <RotateCcw /> Retake
        </button>
        <button className="gold" onClick={() => e.reset()}>
          Next Guest <ArrowRight />
        </button>
      </aside>
    </section>
  )
}
function App() {
  const [, draw] = useReducer((x) => x + 1, 0)
  e.notify = draw
  const [settings, setSettings] = useState(false),
    [full, setFull] = useState(false)

  const setup = useSetup(e)
  const canvas = useRef<HTMLCanvasElement>(null),
    container = useRef<HTMLDivElement>(null)
  const { scene: s, take, lock, cfg: c, calibrating, normal } = e
  const phone = usePhonePhoto(take?.jpeg)
  const blocked = lock || e.loading || !!take || calibrating
  useEffect(() => {
    e.init(canvas.current!)
  }, [])
  function expand() {
    if (full) return
    setFull(true)
    // Keep the same mouse controls in a window-filling fallback when the
    // browser does not support native fullscreen.
    void container.current?.requestFullscreen?.().catch(() => {})
  }
  function audience() {
    if (!e.publicScreen.open()) {
      e.alert('TV window blocked. Allow pop-ups or press F for this screen.')
      expand()
    } else e.alert('Move the TV window to the extended display and double-click it for fullscreen.')
  }
  function hotkey(k: string) {
    if (e.normal) return
    if (settings || calibrating) return
    if (k === 'n' && e.take) {
      e.reset()
      return
    }
    if (e.take) {
      if (k === 'j' && e.take.photo) download(e.take.photo, e.take.name + '.jpg')
      if (k === 'm' && e.take.video) download(e.take.video, e.take.name + '.' + e.take.ext)
      return
    }
    const mode = ({ p: 'Photo', v: 'Video', b: 'Both' } as Record<string, Mode>)[k]
    if (mode) void e.shoot(mode)
  }
  e.publicScreen.key = hotkey
  useEffect(() => {
    const handler = (ev: KeyboardEvent) => {
      if (
        ev.ctrlKey ||
        ev.metaKey ||
        ev.altKey ||
        ev.repeat ||
        /INPUT|TEXTAREA|SELECT/.test((ev.target as HTMLElement)?.tagName)
      )
        return
      const k = ev.key.toLowerCase()
      if (k === 'escape') {
        if (settings) setSettings(false)
        else if (full) {
          if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
          else setFull(false)
        }
        return
      }
      if (settings || calibrating) return
      if (k === 'g' && e.normal) {
        e.grid = !e.grid
        draw()
        return
      }
      if (k === 'r' && !full) {
        e.setNormal(!e.normal)
        return
      }
      if (k === 'f') {
        expand()
        return
      }
      hotkey(k)
    }
    const screen = () => setFull(document.fullscreenElement === container.current)
    window.addEventListener('keydown', handler)
    document.addEventListener('fullscreenchange', screen)
    return () => {
      window.removeEventListener('keydown', handler)
      document.removeEventListener('fullscreenchange', screen)
    }
  })
  const live = s.live
  const [w, h] = canvas.current ? [canvas.current.width, canvas.current.height] : [1280, 963]
  return (
    <>
      <header inert={full}>
        <div className="shell">
          <div className="brand">
            <img src="/mark.svg" alt="" />
            <h1>
              Christmas <span>AR Photo Booth</span>
            </h1>
          </div>
          <nav>
            <button
              className="gold"
              disabled={blocked || !e.ready}
              onClick={() => (live ? e.stop() : void e.connect())}
            >
              {live ? <CameraOff /> : <Camera />}
              {e.loading ? 'Connecting…' : live ? 'Stop Camera' : 'Start Camera'}
            </button>
            <button disabled={calibrating || normal} onClick={audience}>
              <Monitor />
              TV Display
            </button>
            <button
              title="Settings"
              aria-label="Settings"
              disabled={blocked || normal}
              onClick={() => setSettings(true)}
            >
              <Settings />
            </button>
          </nav>
        </div>
      </header>
      <main className="shell">
        <section className="viewer">
          <div ref={container} className={'stage' + (full ? ' audience' : '')}>
            <div className="picture" style={{ aspectRatio: w + '/' + h }}>
              <canvas ref={canvas} width="1280" height="963" />
              {setup.guides}
            </div>
            {!full && !calibrating && (
              <>
                <span className={'badge' + (live ? ' live' : '')}>
                  <i />
                  {live
                    ? normal
                      ? 'Live · Normal'
                      : s.office
                        ? 'Live · USB office'
                        : 'Live camera'
                    : 'Demo mode'}
                </span>
                <button className="expand" aria-label="Fullscreen" title="Fullscreen (F)" onClick={expand}>
                  <Maximize />
                </button>
              </>
            )}
            {full && !normal && !take && !lock && (
              <div className="guestCapture">
                {e.message && <span role="status">{e.message}</span>}
                <button className="gold" disabled={blocked || !e.ready} onClick={() => void e.shoot('Photo')}>
                  <Camera /> Capture Photo
                </button>
              </div>
            )}
            {!!e.count && <div className="count">{e.count}</div>}
            {e.working && !e.count && <div className="working">{e.working}</div>}
            {full && take && <GuestReview take={take} phone={phone} />}
          </div>
          <div className="viewerBar" inert={full}>
            <span>
              <ScanLine />
              {w} × {h}
            </span>
            <b />
            <span>
              <Activity />
              {live && e.camera.settings.frameRate
                ? Math.round(e.camera.settings.frameRate)
                : e.fps || '—'}{' '}
              fps
            </span>
            {live && !normal && (
              <span>
                <PersonStanding />
                {s.tracking.state === 'Ready'
                  ? e.gestures.occupied
                    ? 'Seated'
                    : 'Tracking'
                  : s.tracking.state}
              </span>
            )}
            {!calibrating && (
              <button
                className="normalToggle"
                aria-pressed={normal}
                disabled={lock || e.loading || !!take}
                title="Switch camera view (R)"
                onClick={() => e.setNormal(!normal)}
              >
                {normal ? <Sparkles /> : <Eye />}
                {normal ? 'AR View' : 'Normal View'}
              </button>
            )}
            {!normal && (
              <button disabled={lock || e.loading || !!take} onClick={setup.toggle}>
                <SlidersHorizontal />
                {calibrating ? 'Finish setup' : 'Calibrate'}
              </button>
            )}
          </div>
        </section>
        {normal ? (
          <NormalView e={e} expand={expand} />
        ) : calibrating ? (
          setup.controls
        ) : (
          <aside className="operator" inert={full}>
            <section className="panel capture">
              <div className="row">
                <h2>Capture</h2>
                <div className="time">
                  <Timer />
                  <select
                    aria-label="Video duration"
                    value={e.duration}
                    disabled={blocked}
                    onChange={(ev) => {
                      e.duration = +ev.target.value
                      ev.target.blur()
                      draw()
                    }}
                  >
                    {Array.from({ length: 11 }, (_, i) => (
                      <option key={i} value={5 + i}>
                        {i + 5} sec
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </div>
              </div>
              {(
                [
                  ['Photo', Camera, 'P'],
                  ['Video', Video, 'V'],
                  ['Both', Blend, 'B'],
                ] as const
              ).map(([mode, Icon, key]) => (
                <button
                  key={mode}
                  className={'action ' + mode}
                  onClick={() => void e.shoot(mode)}
                  disabled={blocked || !e.ready}
                >
                  <Icon />
                  <strong>{mode}</strong>
                  <kbd>{key}</kbd>
                </button>
              ))}
            </section>
            <section className="panel winter">
              <div className="row">
                <h2>Winter scene</h2>
                <Sparkles className="spark" />
              </div>
              <div className="walkers">
                {(['Santa', 'Deer'] as const).map((name) => {
                  const l = c.layers[name]
                  return (
                    <button
                      key={name}
                      className={name}
                      aria-pressed={l.visible}
                      disabled={blocked}
                      onClick={() =>
                        e.update({
                          ...c,
                          layers: { ...c.layers, [name]: { ...l, visible: !l.visible } },
                        })
                      }
                    >
                      <i aria-hidden />
                      {name}
                      <span>{l.visible && <Check />}</span>
                    </button>
                  )
                })}
              </div>
              {(['Window snow', 'Floor snow'] as const).map((name) => {
                const l = c.layers[name]
                return (
                  <label key={name}>
                    {name}
                    <output>{Math.round((l.visible ? l.opacity : 0) * 100)}%</output>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      aria-label={name}
                      disabled={blocked}
                      value={l.visible ? Math.round(l.opacity * 100) : 0}
                      onChange={(ev) =>
                        e.update({
                          ...c,
                          layers: {
                            ...c.layers,
                            [name]: { ...l, visible: true, opacity: +ev.target.value / 100 },
                          },
                        })
                      }
                    />
                  </label>
                )
              })}
            </section>
          </aside>
        )}
      </main>
      <footer className="shell">
        <span>
          <ShieldCheck />
          {hosted ? 'Photos shared online for 5 minutes' : 'Local processing'}
        </span>
        <span className="ornament">✦</span>
        <span>
          {live && s.tracking.state === 'Manual'
            ? 'Tracking unavailable · Chair area protected'
            : s.eco && e.fps < 21
              ? 'Reduced effects · Close other tabs for better performance'
              : live
                ? e.fps + ' render fps'
                : 'Camera off'}
        </span>
      </footer>
      {e.message && !full && (
        <div className="toast" role="status">
          {e.message}
          <button aria-label="Dismiss" onClick={() => e.alert('')}>
            <X />
          </button>
        </div>
      )}
      {settings && (
        <div className="scrim">
          <section className="panel dialog" role="dialog">
            <div className="row">
              <h2>Booth settings</h2>
              <button aria-label="Close settings" onClick={() => setSettings(false)}>
                <X />
              </button>
            </div>
            <label>
              Camera input
              <select
                value={e.device}
                onChange={(ev) => {
                  e.device = ev.target.value
                  draw()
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
            <button
              onClick={() => {
                setSettings(false)
                void e.connect()
              }}
            >
              <RefreshCw />
              {live ? 'Reconnect' : 'Start Camera'}
            </button>
            {!e.devices.length && <small>Available cameras appear after you grant permission.</small>}
            <small>
              Use Normal View to position the camera, then Calibrate to align the window panes, chair and
              walking routes.
            </small>
            <button className="gold" onClick={() => setSettings(false)}>
              Done
            </button>
          </section>
        </div>
      )}
      {take && !full && (
        <div className="scrim">
          <section className="panel dialog review" role="dialog">
            <h2>Review capture</h2>
            <div className={'reviewBody' + (take.photo && take.video ? ' combined' : '')}>
              <div className="previews">
                {take.photo && (
                  <div>
                    <img src={take.photo} alt="Photo preview" />
                    <button className="gold" onClick={() => download(take.photo!, take.name + '.jpg')}>
                      <Download />
                      Save Photo
                    </button>
                  </div>
                )}
                {take.video && (
                  <div>
                    <video aria-label="Video preview" src={take.video} controls playsInline />
                    <button
                      className="gold"
                      onClick={() => download(take.video!, take.name + '.' + take.ext)}
                    >
                      <Download />
                      Save Video
                    </button>
                  </div>
                )}
              </div>
              {take.photo && <PhonePhoto {...phone} />}
            </div>
            <small>
              {take.photo
                ? 'Finish downloading before leaving. Closing this review ends phone access.'
                : 'Save your video before leaving this screen.'}
            </small>
            <div className="row">
              <button onClick={retake}>
                <RotateCcw />
                Retake
              </button>
              <button onClick={() => e.reset()}>
                <Trash2 />
                Discard
              </button>
              <button onClick={() => e.reset()}>
                Next Guest
                <ArrowRight />
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
createRoot(document.querySelector('#root')!).render(<App />)
