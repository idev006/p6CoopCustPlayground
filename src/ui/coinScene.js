// ฉากเหรียญ 3D ล้วน ๆ ไม่รู้จัก Vue รับแค่ตัวเลข แล้วโยนเหรียญไปกองที่ถูกต้อง
import {
  AmbientLight, CanvasTexture, Color, CylinderGeometry, DirectionalLight, InstancedMesh, MeshStandardMaterial, Object3D,
  OrthographicCamera, PCFShadowMap, PMREMGenerator, RepeatWrapping, PlaneGeometry, Mesh, Scene, ShadowMaterial, SRGBColorSpace, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { COINS } from './shareCoins.js'

const PER_PILE = 15
const R = 0.52
const H = 0.17
const SLOT = 3
const BASE = 0.14 // ความหนาแท่นรองกองเหรียญ
// ตำแหน่งเสาเหรียญตามจำนวนเสา เพื่อให้กองอยู่กึ่งกลางเหนือป้ายเสมอ
const LAYOUTS = [
  [[0, 0.2]],
  [[-0.56, 0.2], [0.56, 0.2]],
  [[-0.56, 0.5], [0.56, 0.5], [0, -0.55]],
  [[-0.56, 0.5], [0.56, 0.5], [-0.56, -0.62], [0.56, -0.62]],
]

function texture(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  paint(c.getContext('2d'))
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}
// หน้าเหรียญ: ขอบยก ร่องวงใน และตัว ฿ นูน
function coinFace() {
  const t = texture(256, 256, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256)
    const ring = (r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke() }
    g.fillStyle = '#e2e2e2'; g.beginPath(); g.arc(128, 128, 100, 0, 7); g.fill()
    ring(102, 7, 'rgba(0,0,0,.30)'); ring(108, 4, '#fff'); ring(84, 3, 'rgba(0,0,0,.14)')
    g.font = '700 128px Prompt, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillStyle = '#fff'; g.fillText('฿', 126, 133)
    g.fillStyle = 'rgba(0,0,0,.52)'; g.fillText('฿', 129, 137)
  })
  t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; t.anisotropy = 4
  return t
}
// ขอบเหรียญมีร่องเหมือนเหรียญจริง
function coinEdge() {
  const t = texture(16, 32, (g) => {
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 16, 32)
    g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(0, 5, 6, 22)
    g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 4)
  })
  t.wrapS = RepeatWrapping; t.repeat.set(44, 1)
  return t
}

