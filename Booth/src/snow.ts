import {
  WebGLRenderer,
  BufferGeometry,
  BufferAttribute,
  Points,
  Scene,
  PerspectiveCamera,
  ShaderMaterial,
} from 'three'
export function snowField() {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false })
  if (!gl) return
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true })
  renderer.setSize(960, 722, false)
  const scene = new Scene(),
    camera = new PerspectiveCamera(56, 1280 / 963, 0.1, 30)
  const geo = new BufferGeometry()
  const points = new Float32Array(3 * 350)
  for (let i = 0; i < points.length; i++) points[i] = Math.random()
  geo.setAttribute('position', new BufferAttribute(points, 3))
  const uniforms = { time: { value: 0 }, gold: { value: 0 }, face: { value: [0, 0, 0] } }
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
 uniform float time; uniform vec3 face; varying float opacity;
 void main(){
 float z=2.+position.z*10.;
 float y=1.-fract(position.y+time*.21/z);
 float x=position.x+.09*sin(position.y*150.+time*.64)/z;
 gl_Position=projectionMatrix*modelViewMatrix*vec4((x-.5)*1.48*z,(y-.5)*1.13*z,-z,1.);
 gl_PointSize=2.+18./z;
 opacity=(.23+.43*position.x)*smoothstep(face.z,face.z+.055,distance(vec2(x,1.-y),face.xy));
 }`,
    fragmentShader: `
 varying float opacity; uniform float gold;
 void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(1.),vec3(1.,.8,.36),gold),opacity*(1.-smoothstep(.04,.5,r)));}`,
  })
  const snow = new Points(geo, mat)
  snow.frustumCulled = false
  scene.add(snow)
  return (t: number, face: number[], pose: boolean, eco: boolean) => {
    uniforms.time.value = t
    uniforms.gold.value = pose ? 1 : 0
    uniforms.face.value = face
    geo.setDrawRange(0, (eco ? 45 : 125) * (pose ? 2 : 1))
    renderer.render(scene, camera)
    return canvas
  }
}
