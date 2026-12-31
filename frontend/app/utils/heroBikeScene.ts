import type * as Three from 'three'
import { loadBikes } from '~/utils/heroBikeModel'
import { buildRider } from '~/utils/heroRider'

const TURN_RADIUS = 9
// Radians per second around the turn. At this radius it is the speed that
// matches the lean angle (about 28 km/h): faster or slower looks wrong.
const TURN_SPEED = 0.86
const LEAN = 0.6
// The second bike: outside line, in the brand's red. Its gap to the leader
// swings between these two distances, in metres, once per loop.
const RIVAL_RADIUS = 10.2
const RIVAL_GAP_MIN = 0.4
const RIVAL_GAP_MAX = 3.1
const RIVAL_COLOUR = 0xd0121f
const SHOT_SECONDS = 4.5
const FADE_SECONDS = 0.35
// Slow motion: when the rival draws level, in the second shot.
const SLOW_AT = 6.75
const SLOW_HALF_WIDTH = 1.3
const SLOW_SPEED = 0.35
// Lens radius in metres. Larger blurs more of what is off the focus distance.
const APERTURE = 0.02

/**
 * Camera shots, in the bike's own frame: `ahead` along its path, `out` away
 * from the centre of the turn, `up` above the floor. Each shot eases from
 * `from` to `to`, then cuts to the next one through a short fade.
 */
const SHOTS: {
  from: [number, number, number]
  to: [number, number, number]
  look: [number, number, number]
  fov: number
}[] = [
  // Wide, from outside the turn: the bike leans away under the spot.
  { from: [6.5, 5, 1.8], to: [5, 3.8, 1.3], look: [0, 0, 0.55], fov: 38 },
  // Tracking shot at wheel height, from inside the turn: the bike leans
  // towards the lens and the rival draws level behind it.
  { from: [1.4, -5.4, 0.4], to: [-0.5, -4.7, 0.36], look: [-0.1, 0.5, 0.55], fov: 34 },
  // Head-on and low: both headlights come at the lens.
  { from: [7.5, 0.5, 0.5], to: [4.8, 0.35, 0.42], look: [0, 0.5, 0.6], fov: 30 },
  // Behind, low, on the inside: both bikes ahead.
  { from: [-5.8, -1.8, 1.1], to: [-4.4, -1.2, 0.9], look: [0.3, 0.4, 0.6], fov: 36 }
]
const LOOP_SECONDS = SHOT_SECONDS * SHOTS.length

/**
 * Seconds of motion after `time` seconds of film. They differ because of the
 * slow motion; the table is the running total, one entry per 1/120 s.
 */
const MOTION_STEP = 1 / 120
const MOTION_TABLE = (() => {
  const table = [0]
  for (let i = 0; i < Math.round(LOOP_SECONDS / MOTION_STEP); i++) {
    const distance = Math.abs(i * MOTION_STEP - SLOW_AT) / SLOW_HALF_WIDTH
    const slow = distance < 1 ? (1 - distance * distance) ** 2 : 0
    table.push(table[i]! + MOTION_STEP * (1 - (1 - SLOW_SPEED) * slow))
  }
  return table
})()
const motionAt = (time: number) => {
  const loops = Math.floor(time / LOOP_SECONDS)
  const at = (time - loops * LOOP_SECONDS) / MOTION_STEP
  const i = Math.min(Math.floor(at), MOTION_TABLE.length - 2)
  const within = MOTION_TABLE[i]! + (MOTION_TABLE[i + 1]! - MOTION_TABLE[i]!) * (at - i)
  return loops * MOTION_TABLE[MOTION_TABLE.length - 1]! + within
}

/**
 * Hero background: a bike takes an endless turn in a dark room under one spot.
 */
