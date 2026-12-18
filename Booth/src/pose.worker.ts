import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
let pose: PoseLandmarker
self.onmessage = async ({ data }) => {
  try {
    if (data === 'start') {
      pose = await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/wasm'), {
        baseOptions: { modelAssetPath: '/pose.task', delegate: 'CPU' },
        runningMode: 'VIDEO',
        numPoses: 1,
        outputSegmentationMasks: true,
        minPoseDetectionConfidence: 0.55,
        minTrackingConfidence: 0.55,
      })
      self.postMessage('ready')
      return
    }
    const frame: ImageBitmap = data.frame
    try {
      pose.detectForVideo(frame, data.t, (res) => {
        const m = res.segmentationMasks?.[0]
        const mask = m && { pixels: m.getAsFloat32Array().slice(), width: m.width, height: m.height }
        self.postMessage({ mask, a: res.landmarks[0] || [] })
      })
    } finally {
      frame.close()
    }
  } catch (e) {
    console.error(e)
    self.postMessage('failed')
  }
}
