import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { RefreshCw, Smartphone } from 'lucide-react'

type Lease = { url: string; expires: number }
type State = { photo: Blob; lease?: Lease; error?: string }

// Keep one link alive while switching between fullscreen and review.
export function usePhonePhoto(photo?: Blob) {
  const [state, setState] = useState<State>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    setState(undefined)
    if (!photo) return
    const endpoint = '/api/photo/' + crypto.randomUUID()
    const headers = { 'X-Booth-Photo': '1' }
    let closed = false
    const revoke = () => {
      void fetch(endpoint, { method: 'DELETE', headers, keepalive: true }).catch(() => {})
    }
    const close = () => {
      if (closed) return
      closed = true
      revoke()
    }
    window.addEventListener('pagehide', close)
    async function start(blob: Blob) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          body: blob,
          headers,
          signal: AbortSignal.timeout(15000),
        })
        const result = await res.json()
        if (closed) {
          revoke()
          return
        }
        if (res.ok && result.url && result.expires) setState({ photo: blob, lease: result })
        else setState({ photo: blob, error: result.error || 'Unable to prepare QR code.' })
      } catch {
        revoke()
        if (!closed) setState({ photo: blob, error: 'Check the booth connection, then try again.' })
      }
    }
    void start(photo)
    return () => {
      window.removeEventListener('pagehide', close)
      close()
    }
  }, [photo, attempt])
  return { state: state?.photo === photo ? state : undefined, retry: () => retry((n) => n + 1) }
}

function Code({ url }: { url: string }) {
  const { path, side } = useMemo(() => {
    const grid = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules
    let path = ''
    for (let r = 0; r < grid.size; r++)
      for (let c = 0; c < grid.size; c++) {
        if (grid.get(r, c)) path += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z'
      }
    return { path, side: grid.size + 8 }
  }, [url])
  return (
    <svg
      role="img"
      aria-label="QR code to download photo"
      className="phoneCode"
      viewBox={'0 0 ' + side + ' ' + side}
      shapeRendering="crispEdges"
    >
      <rect fill="white" width={side} height={side} />
      <path d={path} fill="#061c17" />
    </svg>
  )
}

export function PhonePhoto({ state, retry }: ReturnType<typeof usePhonePhoto>) {
  const [now, setNow] = useState(Date.now)
  const lease = state?.lease
  useEffect(() => {
    if (!lease) return
    setNow(Date.now())
    const timer = window.setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= lease.expires) window.clearInterval(timer)
    }, 500)
    return () => window.clearInterval(timer)
  }, [lease])
  const left = lease ? Math.max(0, Math.ceil((lease.expires - now) / 1000)) : 0
  return (
    <section className="phonePhoto" aria-label="Phone download">
      <h3>
        <Smartphone size={19} />
        Scan to download
      </h3>
      {lease && left > 0 ? (
        <>
          <Code url={lease.url} />
          <small>Connect to the same Wi-Fi as the booth and scan with your phone camera.</small>
          <span className="phoneExpiry">
            Expires in {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </span>
        </>
      ) : (
        <div role="status">
          {state ? (
            <>
              <small>{state.error || 'This QR code has expired.'}</small>
              <button onClick={retry}>
                <RefreshCw />
                {state.error ? 'Try again' : 'New QR code'}
              </button>
            </>
          ) : (
            <small>Preparing your QR code…</small>
          )}
        </div>
      )}
    </section>
  )
}
