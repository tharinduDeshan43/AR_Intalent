export type Point = [number, number]
export const W = 1280,
  H = 963
export const normalize = ([x, y]: number[]): Point => [x / W, y / H]
export const pixel = ([x, y]: Point): Point => [x * W, y * H]
export type Layer = { pos: Point; size: number; angle: number; opacity: number; visible: boolean }
function at(x: number, y: number): Layer {
  return { pos: normalize([x, y]), size: 1, angle: 0, opacity: 1, visible: true }
}
const decorations = {
  'Christmas tree': { ...at(270, 686), size: 1.1 },
  Garland: at(420, 60),
  'Cabinet lights': at(1040, 633),
  'Wall lights': at(1068, 271),
  'Left snowman': at(919, 477),
  'Middle snowman': at(997, 484),
  'Right snowman': at(1165, 511),
}
export const original = {
  Santa: { ...at(409, 831), size: 1.35 },
  Deer: at(640, 689),
  'Window snow': { ...at(398, 299), opacity: 0.69 },
  'Floor snow': { ...at(600, 765), opacity: 0.44 },
  ...decorations,
}
export type Key = keyof typeof original
const points = (...v: number[][]) => v.map(normalize)
export const shapes = {
  'Chair zone': points([337, 325], [505, 325], [527, 562], [344, 562]),
  Chair: points(
    [342, 477],
    [354, 470],
    [464, 465],
    [474, 473],
    [475, 504],
    [509, 520],
    [510, 579],
    [471, 589],
    [489, 658],
    [482, 660],
    [458, 590],
    [411, 595],
    [399, 674],
    [390, 674],
    [397, 597],
    [376, 599],
    [353, 579],
  ),
  'Window 1': points([109, 1], [399, 56], [405, 210], [121, 190]),
  'Window 2': points([414, 59], [666, 108], [666, 242], [419, 215]),
  'Window 3': points([123, 204], [406, 228], [413, 396], [140, 401]),
  'Window 4': points([421, 233], [662, 256], [662, 387], [432, 389]),
  'Window 5': points([140, 411], [414, 407], [420, 571], [155, 598]),
  'Window 6': points([431, 406], [667, 400], [667, 537], [437, 569]),
  Floor: points(
    [0, 788],
    [165, 690],
    [518, 620],
    [685, 592],
    [805, 634],
    [805, 693],
    [1200, 902],
    [1280, 890],
    [1280, 963],
    [0, 963],
  ),
  Cabinet: points([804, 580], [1280, 703], [1280, 895], [1204, 899], [804, 691]),
}
export type Shape = keyof typeof shapes
export type Config = {
  floorVersion?: number
  layers: Record<Key, Layer>
  paths: Record<Shape, Point[]>
  mirror: boolean
  zoom: number
  panX: number
  panY: number
}
export function defaults(): Config {
  return structuredClone({
    layers: original,
    paths: shapes,
    mirror: false,
    zoom: 1,
    panX: 0,
    panY: 0,
  })
}
export function parse(s: string, preset?: Config): Config {
  const c = JSON.parse(s),
    finite = (v: number, n = 4) => Number.isFinite(v) && Math.abs(v) <= n,
    pt = (a: any) => Array.isArray(a) && a.length === 2 && a.every((v) => finite(v, 2))
  // Carry the existing camera masks and framing forward from the decorated booth.
  if (c.layers?.Fir && !c.layers.Santa) {
    c.layers = structuredClone(preset?.layers ?? original)
    c.paths = Object.fromEntries(Object.keys(shapes).map((k) => [k, c.paths[k]]))
    delete c.title
    delete c.script
    delete c.train
  }
  for (const key of Object.keys(decorations) as (keyof typeof decorations)[]) {
    c.layers[key] ??= structuredClone(preset?.layers[key] ?? decorations[key])
  }
  // Move the old demo route out of the window without resetting a custom path.
  if (
    !c.floorVersion &&
    !preset?.floorVersion &&
    c.layers.Santa?.pos?.[0] === 409 / W &&
    c.layers.Santa.pos[1] === 539 / H
  ) {
    c.layers.Santa.pos = [...original.Santa.pos]
    if (c.layers.Santa.size === 1) c.layers.Santa.size = original.Santa.size
  }
  // USB v1 saved Santa in the glass. Upgrade only the walking routes and keep all
  // calibrated camera geometry, visibility switches and custom snow settings.
  if (preset?.floorVersion === 2 && !c.floorVersion && !c.layers.Greeting) {
    for (const key of ['Santa', 'Deer'] as const) {
      c.layers[key] = { ...structuredClone(preset.layers[key]), visible: c.layers[key].visible }
    }
    if (c.layers['Floor snow'].opacity === 0.4) c.layers['Floor snow'].opacity = 0
  }
  // Keep individually calibrated panes. Only replace the previous stock masks.
  if (preset?.floorVersion === 2) {
    const pane = (...pts: number[][]) => pts.map(([x, y]) => [x / 1920, y / 1080])
    const oldGlass = {
      'Window 1': pane([164, 0], [548, 0], [548, 201], [164, 143]),
      'Window 2': pane([562, 0], [807, 0], [968, 43], [968, 261], [562, 207]),
      'Window 3': pane([166, 169], [547, 227], [547, 506], [165, 500]),
      'Window 4': pane([570, 235], [949, 292], [946, 503], [570, 493]),
      'Window 5': pane([165, 520], [532, 525], [532, 815], [166, 856]),
      'Window 6': pane([564, 526], [949, 533], [948, 773], [564, 815]),
    }
    for (const key of Object.keys(oldGlass) as (keyof typeof oldGlass)[]) {
      if (JSON.stringify(c.paths[key]) === JSON.stringify(oldGlass[key]))
        c.paths[key] = structuredClone(preset.paths[key])
    }
  }
  delete c.layers.Greeting
  // Upgrade the disabled USB dusting once. Keep manually traced paths and
  // respect subsequent edits, including setting the new snow back to zero.
  if (preset?.floorVersion === 2 && !c.floorVersion) {
    const legacyFloor = [
      [880, 925],
      [903, 911],
      [930, 983],
      [1175, 962],
      [1220, 958],
      [1260, 986],
      [1582, 1079],
      [872, 1079],
    ]
    if (
      c.paths.Floor.length === legacyFloor.length &&
      legacyFloor.every(([x, y], i) => c.paths.Floor[i][0] === x / 1920 && c.paths.Floor[i][1] === y / 1080)
    ) {
      c.paths.Floor = structuredClone(preset.paths.Floor)
    }
    if (c.layers['Floor snow'].opacity === 0)
      c.layers['Floor snow'].opacity = preset.layers['Floor snow'].opacity
    c.floorVersion = 2
  }
  if (
    !Object.keys(original).every((k) => {
      const l = c.layers[k]
      return (
        pt(l.pos) &&
        finite(l.size) &&
        l.size > 0 &&
        finite(l.angle, 360) &&
        finite(l.opacity, 1) &&
        typeof l.visible === 'boolean'
      )
    }) ||
    !Object.keys(shapes).every(
      (k) =>
        Array.isArray(c.paths[k]) &&
        c.paths[k].length >= 3 &&
        c.paths[k].length <= 200 &&
        c.paths[k].every(pt),
    ) ||
    typeof c.mirror !== 'boolean' ||
    !finite(c.zoom, 2) ||
    c.zoom < 1 ||
    !finite(c.panX, 1) ||
    !finite(c.panY, 1)
  )
    throw Error('Invalid calibration')
  return c
}
export function read(id: string, fallback: Config = defaults()) {
  try {
    return parse(localStorage.getItem(id) || '', fallback)
  } catch {
    return structuredClone(fallback)
  }
}
export function project(c: Config, p: Point, inverse = false): Point {
  const { zoom: z, mirror: m, panX: x, panY: y } = c
  const a = ((1 - z) * (1 + x)) / 2,
    b = ((1 - z) * (1 + y)) / 2
  if (inverse) return [((m ? 1 - p[0] : p[0]) - a) / z, (p[1] - b) / z]
  return [m ? 1 - a - z * p[0] : a + z * p[0], b + z * p[1]]
}
export function inside(pt: Point, path: Point[]) {
  let hit = false
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    const [x, y] = path[i],
      [u, v] = path[j]
    if (y > pt[1] !== v > pt[1] && pt[0] < ((u - x) * (pt[1] - y)) / (v - y) + x) hit = !hit
  }
  return hit
}
