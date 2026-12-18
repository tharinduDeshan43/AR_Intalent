import {
  Color,
  DataTexture,
  RepeatWrapping,
  LinearMipmapLinearFilter,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  LatheGeometry,
  Vector2,
  Vector3,
  TorusGeometry,
  BoxGeometry,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
  HemisphereLight,
  DirectionalLight,
  InstancedMesh,
  Object3D,
  CatmullRomCurve3,
  TubeGeometry,
  BufferGeometry,
  type Material,
  type Object3D as Parent,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rand, tau, glow, type C } from './art'
import { gesture, smooth, type Motion } from './route'

const { sin, cos, acos, atan2, PI } = Math
// Model space is in metres, +Y up and +Z forward. All geometry is local.
function model() {
  const root = new Group()
  const mat = (color: number, roughness = 0.86, metalness = 0) =>
    new MeshStandardMaterial({ color, roughness, metalness })
  const velvet = mat(0x9e1020),
    folds = mat(0x77101b),
    fur = mat(0xfff5db),
    hair = mat(0xfff9e9),
    leather = mat(0x281b19, 0.47),
    sole = mat(0x110e0d),
    brass = mat(0xe7b04a, 0.32, 0.54),
    skin = mat(0xe9a47f),
    rosy = mat(0xd98169),
    eye = mat(0x352822, 0.25),
    wool = mat(0x49302b),
    sack = mat(0x7e4730),
    cord = mat(0xc8985e)
  // Fine material grain stays fixed to the moving fabric in UV space.
  const grain = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < grain.length; i += 4) {
    const a = rand(i) * 0.74 + rand(Math.floor(i / 16)) * 0.26
    grain[i] = grain[i + 1] = grain[i + 2] = Math.round(130 + 125 * a)
    grain[i + 3] = 255
  }
  const weave = new DataTexture(grain, 256, 256)
  weave.wrapS = weave.wrapT = RepeatWrapping
  weave.generateMipmaps = true
  weave.minFilter = LinearMipmapLinearFilter
  weave.repeat.set(2, 1)
  weave.needsUpdate = true
  for (const material of [velvet, folds, fur, hair, sack, wool]) {
    material.map = weave
    material.bumpMap = weave
    material.bumpScale = 0.0014
  }
  const sphere = new SphereGeometry(1, 24, 18)
  function add<T extends Object3D>(parent: Parent, item: T, x: number, y: number, z: number) {
    parent.add(item)
    item.position.set(x, y, z)
    return item
  }
  function oval(p: Parent, m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const item = add(p, new Mesh(sphere, m), x, y, z)
    item.scale.set(w, h, d)
    return item
  }
  function box(p: Parent, m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    return add(p, new Mesh(new BoxGeometry(w, h, d), m), x, y, z)
  }
  function profile(p: Parent, m: Material, rows: number[][], depth = 1) {
    const g = new LatheGeometry(
      rows.map(([y, r]) => new Vector2(r, y)),
      48,
    )
    if (m === velvet || m === folds) {
      const pos = g.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          z = pos.getZ(i),
          y = pos.getY(i),
          a = atan2(x, z)
        const r =
          1 + 0.014 * sin(a * 13 + y * 5) + 0.009 * sin(9 * a - y * 12) + 0.012 * sin(y * 39 + 3 * sin(a * 4))
        pos.setXYZ(i, x * r, y, z * r)
      }
      g.computeVertexNormals()
    }
    const body = add(p, new Mesh(g, m), 0, 0, 0)
    body.scale.z = depth
    return body
  }
  function ring(p: Parent, m: Material, y: number, r: number, s: number, depth = 1) {
    const a = add(p, new Mesh(new TorusGeometry(r, s, 10, 52), m), 0, y, 0)
    a.rotation.x = PI / 2
    a.scale.y = depth
    return a
  }
  // Break up the silhouettes of the wool trim with small irregular tufts.
  function trim(p: Parent, y: number, r: number, s: number, depth = 1) {
    ring(p, fur, y, r, s * 0.93, depth)
    const count = Math.ceil(((116 * r) / s) * 1.26)
    const tufts = add(p, new InstancedMesh(new SphereGeometry(1, 5, 3), fur, count), 0, y, 0)
    const item = new Object3D()
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        b = rand(i + 32) * tau,
        q = r + cos(b) * s * 0.89
      item.position.set(q * sin(a), sin(b) * s * 0.89, q * cos(a) * depth)
      item.scale.setScalar((0.095 + 0.12 * rand(i)) * s)
      item.updateMatrix()
      tufts.setMatrixAt(i, item.matrix)
      tufts.setColorAt(i, new Color().setScalar(0.7 + rand(i + 44) * 0.3))
    }
  }
  function curve(pts: number[][], r: number) {
    return new TubeGeometry(
      new CatmullRomCurve3(pts.map(([x, y, z]) => new Vector3(x, y, z))),
      12,
      r,
      6,
      false,
    )
  }
  const body = add(root, new Group(), 0, 0.84, 0)
  profile(
    body,
    velvet,
    [
      [-0.195, 0],
      [-0.195, 0.304],
      [-0.14, 0.312],
      [-0.045, 0.302],
      [0.02, 0.31],
      [0.092, 0.317],
      [0.15, 0.298],
      [0.208, 0.277],
      [0.29, 0.286],
      [0.43, 0.278],
      [0.515, 0.252],
      [0.56, 0.185],
      [0.6, 0.08],
      [0.6, 0],
    ],
    0.92,
  )
  trim(body, -0.145, 0.307, 0.048, 0.92)
  oval(body, fur, 0, -0.009, 0.279, 0.039, 0.14, 0.022)
  oval(body, fur, 0, 0.364, 0.246, 0.036, 0.16, 0.025)
  for (const y of [0.013, 0.322, 0.42]) oval(body, brass, 0, y, y < 0.1 ? 0.31 : 0.276, 0.014, 0.014, 0.012)
  profile(
    body,
    leather,
    [
      [0.123, 0.295],
      [0.124, 0.32],
      [0.215, 0.291],
      [0.216, 0.263],
    ],
    0.93,
  )
  for (const d of [-1, 1]) {
    box(body, brass, d * 0.069, 0.17, 0.286, 0.014, 0.099, 0.021)
    box(body, brass, 0, 0.17 + d * 0.047, 0.286, 0.15, 0.014, 0.021)
    box(body, leather, d * 0.143, 0.166, 0.252, 0.022, 0.108, 0.03).rotation.y = d * 0.53
  }
  box(body, brass, 0.033, 0.17, 0.305, 0.087, 0.009, 0.01)
  trim(body, 0.53, 0.195, 0.055, 0.84)
  const head = add(body, new Group(), 0, 0.718, 0.042)
  oval(head, skin, 0, 0, 0, 0.15, 0.181, 0.154)
  oval(head, hair, 0, -0.012, -0.055, 0.168, 0.178, 0.144)
  for (const d of [-1, 1]) {
    oval(head, rosy, d * 0.148, -0.016, 0, 0.029, 0.047, 0.032)
    oval(head, rosy, d * 0.073, -0.036, 0.106, 0.061, 0.043, 0.043)
    oval(head, skin, d * 0.054, 0.009, 0.139, 0.035, 0.023, 0.017)
    oval(head, fur, d * 0.055, 0.009, 0.149, 0.023, 0.012, 0.01)
    oval(head, eye, d * 0.052, 0.009, 0.157, 0.009, 0.01, 0.007)
    oval(head, hair, d * 0.061, 0.041, 0.14, 0.049, 0.012, 0.016).rotation.z = -d * 0.15
    const lens = add(head, new Mesh(new TorusGeometry(0.041, 0.0028, 6, 36), brass), d * 0.054, -0.008, 0.171)
    lens.scale.y = 0.76
    add(
      head,
      new Mesh(
        curve(
          [
            [d * 0.095, 0, 0.17],
            [d * 0.136, 0.012, 0.108],
            [d * 0.152, 0.014, 0],
          ],
          0.0028,
        ),
        brass,
      ),
      0,
      0,
      0,
    )
  }
  box(head, brass, 0, -0.004, 0.171, 0.03, 0.004, 0.004)
  oval(head, skin, 0, 0.002, 0.15, 0.027, 0.046, 0.034)
  oval(head, rosy, 0, -0.026, 0.178, 0.034, 0.026, 0.031)
  oval(head, hair, 0, -0.151, 0.135, 0.126, 0.131, 0.085)
  oval(head, folds, 0, -0.093, 0.234, 0.037, 0.018, 0.009)
  // Layer curls on the beard, sideburns and moustache in one draw call.
  const curls: BufferGeometry[] = []
  for (let i = 0; i < 156; i++) {
    const a = rand(i + 84) * 2 - 1,
      m = Math.abs(a),
      d = Math.sign(a),
      q = rand(i + 113)
    const x = a * 0.15,
      y = -0.116 + 0.134 * m * m,
      z = 0.211 - 0.128 * m * m + 0.034 * q
    const length = (0.221 + 0.045 * q - 0.066 * m) * (0.58 + 0.52 * rand(i + 6))
    const pts = []
    for (let j = 0; j <= 9; j++) {
      const t = j / 9
      pts.push([
        x * (1 - t * 0.36) + 0.013 * sin(i + t * 13) + 0.011 * d * sin(t * PI),
        y - length * t,
        z + 0.091 * m * m * t + 0.025 * sin(PI * t) + 0.009 * cos(i + t * 10) - 0.018 * t,
      ])
    }
    curls.push(curve(pts, 0.004 + 0.005 * rand(i + 9)))
  }
  for (const d of [-1, 1]) {
    for (let i = 0; i < 15; i++)
      curls.push(
        curve(
          [
            [0, -0.054, 0.21],
            [d * 0.044, -0.054 - i * 0.0018, 0.232],
            [d * 0.084, -0.085, 0.214],
            [d * 0.107, -0.067 - 0.002 * i, 0.193],
          ],
          0.006,
        ),
      )
    for (let i = 0; i < 18; i++) {
      const z = rand(i + 19) * 0.152 - 0.12
      curls.push(
        curve(
          [
            [d * 0.138, 0.085, z],
            [d * 0.165, 0.02, z - 0.021],
            [d * 0.156, -0.056, z],
            [d * 0.168, -0.11, z + 0.026],
          ],
          0.012,
        ),
      )
    }
  }
  add(head, new Mesh(mergeGeometries(curls), hair), 0, 0, 0)
  const hat = add(head, new Group(), 0, 0.101, -0.01)
  hat.rotation.z = -0.105
  profile(hat, velvet, [
    [0, 0.163],
    [0.036, 0.169],
    [0.08, 0.151],
    [0.123, 0.124],
    [0.159, 0.078],
    [0.173, 0],
  ]).rotation.z = -0.36
  oval(hat, velvet, 0.133, 0.114, -0.043, 0.147, 0.079, 0.079).rotation.z = -0.28
  oval(hat, velvet, 0.229, 0.036, -0.076, 0.054, 0.125, 0.053).rotation.z = 0.25
  const pom = oval(hat, fur, 0.244, -0.083, -0.079, 0.062, 0.065, 0.063)
  trim(hat, 0, 0.161, 0.037)
  // Gathered leather pack with a shoulder strap.
  const pack = add(body, new Group(), 0, 0.302, -0.315)
  pack.rotation.x = -0.28
  oval(pack, sack, 0, 0, 0, 0.231, 0.267, 0.17)
  oval(pack, sack, 0, 0.198, 0, 0.13, 0.106, 0.095)
  ring(pack, cord, 0.245, 0.116, 0.012, 0.75)
  for (let i = 0; i < 8; i++) {
    oval(pack, sack, 0.093 * sin(i * 0.785), 0.3, 0.066 * cos(i * 0.785), 0.047, 0.082, 0.042).rotation.z =
      -0.48 * sin(i * 0.785)
  }
  const legs = [-1, 1].map((d) => {
    const hip = add(root, new Group(), d * 0.112, 0, 0)
    profile(
      hip,
      folds,
      [
        [-0.447, 0],
        [-0.422, 0.083],
        [-0.37, 0.108],
        [-0.338, 0.111],
        [-0.316, 0.107],
        [-0.304, 0.117],
        [-0.284, 0.11],
        [-0.23, 0.119],
        [-0.11, 0.126],
        [-0.04, 0.116],
        [0.032, 0],
      ],
      1.07,
    )
    const knee = add(hip, new Group(), 0, -0.39, 0)
    oval(knee, folds, 0, -0.043, 0, 0.107, 0.134, 0.11)
    const boot = add(knee, new Group(), 0, -0.39, 0)
    profile(knee, leather, [
      [-0.41, 0.075],
      [-0.33, 0.074],
      [-0.28, 0.089],
      [-0.141, 0.096],
      [-0.098, 0.107],
      [-0.094, 0.078],
    ])
    ring(knee, sole, -0.125, 0.097, 0.011)
    oval(boot, leather, 0, -0.006, 0.049, 0.085, 0.081, 0.14)
    oval(boot, leather, 0, -0.027, 0.136, 0.087, 0.058, 0.106)
    oval(boot, sole, 0, -0.069, 0.078, 0.094, 0.025, 0.17)
    box(boot, sole, 0, -0.072, -0.024, 0.13, 0.041, 0.113)
    const arm = add(body, new Group(), d * 0.258, 0.466, 0)
    arm.rotation.z = d * 0.14
    profile(
      arm,
      velvet,
      [
        [-0.32, 0],
        [-0.295, 0.07],
        [-0.23, 0.09],
        [-0.218, 0.099],
        [-0.206, 0.095],
        [-0.18, 0.105],
        [-0.065, 0.105],
        [0.011, 0.098],
        [0.065, 0.069],
        [0.081, 0],
      ],
      1.08,
    )
    const elbow = add(arm, new Group(), 0, -0.262, 0)
    oval(elbow, velvet, 0, -0.103, 0, 0.093, 0.163, 0.09)
    trim(elbow, -0.208, 0.073, 0.032)
    oval(elbow, wool, 0, -0.301, 0, 0.061, 0.089, 0.055)
    oval(elbow, leather, -d * 0.036, -0.282, 0.043, 0.026, 0.05, 0.021)
    add(
      body,
      new Mesh(
        curve(
          [
            [d * 0.135, 0.31, -0.32],
            [d * 0.21, 0.554, -0.13],
            [d * 0.217, 0.544, 0.085],
            [d * 0.217, 0.256, 0.174],
            [d * 0.28, 0.145, -0.1],
          ],
          0.024,
        ),
        sack,
      ),
      0,
      0,
      0,
    )
    return { d, hip, knee, boot, arm, elbow }
  })
  // The wrapped box starts in the mitten, then moves independently in world space.
  const parcel = new Group()
  const paper = mat(0x00765d, 0.46)
  const ribbon = mat(0xffce5a, 0.32, 0.36)
  box(parcel, paper, 0, 0, 0, 0.31, 0.28, 0.31)
  box(parcel, paper, 0, 0.106, 0, 0.329, 0.075, 0.329)
  box(parcel, ribbon, 0, 0.071, 0, 0.332, 0.032, 0.332)
  for (const side of [0, 1]) {
    box(parcel, ribbon, 0, 0.002, 0, 0.056, 0.295, 0.335).rotation.y = (side * PI) / 2
    const loop = add(
      parcel,
      new Mesh(new TorusGeometry(0.052, 0.011, 7, 26), ribbon),
      side ? 0.052 : -0.052,
      0.179,
      0,
    )
    loop.scale.y = 0.53
    loop.rotation.z = side ? 0.46 : -0.46
  }
  oval(parcel, ribbon, 0, 0.163, 0, 0.023, 0.022, 0.023)
  const palm = add(legs[1].elbow, new Group(), 0, -0.321, 0.177)
  const release = 1.72
  function rig(m: Motion) {
    const { step, pace, action, age } = m
    const weight = gesture(m)
    const wave = action === 'portrait' ? 0.91 : action === 'wave' ? weight : 0
    const bow = action === 'bow' ? weight * (0.5 - 0.5 * cos((age * tau) / m.duration)) : 0
    const gift = action === 'gift' ? weight : 0
    const wind = gift * smooth((age - 0.44) / 0.75) * (1 - smooth((age - 1.12) / 0.56))
    const toss = gift * smooth((age - 1.2) / 0.57) * (1 - smooth((age - 1.9) / 0.98))
    const heading = action === 'portrait' ? 0 : 1.23 * (1 - weight) + 0.26 * gift
    const a = step * tau
    root.rotation.y = heading
    const height = 0.852 - 0.016 * cos(a * 2) * pace - 0.058 * wind - 0.042 * bow
    body.position.y = height
    body.rotation.y = 0.104 * sin(a) * pace - 0.22 * wind + 0.15 * toss
    body.rotation.z = 0.025 * cos(a) * pace + 0.09 * wind - 0.08 * toss + 0.046 * wave
    body.rotation.x = 0.065 + 0.28 * bow
    head.rotation.y = -heading * 0.26 + 0.051 * sin(a) * pace + 0.42 * gift * smooth((age - 1.2) / 0.6)
    head.rotation.x =
      -0.08 + 0.029 * sin(2 * a) * pace + 0.11 * bow - 0.24 * toss + 0.22 * gift * smooth((age - 2.03) / 0.65)
    pom.position.z = -0.079 + 0.021 * cos(a) * pace
    pack.rotation.z = 0.052 * sin(a - 0.42)
    for (const { d, hip, knee, boot, arm, elbow } of legs) {
      const t = (step + (d > 0 ? 0.5 : 0)) % 1
      // Linear planted phase and a lifted swing. Two-link inverse kinematics
      // keeps the sole level while the knee flexes and the body rises.
      const u = Math.max(0, t * 2 - 1)
      const z = (t < 0.5 ? 0.5 - 2 * t : u * u * (3 - 2 * u) - 0.5) * 0.333 * pace
      const y = height - 0.093 - 0.078 * sin(PI * u) * pace
      const bend = acos(Math.min(1, Math.hypot(z, y) / 0.78))
      hip.position.y = height
      hip.rotation.x = -atan2(z, y) - bend
      knee.rotation.x = 2 * bend
      boot.rotation.x = -hip.rotation.x - 2 * bend + 0.22 * sin(tau * u) * pace
      const reach = d === 1 ? gift : 0
      const hello = d === -1 ? wave : 0
      arm.rotation.x = 0.054 - d * 0.29 * cos(a) * pace - 0.29 * reach - 0.31 * hello
      arm.rotation.z = d * (0.14 + 1.12 * hello + reach * 0.35 + 0.91 * (d === 1 ? toss : 0))
      elbow.rotation.x = -0.38 - 0.14 * d * cos(a) * pace - 0.43 * hello - 0.55 * reach
      elbow.rotation.z = d * (hello * (1.7 + 0.44 * sin(age * 6.2)) + 0.38 * reach)
    }
  }
  const origin = new Vector3()
  function pose(m: Motion) {
    const flying = m.action === 'gift' && m.age >= release
    const t = m.age - release
    // Sample the same release pose even if a slow frame skips the throw.
    if (flying) {
      rig({ ...m, age: release })
      palm.getWorldPosition(origin)
    }
    rig(m)
    parcel.visible = m.action === 'gift' && m.age > 0.43 && m.age < 4.18
    if (!parcel.visible) return
    paper.color.setHex([0x007552, 0xae1533, 0x215795][m.lap % 3])
    const scale = smooth((m.age - 0.43) / 0.43) * smooth((4.18 - m.age) / 0.48)
    parcel.scale.setScalar(scale)
    parcel.rotation.set(0, 0.37, 0)
    if (!flying) {
      palm.getWorldPosition(parcel.position)
      return
    }
    const g = 9.81,
      vy = 3.24,
      flight = (vy + Math.sqrt(vy * vy + 2 * g * (origin.y - 0.14))) / g
    const u = Math.min(1, t / flight)
    const bounce = Math.min(0.32, Math.max(0, t - flight))
    const y =
      t < flight ? origin.y + vy * t - 0.5 * g * t * t : 0.14 * scale + 0.5 * g * bounce * (0.32 - bounce)
    parcel.position.set(origin.x + (1.21 + 0.12 * (m.lap % 3)) * u + bounce * 0.31, y, origin.z * (1 - u))
    parcel.rotation.y += PI * u * 0.5
    parcel.rotation.z = -0.52 * sin(u * tau)
  }
  return { root, pose, parcel }
}