export function createCoinScene(canvas, colors) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const scene = new Scene()
  const camera = new OrthographicCamera()
  scene.add(new AmbientLight(0xffffff, 0.75))
  const sun = new DirectionalLight(0xffffff, 2.4)
  sun.position.set(-5, 9, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6 })
  sun.shadow.bias = -0.002
  scene.add(sun)
  const floor = new Mesh(new PlaneGeometry(40, 20), new ShadowMaterial({ opacity: 0.32 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  const pmrem = new PMREMGenerator(renderer)
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = room.texture
  scene.environmentIntensity = 0.55
  pmrem.dispose()

  const face = coinFace()
  const edge = coinEdge()
  const side = new MeshStandardMaterial({ map: edge, roughness: 0.38, metalness: 0.3 })
  const top = new MeshStandardMaterial({ map: face, roughness: 0.34, metalness: 0.3 })
  const geo = new CylinderGeometry(R, R, H * 0.88, 48)
  const mesh = new InstancedMesh(geo, [side, top, top], COINS)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  scene.add(mesh)

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const tints = colors.map((c) => new Color(c))
  // แท่นสีเดียวกับไอคอน เห็นที่ว่างได้แม้กองนั้นไม่มีเหรียญ
  const baseGeo = new CylinderGeometry(1.3, 1.36, BASE, 56)
  const night = new Color(0x1f1c4a)
  const alarm = new Color(0xff5b52)
  const bases = tints.map((c, s) => {
    const rest = c.clone().lerp(night, 0.7)
    const m = new Mesh(baseGeo, new MeshStandardMaterial({ color: rest, roughness: 0.7 }))
    m.position.set((s - 1.5) * SLOT, BASE / 2, 0)
    m.receiveShadow = true
    scene.add(m)
    return { m, rest, t0: -1e9 }
  })
  let shortAt = -1
  const spot = (s, k, n) => {
    const piles = LAYOUTS[Math.min(3, Math.ceil(n / PER_PILE) - 1)]
    const [px, pz] = piles[Math.floor(k / PER_PILE)]
    const j = ((k * 37) % 11) / 11 - 0.5
    return [(s - 1.5) * SLOT + px + j * 0.07, BASE + H / 2 + (k % PER_PILE) * H, pz + j * 0.05]
  }
  const coins = Array.from({ length: COINS }, () => ({ stack: -1, from: [0, 0, 0], to: [0, 0, 0], at: [0, 0, 0], t0: 0, dur: 0, spin: 0, tint: new Color(0xffc94a) }))
  const dummy = new Object3D()
  let frame = 0
  let dead = false

  function draw(now) {
    let moving = false
    coins.forEach((c, i) => {
      const t = c.dur ? Math.min(1, Math.max(0, (now - c.t0) / c.dur)) : 1
      const e = t * t * (3 - 2 * t)
      c.at = c.from.map((v, k) => v + (c.to[k] - v) * e)
      const lift = c.spin ? Math.sin(Math.PI * t) * 2.1 : 0
      dummy.position.set(c.at[0], c.at[1] + lift, c.at[2])
      dummy.rotation.set(c.spin * e * Math.PI * 2, 0, 0)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      if (c.stack >= 0 && t > 0) c.tint.lerp(tints[c.stack], t >= 1 ? 1 : 0.12)
      mesh.setColorAt(i, c.tint)
      if (t < 1) moving = true
    })
    bases.forEach((b, s) => {
      const t = Math.min(1, Math.max(0, (now - b.t0) / 520))
      const bump = 1 + Math.sin(Math.PI * t) * 0.09
      b.m.scale.set(bump, 1, bump)
      b.m.material.color.copy(s === shortAt ? alarm : b.rest)
      if (t < 1) moving = true
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
    renderer.render(scene, camera)
    frame = moving && !dead ? requestAnimationFrame(draw) : 0
  }
  const wake = () => { if (!frame && !dead) frame = requestAnimationFrame(draw) }

  /** short = ลำดับกองที่เงินยังขาด แท่นจะเป็นสีแดง */
  function set(counts, short = -1) {
    const now = performance.now()
    shortAt = short
    const stacks = counts.map((_, s) => coins.filter((c) => c.stack === s).sort((a, b) => a.k - b.k))
    const spare = coins.filter((c) => c.stack < 0)
    const first = spare.length === COINS
    // หยิบเหรียญบนสุดของกองที่เกิน ไปเติมกองที่ขาด
    stacks.forEach((list, s) => { while (list.length > counts[s]) spare.push(list.pop()) })
    let order = 0
    const hold = 450 // ให้เห็นเงินกู้ทั้งก้อนก่อนแยกกอง
    stacks.forEach((list, s) => { if (!first && !still && list.length !== counts[s]) bases[s].t0 = now + 300 })
    stacks.forEach((list, s) => {
      const n = counts[s]
      // จำนวนเสาเปลี่ยน: เลื่อนเหรียญที่อยู่กองเดิมให้กลับมากึ่งกลาง
      list.forEach((c) => {
        const to = spot(s, c.k, n)
        if (to.some((v, i) => v !== c.to[i])) Object.assign(c, { from: c.at, to, t0: now, dur: still ? 0 : 420, spin: 0 })
      })
      while (list.length < counts[s] && spare.length) {
        const c = spare.pop()
        const k = list.length
        list.push(c)
        const to = spot(s, k, n)
        if (first && !still) {
          // เงินกู้หนึ่งก้อนลอยอยู่ตรงกลาง แล้วแยกย้ายไปสี่กอง
          const from = [(Math.floor(order / PER_PILE) - 1.5) * 1.12, 1.9 + (order % PER_PILE) * H, 0.6]
          Object.assign(c, { stack: s, k, to, from, t0: now + hold + (PER_PILE - (order % PER_PILE)) * 26 + s * 90, dur: 760, spin: 1 })
        } else Object.assign(c, { stack: s, k, to, from: c.at, t0: now + order * 14, dur: still ? 0 : 620, spin: still ? 0 : 1 })
        order++
      }
    })
    wake()
  }
  /** เด้งดีใจเมื่อแผนผ่านครบทุกข้อ */
  function cheer() {
    if (still) return
    const now = performance.now()
    coins.forEach((c) => Object.assign(c, { from: c.to, t0: now + c.k * 12 + c.stack * 60, dur: 620, spin: 1 }))
    wake()
  }
  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    const half = (SLOT * 4) / 2
    // ให้เห็นกองเต็มความสูงเสมอ ถ้าจอกว้างเกินจึงเว้นขอบข้าง แล้วแจ้งสัดส่วนให้ป้ายขยับตาม
    const v = Math.max((half * h) / w, 2.2)
    const u = (v * w) / h
    Object.assign(camera, { left: -u, right: u, top: v, bottom: -v })
    camera.position.set(0, 7, 12)
    camera.lookAt(0, 1.6, 0)
    camera.near = 0.1; camera.far = 60
    camera.updateProjectionMatrix()
    canvas.dispatchEvent(new CustomEvent('fit', { detail: half / u }))
    wake()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()
  return {
    set, cheer,
    dispose() { dead = true; cancelAnimationFrame(frame); ro.disconnect(); geo.dispose(); side.dispose(); top.dispose(); face.dispose(); edge.dispose(); room.dispose(); baseGeo.dispose(); bases.forEach((b) => b.m.material.dispose()); mesh.dispose(); renderer.dispose() },
  }
}