export async function createHeroBikeScene(
  canvas: HTMLCanvasElement,
  options: {
    animate: boolean
    /** Offline rendering: full quality whatever the screen, frames on demand. */
    film?: { pixelRatio: number }
  }
) {
  const THREE = await import('three')

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(options.film?.pixelRatio ?? Math.min(window.devicePixelRatio, 1.5))
  renderer.outputEncoding = THREE.sRGBEncoding
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.25
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setClearColor(0x000000)

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x000000, 7, 26)
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80)
  camera.layers.enable(1)

  // Narrow screens get the light version: no mirror floor, smaller shadows.
  const lite = !options.film && canvas.clientWidth < 1024
  const detail = options.film ? 2048 : 1024

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({
      map: floorTexture(THREE),
      roughness: 0.5,
      metalness: 0.3,
      transparent: !lite,
      opacity: lite ? 1 : 0.84
    })
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  // Polished floor: a mirror under the slightly see-through concrete.
  let mirror: Three.Mesh | null = null
  if (!lite) {
    const { Reflector } = await import('three/examples/jsm/objects/Reflector.js')
    mirror = new Reflector(new THREE.PlaneGeometry(80, 80), {
      textureWidth: detail,
      textureHeight: detail,
      color: 0x8a8a8a,
      clipBias: 0.003
    })
    mirror.rotation.x = -Math.PI / 2
    mirror.position.y = -0.004
    scene.add(mirror)
  }

  // Studio reflections: without them paint and chrome look like plastic.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const reflections = pmrem.fromScene(studio(THREE), 0.03).texture
  scene.environment = reflections
  pmrem.dispose()
  ;(floor.material as Three.MeshStandardMaterial).envMapIntensity = 0.15

  const makeBike = await loadBikes(THREE)
  const { bike, wheels, nose, tail, height } = makeBike()
  const rival = makeBike(RIVAL_COLOUR)

  // Soft halos on the lamps, as a lens would show them.
  const halo = haloTexture(THREE)
  for (const machine of [bike, rival.bike]) {
    const lamps: [number, number, number][] = [
      [nose - 0.04, height * 0.6, 0xfff1d6],
      [tail + 0.04, height * 0.74, 0xff2a2a]
    ]
    for (const [x, y, colour] of lamps) {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: halo,
          color: colour,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: colour === 0xff2a2a ? 0.6 : 0.5
        })
      )
      glow.position.set(x, y, 0)
      // Own layer: the mirror floor must not reflect the halos.
      glow.layers.set(1)
      glow.scale.setScalar(colour === 0xff2a2a ? 0.32 : 0.5)
      machine.add(glow)
    }
  }

  // Dust hanging in the room: it drifts past the camera and gives the speed.
  const dust = new THREE.BufferGeometry()
  const motes: number[] = []
  for (let i = 0; i < (lite ? 350 : 900); i++) {
    const a = Math.random() * Math.PI * 2
    const r = TURN_RADIUS - 3 + Math.random() * 7
    motes.push(Math.cos(a) * r, 0.1 + Math.random() * 3.4, Math.sin(a) * r)
  }
  dust.setAttribute('position', new THREE.Float32BufferAttribute(motes, 3))
  scene.add(
    new THREE.Points(
      dust,
      new THREE.PointsMaterial({
        map: halo,
        color: 0xffffff,
        size: 0.05,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
  )
  bike.add(buildRider(THREE, 0xd9dce3))
  rival.bike.add(buildRider(THREE, RIVAL_COLOUR))
  scene.add(bike, rival.bike)

  // Headlight beam on the floor ahead of the bike.
  const headlight = new THREE.SpotLight(0xfff1d6, 0.8, 14, 0.5, 0.9, 1.6)
  headlight.position.set(nose, height * 0.65, 0)
  headlight.target.position.set(nose + 5, -0.4, 0)
  bike.add(headlight, headlight.target)

  // A dark bike in a dark room needs a little light from every side.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1012, 0.3))

  const spot = new THREE.SpotLight(0xfff4e6, 4.2, 22, 0.46, 0.9, 1.4)
  spot.castShadow = true
  spot.shadow.mapSize.set(lite ? 512 : detail, lite ? 512 : detail)
  spot.shadow.bias = -0.0005
  scene.add(spot, spot.target)

  // Red light from behind the bike, so its outline stays readable in the dark.
  const rim = new THREE.PointLight(0xe5383b, 0.5, 5, 1.8)
  scene.add(rim)

  // Haze in the beam: soft clouds that drift under the spot.
  const smoke = smokeTexture(THREE)
  const clouds = Array.from({ length: 12 }, (_, i) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: smoke,
        color: 0xfff4e6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.045,
        fog: false
      })
    )
    sprite.scale.setScalar(3 + (i % 4) * 0.7)
    // The mirror floor must not reflect the haze.
    sprite.layers.set(1)
    scene.add(sprite)
    return sprite
  })

  // Faint cone so the light reads as a spot even where it hits nothing.
  const beam = new THREE.Group()
  for (const radius of [1.3, 1.8, 2.3, 2.8, 3.3]) {
    beam.add(
      new THREE.Mesh(
        new THREE.ConeGeometry(radius, 7.4, 48, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfff4e6,
          transparent: true,
          opacity: 0.005,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false
        })
      )
    )
  }
  scene.add(beam)

  const ahead = new THREE.Vector3()
  const out = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  const position = new THREE.Vector3()
  const lookAt = new THREE.Vector3()
  const place = (v: [number, number, number], target: Three.Vector3) =>
    target
      .copy(position)
      .addScaledVector(ahead, v[0])
      .addScaledVector(out, v[1])
      .addScaledVector(up, v[2])

  const anchor = new THREE.Vector3()
  const lensRight = new THREE.Vector3()
  const lensUp = new THREE.Vector3()

  // `lens` is a point on the lens, from -1 to 1 on each axis. Averaging frames
  // drawn through several points blurs what is off the focus distance.
  const draw = (time: number, lens?: [number, number]) => {
    const moved = motionAt(time)
    const angle = moved * TURN_SPEED
    out.set(Math.cos(angle), 0, Math.sin(angle))
    ahead.set(-Math.sin(angle), 0, Math.cos(angle))
    position.copy(out).multiplyScalar(TURN_RADIUS)

    bike.position.copy(position)
    // Face along the path, then lean towards the centre of the turn.
    bike.rotation.set(0, 0, 0)
    bike.rotateY(-angle - Math.PI / 2)
    bike.rotateX(LEAN)
    const travelled = moved * TURN_SPEED * TURN_RADIUS
    for (const wheel of wheels) wheel.pivot.rotation.z = -travelled / wheel.radius

    // The rival holds the outside line, draws level during the slow motion,
    // then drops back. One swing per loop, so the film repeats cleanly.
    const swing = (1 - Math.cos(((time - SLOW_AT) / LOOP_SECONDS) * Math.PI * 2)) / 2
    const gap = RIVAL_GAP_MIN + (RIVAL_GAP_MAX - RIVAL_GAP_MIN) * swing
    const rivalAngle = angle - gap / RIVAL_RADIUS
    rival.bike.position.set(
      Math.cos(rivalAngle) * RIVAL_RADIUS,
      0,
      Math.sin(rivalAngle) * RIVAL_RADIUS
    )
    rival.bike.rotation.set(0, 0, 0)
    rival.bike.rotateY(-rivalAngle - Math.PI / 2)
    rival.bike.rotateX(LEAN)
    for (const wheel of rival.wheels) {
      wheel.pivot.rotation.z = -(travelled * (RIVAL_RADIUS / TURN_RADIUS)) / wheel.radius
    }

    spot.position.copy(position).addScaledVector(up, 7)
    spot.target.position.copy(position)
    beam.position.copy(position).addScaledVector(up, 3.7)
    place([-1.9, 1.3, 1.9], rim.position)
    clouds.forEach((cloud, i) => {
      const drift = moved * 0.25 + i * 2.1
      place(
        [Math.sin(drift) * 1.6, Math.cos(drift * 0.8 + i) * 1.6, 0.9 + ((i * 0.37) % 1) * 3.6],
        cloud.position
      )
      cloud.material.rotation = drift * 0.3
    })

    const shotIndex = Math.floor(time / SHOT_SECONDS) % SHOTS.length
    const shot = SHOTS[shotIndex]!
    const inShot = time % SHOT_SECONDS
    const t = inShot / SHOT_SECONDS
    const eased = t * t * (3 - 2 * t)
    const offset: [number, number, number] = [
      shot.from[0] + (shot.to[0] - shot.from[0]) * eased,
      shot.from[1] + (shot.to[1] - shot.from[1]) * eased,
      shot.from[2] + (shot.to[2] - shot.from[2]) * eased
    ]
    place(offset, camera.position)
    // Hand-held feel: a few millimetres of sway.
    camera.position.y += Math.sin(time * 9.1) * 0.006
    camera.position.addScaledVector(out, Math.sin(time * 13.7) * 0.004)
    camera.lookAt(place(shot.look, lookAt))
    if (lens) {
      // Move on the lens, then aim at the same point: it stays sharp.
      lensRight.setFromMatrixColumn(camera.matrixWorld, 0)
      lensUp.setFromMatrixColumn(camera.matrixWorld, 1)
      camera.position
        .addScaledVector(lensRight, lens[0] * APERTURE)
        .addScaledVector(lensUp, lens[1] * APERTURE)
      camera.lookAt(lookAt)
    }
    // Portrait screens are narrow: a wider lens keeps the whole bike in frame.
    const fov = camera.aspect < 1 ? shot.fov * 1.5 : shot.fov
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }

    // Each cut goes through black.
    const fade = Math.min(Math.min(inShot, SHOT_SECONDS - inShot) / FADE_SECONDS, 1)
    canvas.style.opacity = options.animate ? String(fade) : '1'

    renderer.render(scene, camera)

    // Where the leading rider's helmet is on screen, from 0 to 1 on each
    // axis: the page hangs its figures there.
    anchor.set(0.15, 1.3, 0)
    bike.localToWorld(anchor).project(camera)
    return { fade, x: (anchor.x + 1) / 2, y: (1 - anchor.y) / 2 }
  }

  // The bike sits right of the text on wide screens, below it on narrow ones.
  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    if (options.film ? width >= height : width >= 1024) {
      camera.setViewOffset(width, height, -width * 0.2, 0, width, height)
    } else {
      camera.setViewOffset(width, height, 0, -height * 0.2, width, height)
    }
    camera.updateProjectionMatrix()
    if (!running) draw(elapsed)
  }

  let running = false
  let frame = 0
  let last = 0
  // Starts inside the first shot, past its fade.
  let elapsed = 1.2

  const tick = () => {
    // Clamped: a background tab can hand back a long or odd gap.
    const now = performance.now()
    elapsed += Math.min(Math.max((now - last) / 1000, 0), 0.1)
    last = now
    draw(elapsed)
    frame = requestAnimationFrame(tick)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  return {
    /** Seconds before the film repeats. */
    loopSeconds: LOOP_SECONDS,
    /**
     * Draws one frame. Returns how visible it is (0 in a cut, else 1) and
     * where the leading rider is on screen.
     */
    renderAt: (time: number, lens?: [number, number]) => draw(time, lens),
    start() {
      if (running || !options.animate) return
      running = true
      last = performance.now()
      frame = requestAnimationFrame(tick)
    },
    stop() {
      running = false
      cancelAnimationFrame(frame)
    },
    dispose() {
      this.stop()
      observer.disconnect()
      scene.traverse((node) => {
        const mesh = node as Three.Mesh
        mesh.geometry?.dispose()
        const material = mesh.material as Three.Material | Three.Material[] | undefined
        for (const m of Array.isArray(material) ? material : material ? [material] : []) {
          ;(m as Three.MeshStandardMaterial).map?.dispose()
          m.dispose()
        }
      })
      reflections.dispose()
      halo.dispose()
      smoke.dispose()
      renderer.dispose()
    }
  }
}