export function createSanta() {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setSize(768, 500, false)
  const scene = new Scene(),
    camera = new OrthographicCamera(-1.04, 2.8, 1.42, -1.08, 0.1, 20)
  camera.position.set(0, 1.58, 8)
  camera.lookAt(0, 1, 0)
  const key = new DirectionalLight(0xfff6e9, 1.91),
    rim = new DirectionalLight(0xfff6ed, 2.6)
  key.position.set(-4, 6, 3)
  rim.position.set(1, 3, -4)
  const santa = model()
  scene.add(new HemisphereLight(0xf6fbff, 0xc8bfb7, 1.32), key, rim, santa.root, santa.parcel)
  return (c: C, m: Motion) => {
    if (context.isContextLost()) return false
    santa.pose(m)
    const box = santa.parcel
    const width = box.visible ? 768 : 416
    renderer.setScissorTest(true)
    renderer.setScissor(0, 0, width, 500)
    renderer.render(scene, camera)
    if (box.visible) {
      const p = box.position
      c.save()
      c.globalAlpha *= box.scale.x / (1 + p.y * 2)
      glow(c, p.x * 100, p.z * 7, 32, '#160b06aa', 6)
      c.restore()
    }
    c.drawImage(canvas, 0, 0, width, 500, -104, -242, width / 2, 250)
    return true
  }
}
