// Source for the transparent animation, baked locally by tests/bake-stag.mjs.
// Distances are metres. The deer faces -X, with +Y up and the camera toward +Z.
import {
  BufferGeometry,
  Color,
  CatmullRomCurve3,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { rand, tau } from './art'
import { smooth } from './route'

const { sin, cos, PI } = Math
type Row = [number, number, number, number, number]
type V = [number, number, number]
type Mat = MeshStandardMaterial

function add<T extends Object3D>(p: Object3D, o: T, x = 0, y = 0, z = 0) {
  p.add(o)
  o.position.set(x, y, z)
  return o
}
const sphere = new SphereGeometry(1, 28, 20)
function oval(p: Object3D, m: Mat, x: number, y: number, z: number, w: number, h: number, d: number) {
  const a = add(p, new Mesh(sphere, m), x, y, z)
  a.scale.set(w, h, d)
  return a
}
function material(color: number, roughness = 0.86) {
  return new MeshStandardMaterial({ color, roughness, side: DoubleSide })
}

// Smooth cross sections along X or Y. The coat darkens along the spine and
// fades toward a pale belly. Shaping the sections keeps the joints rounded.
const spots = [
  [-0.24, 1.126, 0.021],
  [-0.15, 1.109, 0.026],
  [-0.05, 1.11, 0.018],
  [0.074, 1.101, 0.024],
  [0.21, 1.105, 0.019],
  [0.3, 1.103, 0.023],
  [0.415, 1.115, 0.022],
  [0.52, 1.12, 0.026],
  [0.61, 1.099, 0.019],
  [-0.18, 1.032, 0.02],
  [-0.076, 1.018, 0.026],
  [0.048, 1.036, 0.018],
  [0.167, 1.032, 0.028],
  [0.277, 1.014, 0.017],
  [0.367, 1.045, 0.022],
  [0.48, 1.026, 0.024],
  [0.59, 1.015, 0.026],
  [0.666, 1.041, 0.017],
  [-0.105, 0.94, 0.016],
  [0.015, 0.96, 0.022],
  [0.115, 0.935, 0.017],
  [0.327, 0.95, 0.018],
  [0.42, 0.962, 0.025],
  [0.53, 0.935, 0.018],
  [0.632, 0.95, 0.022],
  [0.465, 0.884, 0.016],
  [0.574, 0.868, 0.022],
]
function form(parent: Object3D, m: Mat, rows: Row[], vertical = false, belly = 0, spotted = false) {
  const axis = new CatmullRomCurve3(
    rows.map(([x, y, z]) => new Vector3(x, y, z)),
    false,
    'catmullrom',
    0.42,
  )
  const radii = new CatmullRomCurve3(
    rows.map(([, , , w, h], i) => new Vector3(w, h, i)),
    false,
    'catmullrom',
    0.42,
  )
  const n = rows.length * (spotted ? 20 : 4),
    s = spotted ? 200 : 36,
    points: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = axis.getPoint(t),
      r = radii.getPoint(t)
    for (let j = 0; j <= s; j++) {
      const a = (j * tau) / s,
        wide = Math.max(0.001, r.x) * cos(a),
        deep = Math.max(0.001, r.y) * sin(a)
      points.push(p.x + (vertical ? wide : 0), p.y + (vertical ? 0 : wide), p.z + deep)
      uv.push(t, j / s)
      const shade = 1 - 0.16 * Math.max(0, cos(a)),
        light = smooth((-cos(a) - 0.46) * 1.95) * belly
      colors.push(shade + light * 0.55, shade + light * 1.65, shade + light * 3.15)
      // Match the markings across the body and haunch seams in model space.
      if (spotted && Math.abs(p.z + deep) > 0.05) {
        const x = p.x + (vertical ? wide : 0),
          y = p.y + (vertical ? 0 : wide)
        for (const [cx, cy, radius] of spots) {
          if (Math.abs(cx - x) > radius + 0.008) continue
          const distance = Math.hypot((cx - x) * 0.89, cy - y)
          const mix = smooth((radius + 0.005 - distance) / 0.012)
          if (!mix) continue
          const k = colors.length - 3
          colors[k] += mix * 1.1
          colors[k + 1] += mix * 3.7
          colors[k + 2] += mix * 9
        }
      }
      const k = i * (s + 1) + j
      if (j < s && i < n) indices.push(k, k + 1, k + s + 1, k + 1, k + s + 2, k + s + 1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const fabric = m.clone()
  fabric.vertexColors = true
  return add(parent, new Mesh(g, fabric))
}

function antlers(head: Group) {
  const horn = material(0xba8b5e)
  horn.vertexColors = true
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = []
  const twig = (d: number, pts: V[], r: number) => {
    const path = new CatmullRomCurve3(pts.map(([x, y, z]) => new Vector3(x, y, d * z)))
    const n = 24,
      s = 10,
      base = positions.length / 3
    const { normals, binormals } = path.computeFrenetFrames(n, false)
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        center = path.getPointAt(t)
      const radius = r * (1 - 0.6 * t - 0.38 * t ** 5) * (1 + 0.06 * sin(76 * t))
      for (let j = 0; j < s; j++) {
        const a = (tau * j) / s,
          pt = center
            .clone()
            .addScaledVector(normals[i], cos(a) * radius)
            .addScaledVector(binormals[i], sin(a) * radius)
        positions.push(...pt.toArray())
        const color = new Color(0x755034)
          .lerp(new Color(0xffe7bf), 0.18 + 0.82 * t * t)
          .multiplyScalar(0.85 + rand(i + j) * 0.26)
        colors.push(...color.toArray())
        const k = base + i * s + j,
          l = base + i * s + ((j + 1) % s)
        if (i < n) indices.push(k, l, k + s, l, l + s, k + s)
      }
    }
  }
  for (const d of [-1, 1]) {
    twig(
      d,
      [
        [0, 0.096, 0.055],
        [-0.018, 0.215, 0.12],
        [0.043, 0.302, 0.207],
        [0.16, 0.365, 0.273],
        [0.313, 0.419, 0.31],
        [0.4, 0.51, 0.29],
      ],
      0.03,
    )
    twig(
      d,
      [
        [-0.01, 0.174, 0.105],
        [-0.114, 0.235, 0.142],
        [-0.191, 0.352, 0.141],
      ],
      0.018,
    )
    twig(
      d,
      [
        [0.018, 0.28, 0.19],
        [-0.056, 0.373, 0.247],
        [-0.074, 0.477, 0.27],
      ],
      0.019,
    )
    twig(
      d,
      [
        [0.111, 0.343, 0.251],
        [0.09, 0.458, 0.26],
        [0.125, 0.595, 0.21],
      ],
      0.018,
    )
    twig(
      d,
      [
        [0.24, 0.394, 0.29],
        [0.25, 0.475, 0.33],
        [0.222, 0.575, 0.36],
      ],
      0.016,
    )
    twig(
      d,
      [
        [0.312, 0.417, 0.305],
        [0.38, 0.443, 0.4],
        [0.436, 0.499, 0.428],
      ],
      0.013,
    )
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  add(head, new Mesh(geo, horn)).scale.set(0.96, 0.956, 1)
}

function meadow(scene: Scene) {
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let i = 0; i < 1450; i++) {
    const r = Math.sqrt(rand(i * 3 + 52)),
      a = rand(i * 11 + 62) * tau
    const x = -1.025 + 0.43 * r * cos(a),
      z = 0.305 * r * sin(a),
      h = (0.076 + 0.146 * rand(i + 91)) * (1.03 - 0.59 * r)
    const bend = (rand(i + 386) - 0.5) * 0.163 + 0.062 * cos(a) * r
    const w = 0.003 + 0.007 * rand(i + 147)
    const color = new Color([0x92b345, 0x597834, 0x739e35, 0xb4b952, 0x658c34, 0x486222][i % 6])
    const base = points.length / 3
    for (let j = 0; j <= 4; j++) {
      const t = j / 4
      for (const d of [-1, 1]) {
        points.push(x + bend * t * t + d * w * (1 - t), h * t, z + 0.031 * sin(a) * t)
        colors.push(
          ...color
            .clone()
            .multiplyScalar(0.16 + 0.96 * t)
            .toArray(),
        )
      }
      const k = base + j * 2
      if (j < 4) indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const m = material(0xffffff)
  m.vertexColors = true
  add(scene, new Mesh(geo, m))
  oval(scene, material(0x32421b), -1.025, 0, 0, 0.396, 0.012, 0.272)
}

export function makeStag() {
  const scene = new Scene()
  const canvas = document.createElement('canvas')
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(800, 700, false)
  const camera = new OrthographicCamera(-1.44, 1.44, 1.26, -1.26, 0.1, 20)
  camera.position.set(-0.39, 2.34, 9)
  camera.lookAt(-0.39, 1.09, 0)
  const key = new DirectionalLight(0xfff5e9, 2.25),
    rim = new DirectionalLight(0xffead6, 2.6)
  key.position.set(-4, 6, 3)
  rim.position.set(4, 4, -5)
  scene.add(new HemisphereLight(0xffffff, 0xb9b7af, 1.69), key, rim)
  const noise = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < noise.length; i += 4) {
    noise[i] = noise[i + 1] = noise[i + 2] = Math.min(255, 132 + rand(i) * 90 + rand(Math.floor(i / 8)) * 35)
    noise[i + 3] = 255
  }
  const tex = new DataTexture(noise, 256, 256)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(1.6, 2)
  tex.generateMipmaps = true
  tex.minFilter = LinearMipmapLinearFilter
  tex.needsUpdate = true
  const coat = material(0xb67a4e),
    dark = material(0x95613f),
    cream = material(0xf3d8ae),
    chest = material(0xa87550)
  for (const m of [coat, dark, cream, chest]) {
    m.map = tex
    m.bumpMap = tex
    m.bumpScale = 0.00046
  }
  const black = material(0x201919, 0.38),
    hoof = material(0x44322a),
    white = material(0xfff8e4)
  meadow(scene)
  form(
    scene,
    coat,
    [
      [-0.56, 0.923, 0, 0.005, 0.003],
      [-0.526, 0.925, 0, 0.155, 0.12],
      [-0.42, 0.928, 0, 0.256, 0.172],
      [-0.3, 0.936, 0, 0.281, 0.19],
      [-0.08, 0.924, 0, 0.25, 0.194],
      [0.18, 0.943, 0, 0.226, 0.181],
      [0.38, 0.967, 0, 0.204, 0.155],
      [0.56, 0.952, 0, 0.243, 0.202],
      [0.68, 0.966, 0, 0.219, 0.18],
      [0.767, 0.991, 0, 0.137, 0.092],
      [0.79, 1.016, 0, 0.003, 0.004],
    ],
    false,
    1,
    true,
  )
  oval(scene, cream, 0.723, 0.964, 0, 0.082, 0.177, 0.125)
  const tail = add(scene, new Group(), 0.738, 1.098, 0)
  oval(tail, cream, 0.06, -0.061, 0, 0.049, 0.105, 0.051).rotation.z = 0.59
  oval(tail, dark, 0.082, -0.054, 0, 0.041, 0.096, 0.052).rotation.z = 0.61
  for (const side of [-1, 1]) {
    const z = side * 0.102,
      shift = side * 0.055,
      hide = side === 1 ? coat : dark
    // Front cannon, carpus, elbow and shoulder.
    form(
      scene,
      hide,
      [
        [-0.368 + shift, 0.042, z, 0.028, 0.023],
        [-0.34 + shift, 0.102, z, 0.033, 0.027],
        [-0.345 + shift, 0.15, z, 0.023, 0.022],
        [-0.36 + shift, 0.316, z, 0.026, 0.025],
        [-0.375 + shift, 0.36, z, 0.036, 0.029],
        [-0.364 + shift, 0.424, z, 0.038, 0.032],
        [-0.332 + shift, 0.59, z, 0.063, 0.048],
        [-0.322 + shift, 0.694, z, 0.083, 0.061],
        [-0.35, 0.829, z, 0.124, 0.083],
        [-0.354, 0.95, z, 0.138, 0.088],
        [-0.325, 1.118, z, 0.057, 0.032],
        [-0.304, 1.153, z, 0.002, 0.002],
      ],
      true,
    )
    // Hind hock, stifle and haunch.
    form(
      scene,
      hide,
      [
        [0.579 - shift, 0.04, z, 0.03, 0.022],
        [0.61 - shift, 0.103, z, 0.034, 0.029],
        [0.612 - shift, 0.16, z, 0.023, 0.022],
        [0.645 - shift, 0.355, z, 0.031, 0.026],
        [0.664 - shift, 0.401, z, 0.045, 0.037],
        [0.636 - shift, 0.467, z, 0.056, 0.046],
        [0.545 - shift, 0.6, z, 0.093, 0.064],
        [0.522 - shift, 0.697, z, 0.124, 0.078],
        [0.563, 0.846, z, 0.176, 0.111],
        [0.559, 0.999, z, 0.18, 0.109],
        [0.552, 1.12, z, 0.124, 0.062],
        [0.545, 1.17, z, 0.003, 0.002],
      ],
      true,
      0,
      true,
    )
    for (const x of [-0.381 + shift, 0.567 - shift]) {
      for (const d of [-1, 1])
        oval(scene, hoof, x, 0.033, z + 0.015 * d, 0.049, 0.029, 0.02).rotation.z = 0.34
    }
  }

  const neck = add(scene, new Group(), -0.363, 0.958, 0)
  form(
    neck,
    chest,
    [
      [-0.805, 0, 0, 0.002, 0.002],
      [-0.755, 0.005, 0, 0.072, 0.064],
      [-0.627, 0.008, 0, 0.088, 0.077],
      [-0.48, 0.002, 0, 0.109, 0.084],
      [-0.312, 0.002, 0, 0.14, 0.115],
      [-0.145, 0, 0, 0.19, 0.145],
      [-0.042, 0, 0, 0.22, 0.162],
      [0.082, 0, 0, 0.181, 0.145],
      [0.16, 0, 0, 0.003, 0.003],
    ],
    false,
    0.74,
  )
  // Velvet collar with two narrow gold edges. The bell swings under gravity.
  const velvet = material(0xc10924, 0.6)
  const brass = material(0xffb931, 0.26)
  brass.metalness = 0.26
  const band = (m: Mat, x: number, end: number, extra: number) => {
    const section = (u: number): Row => [
      u,
      0.002,
      0,
      0.117 + (u + 0.48) * 0.19 + extra,
      0.095 + (u + 0.48) * 0.187 + extra,
    ]
    form(neck, m, [section(x), section(end)])
  }
  band(velvet, -0.494, -0.386, 0)
  for (const u of [-0.494, -0.397]) band(brass, u, u + 0.011, 0.002)
  const bell = add(neck, new Group(), -0.44, -0.067, 0.091)
  oval(bell, brass, 0, -0.03, 0, 0.012, 0.04, 0.012)
  oval(bell, brass, 0, -0.083, 0, 0.049, 0.047, 0.049)
  oval(bell, brass, 0, -0.08, 0, 0.054, 0.008, 0.054)
  oval(bell, hoof, 0, -0.101, 0.044, 0.007, 0.015, 0.004)
  const head = add(neck, new Group(), -0.719, 0, 0)
  form(
    head,
    coat,
    [
      [-0.38, -0.081, 0, 0.018, 0.027],
      [-0.341, -0.08, 0, 0.052, 0.052],
      [-0.276, -0.057, 0, 0.062, 0.06],
      [-0.2, -0.03, 0, 0.079, 0.07],
      [-0.13, 0.003, 0, 0.11, 0.087],
      [-0.052, 0.013, 0, 0.124, 0.103],
      [0.04, 0.012, 0, 0.111, 0.089],
      [0.107, 0.004, 0, 0.062, 0.068],
      [0.124, 0, 0, 0.001, 0.002],
    ],
    false,
    0.75,
  )
  const jaw = add(head, new Group(), -0.074, -0.043, 0)
  oval(jaw, cream, -0.153, -0.056, 0, 0.143, 0.035, 0.053).rotation.z = 0.18
  oval(jaw, hoof, -0.227, -0.055, 0, 0.072, 0.009, 0.055).rotation.z = 0.12
  oval(head, black, -0.369, -0.076, 0, 0.035, 0.033, 0.054)
  const ears: Group[] = [],
    eyes: Group[] = []
  for (const d of [-1, 1]) {
    oval(head, black, -0.382, -0.069, 0.042 * d, 0.019, 0.013, 0.009)
    const eye = add(head, new Group(), -0.135, 0.025, 0.081 * d)
    oval(eye, cream, -0.005, -0.004, 0, 0.047, 0.026, 0.012).rotation.z = 0.19
    oval(eye, dark, 0, 0.006, d * 0.006, 0.039, 0.025, 0.014)
    oval(eye, black, -0.006, 0, d * 0.014, 0.024, 0.019, 0.012)
    oval(eye, white, -0.014, 0.006, 0.025 * d, 0.005, 0.005, 0.003)
    eyes.push(eye)
    const ear = add(head, new Group(), 0.037, 0.055, d * 0.064)
    oval(ear, dark, 0.085, 0, 0, 0.121, 0.052, 0.033)
    oval(ear, cream, 0.089, 0.004, 0.018 * d, 0.094, 0.036, 0.018)
    oval(ear, chest, 0.072, 0.004, 0.026 * d, 0.064, 0.022, 0.014)
    ears.push(ear)
  }
  antlers(head)
  const stem = add(jaw, new Group(), -0.303, -0.068, 0)
  for (let i = 0; i < 4; i++)
    oval(stem, material(0x80a03d), -0.037, -0.034 + i * 0.009, i * 0.008, 0.087, 0.004, 0.006).rotation.z =
      0.54 - i * 0.22
  return (t: number) => {
    // Two foraging intervals. Keep the feet planted, rotate at the neck
    // base and poll independently, and bring the muzzle into the grass.
    const pulse = (start: number, end: number, fade: number) =>
      smooth((t - start) / fade) * smooth((end - t) / fade)
    const down = pulse(0.38, 6.35, 1.44) + pulse(9.32, 14.97, 1.52)
    const look = pulse(5.72, 9.62, 1.32)
    const bite = sin(tau * t * 1.31)
    const headPitch = 0.14 + 0.08 * sin((t * tau) / 4) + down * (0.74 + 0.039 * bite)
    const yaw = 0.21 + 0.09 * sin((t * tau) / 4) + look * (1.34 + 0.18 * sin((t * tau) / 2)) - 0.14 * down
    const pitch = 1.01 - down * 1.874 + 0.024 * sin((t * tau) / 4) + 0.021 * down * bite
    neck.rotation.order = 'YXZ'
    neck.rotation.y = 0.09 * sin((t * tau) / 8)
    neck.rotation.z = -pitch
    bell.rotation.z = pitch + 0.12 * sin(t * tau) + 0.11 * down * bite
    head.rotation.order = 'ZYX'
    head.rotation.z = pitch + headPitch
    head.rotation.y = yaw
    head.rotation.x = 0.069 * cos((t * tau) / 4)
    jaw.rotation.z = 0.065 * (0.5 + 0.5 * cos(t * tau * 1.5)) * (down + 0.58 * look)
    stem.visible = (t > 5.3 && t < 7.45) || (t > 13.86 && t < 15.59)
    const chew = 1 - pulse(5.3, 7.45, 0.24) - pulse(13.86, 15.59, 0.19)
    stem.scale.setScalar(1 - chew)
    tail.rotation.z = 0.045 * sin((t * tau) / 4) + 0.47 * pulse(7.3, 8.05, 0.28)
    for (let i = 0; i < 2; i++) {
      const side = 2 * i - 1
      ears[i].rotation.z =
        0.45 + 0.19 * sin((t * tau) / 4 + i) + 0.41 * pulse(6.52 + i * 0.44, 7.22 + i * 0.44, 0.23)
      ears[i].rotation.y = -side * (0.61 + 0.13 * cos((t * tau) / 2 + i))
      eyes[i].scale.y =
        1 - 0.93 * (pulse(2.3, 2.6, 0.13) + pulse(7.65, 7.91, 0.12) + pulse(11.35, 11.62, 0.13))
    }
    renderer.render(scene, camera)
    return canvas
  }
}
