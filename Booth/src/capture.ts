export type Mode = 'Photo' | 'Video' | 'Both'
export type Take = { jpeg?: Blob; photo?: string; video?: string; ext: string; name: string; mode: Mode }
export const now = () => performance.now() / 1000
export const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
export function photo(c: HTMLCanvasElement) {
  return new Promise<Blob>((ok, no) =>
    c.toBlob((b) => (b ? ok(b) : no(Error('Image capture failed. Try again.'))), 'image/jpeg', 0.97),
  )
}
export function record(c: HTMLCanvasElement) {
  const mime =
    typeof MediaRecorder !== 'undefined' &&
    [
      'video/mp4;codecs=avc1.42E028',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ].find((m) => MediaRecorder.isTypeSupported(m))
  if (!mime || !c.captureStream)
    throw Error('Recording unavailable. Try current Chrome or Edge, or use Photo.')
  const stream = c.captureStream(30),
    parts: Blob[] = []
  const release = () => stream.getTracks().forEach((t) => t.stop())
  try {
    const r = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12500000 })
    const done = new Promise<Blob>((resolve) => {
      r.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      r.onerror = () => {
        release()
        resolve(new Blob())
      }
      r.onstop = () => {
        release()
        resolve(new Blob(parts, { type: r.mimeType || mime }))
      }
    })
    const started = new Promise<void>((ok, fail) => {
      const id = setTimeout(
        () => fail(Error('Video did not start. Close other camera apps and try again.')),
        9000,
      )
      r.onstart = () => {
        clearTimeout(id)
        ok()
      }
    })
    r.start()
    const finish = async () => {
      if (r.state !== 'inactive') r.stop()
      const b = await done
      if (!b.size) throw Error('Video encoder failed. Close other tabs and try again in Chrome or Edge.')
      return b
    }
    return Object.assign(finish, { started })
  } catch {
    release()
    throw Error('Video could not start. Try Photo or another browser.')
  }
}
export function clear(t?: Take) {
  if (t?.photo) URL.revokeObjectURL(t.photo)
  if (t?.video) URL.revokeObjectURL(t.video)
}
export function download(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
}