/** Dark concrete with the painted line of the turn, drawn once on a canvas. */
function floorTexture(THREE: typeof Three) {
  const size = 2048
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#0d0d10'
  ctx.fillRect(0, 0, size, size)

  // Speckles: without them the floor is flat black and the motion is lost.
  for (let i = 0; i < 26000; i++) {
    const shade = 14 + Math.random() * 30
    ctx.fillStyle = `rgba(${shade},${shade},${shade + 4},${0.25 + Math.random() * 0.5})`
    const dot = 1 + Math.random() * 2.2
    ctx.fillRect(Math.random() * size, Math.random() * size, dot, dot)
  }

  // The floor is 80 m wide: metres to pixels.
  const scale = size / 80
  const centre = size / 2
  const ring = (radius: number, colour: string, width: number, dash: number[]) => {
    ctx.beginPath()
    ctx.setLineDash(dash)
    ctx.strokeStyle = colour
    ctx.lineWidth = width
    ctx.arc(centre, centre, radius * scale, 0, Math.PI * 2)
    ctx.stroke()
  }
  ring(TURN_RADIUS - 1.6, 'rgba(255,255,255,0.28)', 2, [])
  ring(TURN_RADIUS + 1.6, 'rgba(255,255,255,0.28)', 2, [])
  ring(TURN_RADIUS + 1.85, 'rgba(229,56,59,0.55)', 3, [14, 22])

  const texture = new THREE.CanvasTexture(canvas)
  texture.encoding = THREE.sRGBEncoding
  texture.anisotropy = 8
  return texture
}

