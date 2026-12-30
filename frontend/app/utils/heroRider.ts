import type * as Three from 'three'

/** A point on a limb: position in the bike's frame, radius, and width ratio. */
type Joint = [x: number, y: number, z: number, radius: number, aspect?: number]

/**
 * Rider in a racing tuck, modelled in code and sized for the GSX-R: hands on
 * the grips, feet on the pegs, chin over the tank. `inside` is the side of the
 * turn (+1 or -1 on z): that knee points out, as on a track.
 */
export function buildRider(THREE: typeof Three, accent: number, inside: 1 | -1 = 1) {
  const rider = new THREE.Group()

  // Plain matt black: a coated material picks up too much of the spot.
  const leather = new THREE.MeshStandardMaterial({ color: 0x040405, roughness: 0.78 })
  const panel = new THREE.MeshPhysicalMaterial({
    color: accent,
    roughness: 0.42,
    metalness: 0.15,
    clearcoat: 0.6,
    clearcoatRoughness: 0.3
  })
  const shell = new THREE.MeshPhysicalMaterial({
    color: accent,
    roughness: 0.18,
    metalness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.04
  })
  const visor = new THREE.MeshPhysicalMaterial({
    color: 0x050608,
    roughness: 0.04,
    metalness: 0.9,
    clearcoat: 1
  })
  const boot = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.4, metalness: 0.2 })
  for (const material of [panel, shell, visor]) material.envMapIntensity = 1.6
  for (const material of [leather, boot]) material.envMapIntensity = 0.25

  // A tube whose radius changes along its length: one call per limb.
  const limb = (joints: Joint[], material: Three.Material, around = 20) => {
    const curve = new THREE.CatmullRomCurve3(
      joints.map((j) => new THREE.Vector3(j[0], j[1], j[2])),
      false,
      'centripetal'
    )
    const along = joints.length * 10
    const frames = curve.computeFrenetFrames(along, false)
    const positions: number[] = []
    const point = new THREE.Vector3()
    for (let i = 0; i <= along; i++) {
      const t = i / along
      curve.getPointAt(t, point)
      // Radius and width follow the joints on each side of this point.
      const at = t * (joints.length - 1)
      const a = joints[Math.floor(at)]!
      const b = joints[Math.min(Math.floor(at) + 1, joints.length - 1)]!
      const k = at - Math.floor(at)
      const smooth = k * k * (3 - 2 * k)
      const radius = a[3] + (b[3] - a[3]) * smooth
      const aspect = (a[4] ?? 1) + ((b[4] ?? 1) - (a[4] ?? 1)) * smooth
      // Rounded ends.
      const cap = Math.min(1, Math.sqrt(Math.min(t, 1 - t) / 0.05))
      const normal = frames.normals[i]!
      const binormal = frames.binormals[i]!
      for (let j = 0; j <= around; j++) {
        const angle = (j / around) * Math.PI * 2
        const n = Math.cos(angle) * radius * cap
        const w = Math.sin(angle) * radius * aspect * cap
        positions.push(
          point.x + normal.x * n + binormal.x * w,
          point.y + normal.y * n + binormal.y * w,
          point.z + normal.z * n + binormal.z * w
        )
      }
    }
    const index: number[] = []
    const row = around + 1
    for (let i = 0; i < along; i++) {
      for (let j = 0; j < around; j++) {
        const p = i * row + j
        index.push(p, p + row, p + 1, p + 1, p + row, p + row + 1)
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, material)
    ;(material as Three.MeshStandardMaterial).side = THREE.DoubleSide
    mesh.castShadow = true
    rider.add(mesh)
    return mesh
  }

  const ball = (centre: [number, number, number], scale: [number, number, number], material: Three.Material) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), material)
    mesh.position.set(...centre)
    mesh.scale.set(...scale)
    mesh.castShadow = true
    rider.add(mesh)
    return mesh
  }

  // Hips to shoulders, flat over the tank
  limb(
    [
      [-0.36, 0.87, 0, 0.115, 1.3],
      [-0.22, 0.93, 0, 0.12, 1.35],
      [-0.02, 1.0, 0, 0.122, 1.45],
      [0.14, 1.05, 0, 0.115, 1.6],
      [0.24, 1.08, 0, 0.08, 1.35]
    ],
    leather,
    28
  )
  // Aerodynamic hump on the back, in the bike's colour
  limb(
    [
      [-0.14, 1.04, 0, 0.03, 1.6],
      [-0.03, 1.1, 0, 0.06, 1.5],
      [0.1, 1.135, 0, 0.055, 1.4],
      [0.2, 1.14, 0, 0.025, 1.3]
    ],
    panel
  )

  // Helmet and visor
  ball([0.35, 1.13, 0], [0.14, 0.124, 0.118], shell)
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.36, Math.PI * 0.24),
    visor
  )
  glass.position.set(0.355, 1.13, 0)
  glass.scale.set(0.144, 0.128, 0.122)
  glass.rotation.y = Math.PI / 2
  glass.rotation.z = -0.25
  rider.add(glass)

  for (const side of [1, -1] as const) {
    const out = side === inside
    // Arm: shoulder, elbow, wrist, then the glove on the grip
    limb(
      [
        [0.15, 1.04, 0.19 * side, 0.062],
        [0.24, 0.98, 0.29 * side, 0.054],
        [0.36, 0.94, 0.3 * side, 0.047],
        [0.47, 0.94, 0.27 * side, 0.04]
      ],
      leather
    )
    limb(
      [
        [0.2, 1.01, 0.25 * side, 0.057],
        [0.26, 0.97, 0.3 * side, 0.057]
      ],
      panel
    )
    ball([0.49, 0.94, 0.27 * side], [0.05, 0.04, 0.045], boot)

    // Leg: hip, knee, ankle. The inside knee points out of the bike.
    const knee: [number, number, number] = out
      ? [0.06, 0.6, 0.43 * side]
      : [0.1, 0.68, 0.22 * side]
    limb(
      [
        [-0.32, 0.83, 0.11 * side, 0.095],
        [-0.14, 0.76, (out ? 0.26 : 0.18) * side, 0.085],
        [knee[0], knee[1], knee[2], 0.068],
        [-0.08, 0.54, (out ? 0.3 : 0.2) * side, 0.055],
        [-0.2, 0.46, 0.19 * side, 0.05]
      ],
      leather
    )
    // Knee slider and boot
    ball([knee[0] + 0.02, knee[1] - 0.01, knee[2] + 0.03 * side], [0.06, 0.07, 0.05], panel)
    limb(
      [
        [-0.22, 0.5, 0.19 * side, 0.05],
        [-0.21, 0.42, 0.19 * side, 0.052],
        [-0.1, 0.39, 0.2 * side, 0.042]
      ],
      boot
    )
  }

  return rider
}
