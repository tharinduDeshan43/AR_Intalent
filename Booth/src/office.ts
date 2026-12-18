import { defaults, type Config, type Point } from './calibration.ts'

// Measured in the USB camera's uncropped 1920 × 1080 image. Never store a guest frame.
const point = (x: number, y: number): Point => [x / 1920, y / 1080]
const poly = (...coordinates: number[][]) => coordinates.map(([x, y]) => point(x, y))
export function isOfficeCamera(label: string, w: number, h: number) {
  return /\bUSB Camera\b|0c45:6366/i.test(label) && Math.abs(w / h - 16 / 9) < 0.04
}

export const scarves = {
  'Left snowman': point(1404, 509),
  'Middle snowman': point(1549, 513),
  'Right snowman': point(1782, 524),
}
export function officeConfig(): Config {
  const c = defaults()
  c.floorVersion = 2
  c.paths = {
    'Chair zone': poly([931, 516], [1188, 516], [1214, 735], [906, 735]),
    Chair: poly(
      [953, 495],
      [967, 414],
      [1174, 414],
      [1225, 527],
      [1225, 874],
      [1170, 1046],
      [894, 1046],
      [914, 865],
      [926, 712],
    ),
    // In the standing photo the center upright slopes to the right. Adjacent
    // panes meet at the rails. The luminance mask preserves the dark frames.
    'Window 1': poly([89, 0], [466, 0], [477, 214], [96, 162]),
    'Window 2': poly([466, 0], [914, 0], [913, 275], [477, 214]),
    'Window 3': poly([96, 162], [477, 214], [490, 416], [104, 407]),
    'Window 4': poly([477, 214], [913, 275], [911, 428], [490, 416]),
    'Window 5': poly([104, 407], [490, 416], [507, 737], [112, 782]),
    'Window 6': poly([490, 416], [911, 428], [907, 693], [507, 737]),
    Floor: poly(
      [0, 933],
      [222, 895],
      [505, 898],
      [753, 921],
      [892, 911],
      [930, 983],
      [1175, 962],
      [1220, 958],
      [1260, 947],
      [1920, 1030],
      [1920, 1080],
      [0, 1080],
    ),
    Cabinet: poly([1260, 791], [1919, 884], [1919, 1079], [1640, 1079], [1260, 978]),
  }
  c.layers.Santa = { ...c.layers.Santa, pos: point(566, 986), size: 2.15 }
  c.layers.Deer = { ...c.layers.Deer, pos: point(1520, 1044), size: 1.88 }
  for (const key of Object.keys(scarves) as (keyof typeof scarves)[]) c.layers[key].pos = [...scarves[key]]
  c.layers['Christmas tree'].pos = point(335, 816)
  c.layers['Christmas tree'].size = 1.22
  c.layers.Garland.pos = point(556, 77)
  c.layers['Cabinet lights'].pos = point(1585, 838)
  c.layers['Wall lights'].pos = point(1540, 365)
  c.layers['Window snow'].opacity = 0.78
  c.layers['Floor snow'].opacity = 0.84
  return c
}

// Refine the measured sides once on connection, before the frost is drawn.
// Look for a repeated bright-to-dark boundary in the reduced glass mask.
// Furniture or guests can obscure an edge, so weak evidence keeps the preset.
export function fitGlass(paths: Config['paths'], rgba: Uint8ClampedArray) {
  const stock = officeConfig().paths
  const panes = ['Window 1', 'Window 2', 'Window 3', 'Window 4', 'Window 5', 'Window 6'] as const
  if (panes.some((k) => JSON.stringify(paths[k]) !== JSON.stringify(stock[k]))) return paths
  const edge = (left: boolean) => {
    let best = 30,
      shift = 0
    const sign = left ? 1 : -1
    for (let dx = -22; dx <= 28; dx++) {
      let votes = 0
      for (let y = 12; y < 160; y++) {
        const x = Math.round(left ? 22 + y * 0.03 : 228 - y * 0.01) + dx
        const i = 4 * (480 * y + x) + 3
        if (
          rgba[i + sign * 8] > 145 &&
          rgba[i + sign * 16] > 100 &&
          rgba[i - sign * 8] < 32 &&
          rgba[i - sign * 12] < 32
        )
          votes++
      }
      const score = votes - Math.abs(dx) * 0.45
      if (score > best) {
        shift = dx
        best = score
      }
    }
    return best > 30 ? (shift + (left ? -5 : 2)) / 480 : 0
  }
  const left = edge(true),
    right = edge(false)
  if (!left && !right) return paths
  const adjusted = { ...paths }
  for (const key of panes)
    adjusted[key] = paths[key].map(([x, y]) => [x + (x < 0.15 ? left : x > 0.4 ? right : 0), y])
  return adjusted
}
