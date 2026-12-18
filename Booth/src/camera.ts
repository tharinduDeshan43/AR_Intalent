export class Camera {
  video = document.createElement('video')
  stream?: MediaStream
  settings: MediaTrackSettings = {}
  constructor() {
    this.video.muted = true
    this.video.playsInline = true
  }
  stop() {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = undefined
    this.video.srcObject = null
    this.settings = {}
  }
  async start(deviceId: string, onLost: () => void) {
    this.stop()
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error('Open on localhost in Chrome or Edge to use the camera.')
    try {
      const stream = (this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30 },
          deviceId: deviceId ? { exact: deviceId } : undefined,
        },
      }))
      const track = stream.getVideoTracks()[0]
      track.onended = () => {
        if (this.stream === stream) onLost()
      }
      this.video.srcObject = stream
      await this.video.play()
      if (track.readyState === 'ended') throw Error('Camera disconnected')
      this.settings = track.getSettings()
      return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput')
    } catch (e) {
      console.warn('Camera failed', String(e))
      this.stop()
      const name = (e as Error).name
      throw Error(
        name === 'NotAllowedError'
          ? 'Camera blocked. Allow camera access in site settings and start again.'
          : name === 'NotFoundError' || name === 'OverconstrainedError'
            ? 'No matching camera. Connect the USB camera and select Default.'
            : 'Camera unavailable. Close other camera apps, reconnect the cable and try again.',
      )
    }
  }
}
