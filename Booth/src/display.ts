export class Audience {
  win?: Window
  ctx?: CanvasRenderingContext2D
  hint?: HTMLDivElement
  timer?: HTMLDivElement
  key = (k: string) => {}
  blank() {
    if (this.win && !this.win.closed && this.ctx) {
      this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height)
      this.hint!.textContent = ''
      this.timer!.textContent = ''
    }
  }
  open() {
    if (this.win && !this.win.closed) {
      this.win.focus()
      return true
    }
    const w = window.open('', '_blank', 'popup,width=1080,height=720')
    if (!w) return false
    this.win = w
    const d = w.document
    d.title = 'Christmas Photo Booth • Audience'
    d.body.innerHTML = '<canvas></canvas><div id="hint"></div><div id="timer"></div>'
    const style = d.createElement('style')
    style.textContent = `body{margin:0;display:grid;place-items:center;height:100vh;overflow:hidden;background:radial-gradient(circle at 31% 38%,#ffd98180 1px,transparent 2px) 0 0/157px 171px,radial-gradient(circle at 60% 68%,#fff4c766 1px,transparent 2px) 0 0/109px 87px,radial-gradient(ellipse,#21503c,#061a14);cursor:none}canvas{width:100vw;height:100vh;object-fit:contain}div{position:fixed;color:#fff7de;font:600 2.2vw Segoe UI,sans-serif;text-shadow:0 2px 8px #000;background:#08261cdb;padding:.5em 1em;border-radius:2em;bottom:4%}#timer{bottom:auto;font-size:12vw;background:none}div:empty{display:none}`
    d.head.append(style)
    this.ctx = d.querySelector('canvas')!.getContext('2d')!
    this.hint = d.querySelector('#hint')!
    this.timer = d.querySelector('#timer')!
    d.onkeydown = (ev) => {
      if (!ev.repeat && !ev.ctrlKey && !ev.altKey && !ev.metaKey) this.key(ev.key.toLowerCase())
    }
    d.ondblclick = () => {
      if (d.fullscreenElement) d.exitFullscreen()
      else d.documentElement.requestFullscreen()
    }
    return true
  }
  paint(source: HTMLCanvasElement, msg: string, num: string) {
    if (!this.win || this.win.closed || !this.ctx) return
    const { canvas } = this.ctx
    if (canvas.width !== source.width || canvas.height !== source.height) {
      canvas.width = source.width
      canvas.height = source.height
    }
    this.ctx.drawImage(source, 0, 0)
    if (this.hint!.textContent !== msg) this.hint!.textContent = msg
    if (this.timer!.textContent !== num) this.timer!.textContent = num
  }
  close() {
    this.win?.close()
    this.win = undefined
  }
}
