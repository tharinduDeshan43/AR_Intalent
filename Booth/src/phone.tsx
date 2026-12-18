import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { RefreshCw, Smartphone } from 'lucide-react'

export const hosted = location.protocol === 'https:'

// QR copies must fit the hosted request and response limits. Preserve the
// original JPEG for Save Photo even when the phone needs a smaller copy.
async function phoneCopy(blob: Blob) {
  if (!hosted || blob.size <= 4100000) return blob
  const image = await createImageBitmap(blob)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 2560 / Math.max(image.width, image.height))
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const q of [0.92, 0.82, 0.7]) {
      const result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', q))
      if (result && result.size <= 4100000) return result
    }
    throw Error('Image too large')
  } finally {
    image.close()
  }
}

type Lease = { url: string; expires: number }
type State = { photo: Blob; lease?: Lease; error?: string }

// Keep one link alive while switching between fullscreen and review.
export function usePhonePhoto(photo?: Blob) {
  const [state, setState] = useState<State>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    setState(undefined)
    if (!photo) return
    const id = crypto.randomUUID()
    const endpoint = hosted ? '/api/photo' : '/api/photo/' + id
    let headers = { 'X-Booth-Photo': hosted ? id : '1' }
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
        const body = await phoneCopy(blob)
        if (closed) return
        const send = () =>
          fetch(endpoint, {
            method: 'POST',
            body,
            headers,
            signal: AbortSignal.timeout(35000),
          })
        let res = await send()
        // Keep the captured JPEG through a temporary service failure. A fresh
        // key avoids reusing a partially written photo. Never retry a closed review.
        for (const delay of [650, 1600]) {
          if (!hosted || closed || res.status < 500) break
          revoke()
          await new Promise((resolve) => setTimeout(resolve, delay))
          if (closed) return
          headers = { 'X-Booth-Photo': crypto.randomUUID() }
          res = await send()
        }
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
          <small>
            {hosted
              ? 'Scan with your phone camera and open the link. Wi-Fi or mobile data works.'
              : 'Connect to the same Wi-Fi as the booth and scan with your phone camera.'}
          </small>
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
