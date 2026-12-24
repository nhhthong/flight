/**
 * A bed of gravel lit from the side. The rake draws into a height map (a 2D canvas); a fragment shader
 * turns the height into slopes, adds the grain of the stones and lights it, so the grooves catch light
 * and fall into shadow as they would at a low sun. Returns null when WebGL is missing.
 */
const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}'
const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D h;
uniform vec2 px;    // one height-map texel
uniform vec2 res;   // canvas size, device px
uniform float dpr;
uniform vec3 sun;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// Gravel: every cell holds one small stone; returns its slope and its own shade.
vec3 grain(vec2 p){
  vec2 c=floor(p);float best=9.;vec2 to=vec2(0.);float id=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 g=c+vec2(float(i),float(j));
    vec2 o=g+.5+.42*(vec2(hash(g),hash(g+7.7))-.5)-p;
    float d=dot(o,o);
    if(d<best){best=d;to=o;id=hash(g+3.1);}
  }
  return vec3(-to*smoothstep(.0,.6,sqrt(best)),id);
}
float H(vec2 u){return texture2D(h,u).r;}
void main(){
  vec2 u=vec2(v.x,1.-v.y);
  float l=H(u-vec2(px.x,0.)),r=H(u+vec2(px.x,0.)),t=H(u-vec2(0.,px.y)),b=H(u+vec2(0.,px.y));
  vec2 slope=vec2(r-l,b-t)*5.;
  vec2 fp=vec2(v.x,1.-v.y)*res/dpr;
  vec3 g=grain(fp/3.1);
  vec3 g2=grain(fp/1.7+31.);
  vec3 n=normalize(vec3(-slope-g.xy*.62-g2.xy*.26,1.));
  float lit=max(0.,dot(n,sun));
  // the ridge between a point and the sun throws a short shadow
  vec2 s=-normalize(sun.xy)*px;
  float here=H(u);float sh=0.;
  for(int i=1;i<=6;i++){float f=float(i);sh=max(sh,H(u-s*f*1.3)-here-f*.055);}
  lit*=1.-clamp(sh*2.2,0.,.62);
  vec3 stone=mix(vec3(.865,.845,.80),vec3(.93,.915,.88),g.z);
  stone=mix(stone,vec3(.62,.60,.56),step(.965,g.z)*.45);
  vec3 col=stone*(vec3(.44,.46,.50)+vec3(.86,.80,.70)*lit);
  col*=.93+.12*(here-.5);
  gl_FragColor=vec4(col,1.);
}`

export function createSand(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
  if (!gl) return null
  const shader = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  const prog = gl.createProgram()
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const at = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(at)
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  const uni = (n) => gl.getUniformLocation(prog, n)

  const map = document.createElement('canvas')
  const m = map.getContext('2d', { willReadFrequently: true })
  let W = 0
  let Hh = 0
  let queued = 0

  const render = () => {
    queued = 0
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, map)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const dirty = () => {
    if (!queued) queued = requestAnimationFrame(render)
  }

  const TEETH = 6
  const GAP = 19 // css px between teeth
  /** Presses a line of teeth along a path of css-px points: first the bed is smoothed, then grooves are cut. */
  const rake = (pts) => {
    if (pts.length < 2) return
    m.lineCap = 'butt'
    m.lineJoin = 'round'
    const path = (off) => {
      m.beginPath()
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)]
        const b = pts[Math.min(pts.length - 1, i + 1)]
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        const q = [p[0] - ((b[1] - a[1]) / d) * off, p[1] + ((b[0] - a[0]) / d) * off]
        i ? m.lineTo(...q) : m.moveTo(...q)
      })
    }
    path(0)
    m.strokeStyle = 'rgb(128,128,128)'
    m.lineWidth = TEETH * GAP
    m.stroke()
    for (let i = 0; i < TEETH; i++) {
      const off = (i - (TEETH - 1) / 2) * GAP
      // three nested strokes make a rounded valley; the bed left between two valleys is the ridge
      for (const [w, v] of [[16, 112], [12.5, 92], [9, 74], [5.5, 60], [2.5, 52]]) {
        path(off)
        m.strokeStyle = `rgb(${v},${v},${v})`
        m.lineWidth = w
        m.stroke()
      }
    }
    dirty()
  }
  const ring = (x, y, r0 = 60) => {
    const pts = []
    for (let i = 0; i <= 96; i++) pts.push([x + Math.cos((i / 96) * Math.PI * 2) * r0, y + Math.sin((i / 96) * Math.PI * 2) * r0])
    // walk past the start, so that the first and last points share a direction
    rake([...pts, pts[1], pts[2]])
  }
  /** The bed as the gardener leaves it: long straight passes, side by side. */
  const comb = () => {
    m.fillStyle = 'rgb(128,128,128)'
    m.fillRect(0, 0, W, Hh)
    for (let y = (TEETH * GAP) / 2; y < Hh + TEETH * GAP; y += TEETH * GAP) rake([[-20, y], [W / 2, y], [W + 20, y]])
  }
  const fit = () => {
    W = canvas.clientWidth
    Hh = canvas.clientHeight
    const dpr = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(Hh * dpr)
    map.width = Math.round(W)
    map.height = Math.round(Hh)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(uni('px'), 1 / map.width, 1 / map.height)
    gl.uniform2f(uni('res'), canvas.width, canvas.height)
    gl.uniform1f(uni('dpr'), dpr)
    gl.uniform3f(uni('sun'), -0.62, -0.5, 0.6)
    comb()
  }
  return { fit, comb, rake, ring, size: () => [W, Hh], stop: () => cancelAnimationFrame(queued) }
}