/**
 * What the bike reflects: a black studio with a large soft light overhead, a
 * strip on each side and a red glow behind. It is never drawn on screen.
 */
function studio(THREE: typeof Three) {
  const room = new THREE.Scene()
  room.background = new THREE.Color(0x000000)
  const panel = (
    colour: number,
    strength: number,
    size: [number, number],
    position: [number, number, number]
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(colour).multiplyScalar(strength),
        side: THREE.DoubleSide
      })
    )
    mesh.position.set(...position)
    mesh.lookAt(0, 0, 0)
    room.add(mesh)
  }
  panel(0xffffff, 3.2, [5, 2.2], [0, 6, 0])
  panel(0xffffff, 1.4, [7, 0.5], [0, 2.2, 6])
  panel(0xffffff, 1.4, [7, 0.5], [0, 2.2, -6])
  panel(0xffffff, 0.8, [0.6, 3], [7, 2, 0])
  panel(0xe5383b, 1.6, [3, 1.2], [-7, 1.2, 0])
  return room
}

/** Round, soft-edged dot used for the lamp halos. */
function haloTexture(THREE: typeof Three) {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.2, 'rgba(255,255,255,0.45)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(canvas)
}

/** Soft, uneven cloud for the haze, drawn once on a canvas. */
function smokeTexture(THREE: typeof Three) {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  for (let i = 0; i < 46; i++) {
    // Blobs stay clear of the edges, so the sprite has no visible square.
    const a = Math.random() * Math.PI * 2
    const d = Math.random() * size * 0.26
    const x = size / 2 + Math.cos(a) * d
    const y = size / 2 + Math.sin(a) * d
    const r = size * (0.08 + Math.random() * 0.14)
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
    gradient.addColorStop(0, 'rgba(255,255,255,0.16)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
  }
  return new THREE.CanvasTexture(canvas)
}
