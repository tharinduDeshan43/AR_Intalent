import { defaults, type Config, type Point } from './calibration.ts'

// Measured in the USB camera's uncropped 1920 × 1080 image. Never store a guest frame.
const point = (x: number, y: number): Point => [x / 1920, y / 1080]
const poly = (...coordinates: number[][]) => coordinates.map(([x, y]) => point(x, y))
export function isOfficeCamera(label: string, w: number, h: number) {
  return /\bUSB Camera\b|0c45:6366/i.test(label) && Math.abs(w / h - 16 / 9) < 0.04
}

export function officeConfig(): Config {
  const c = defaults()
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
    'Window 1': poly([164, 0], [548, 0], [548, 201], [164, 143]),
    'Window 2': poly([562, 0], [807, 0], [968, 43], [968, 261], [562, 207]),
    'Window 3': poly([166, 169], [547, 227], [547, 506], [165, 500]),
    'Window 4': poly([570, 235], [949, 292], [946, 503], [570, 493]),
    'Window 5': poly([165, 520], [532, 525], [532, 815], [166, 856]),
    'Window 6': poly([564, 526], [949, 533], [948, 773], [564, 815]),
    Floor: poly(
      [880, 925],
      [903, 911],
      [930, 983],
      [1175, 962],
      [1220, 958],
      [1260, 986],
      [1582, 1079],
      [872, 1079],
    ),
    Cabinet: poly([1260, 791], [1919, 884], [1919, 1079], [1640, 1079], [1260, 978]),
  }
  c.layers.Santa = { ...c.layers.Santa, pos: point(566, 986), size: 2.15 }
  c.layers.Deer = { ...c.layers.Deer, pos: point(1520, 1044), size: 1.88 }
  c.layers.Greeting = { ...c.layers.Santa, pos: point(1540, 365), size: 1 }
  c.layers['Window snow'].opacity = 0.78
  c.layers['Floor snow'].opacity = 0
  return c
}
