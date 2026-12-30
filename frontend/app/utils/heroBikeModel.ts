import type * as Three from 'three'

// "Suzuki GSXR 750" by Silyboy, CC-BY-4.0. See public/models/gsxr750/license.txt.
const MODEL_URL = '/models/gsxr750/scene.gltf'
// Real wheelbase of the GSX-R 750, in metres: it sets the model's scale.
const WHEELBASE = 1.39

// Mesh names of the painted panels in the model.
const BODYWORK = /chassis/i

export type BikeWheel = { pivot: Three.Group; radius: number }

/**
 * Loads the model once and returns a function that makes a bike from it. Each
 * bike points along +x, stands on y = 0 and is centred between its wheels.
 * Each wheel gets a pivot on its axle so the scene can spin it. `tint`
 * recolours the bodywork: its silver panels take the colour, black stays black.
 */
export async function loadBikes(THREE: typeof Three) {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const gltf = await new GLTFLoader().loadAsync(MODEL_URL)
  return (tint?: number) => makeBike(THREE, gltf.scene.clone(true), tint)
}

function makeBike(THREE: typeof Three, model: Three.Object3D, tint?: number) {

  const box = new THREE.Box3()
  const part = (name: string) => {
    const node = model.getObjectByName(name)
    if (!node) throw new Error(`Bike model: part ${name} not found`)
    return node
  }
  const centreOf = (node: Three.Object3D) =>
    box.setFromObject(node).getCenter(new THREE.Vector3())

  const frame = new THREE.Group()
  frame.add(model)
  frame.updateMatrixWorld(true)

  // Turn the model so the front wheel is ahead of the rear one on x.
  const toFront = centreOf(part('Wheel_F_tyres')).sub(centreOf(part('Wheel_B_tyres')))
  frame.rotation.y = Math.atan2(toFront.z, toFront.x)
  frame.scale.setScalar(WHEELBASE / Math.hypot(toFront.x, toFront.z))
  frame.updateMatrixWorld(true)

  const front = centreOf(part('Wheel_F_tyres'))
  const rear = centreOf(part('Wheel_B_tyres'))
  const ground = box.setFromObject(frame).min.y
  frame.position.set(-(front.x + rear.x) / 2, -ground, -(front.z + rear.z) / 2)
  frame.updateMatrixWorld(true)

  const bike = new THREE.Group()
  bike.add(frame)

  const wheels: BikeWheel[] = ['F', 'B'].map((end) => {
    const tyre = part(`Wheel_${end}_tyres`)
    const size = box.setFromObject(tyre).getSize(new THREE.Vector3())
    const pivot = new THREE.Group()
    pivot.position.copy(box.getCenter(new THREE.Vector3()))
    bike.add(pivot)
    // attach() keeps each part where it is while it changes parent.
    pivot.attach(tyre)
    pivot.attach(part(`Wheel_${end}_rims`))
    return { pivot, radius: size.y / 2 }
  })

  bike.traverse((node) => {
    const mesh = node as Three.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true
    const original = mesh.material as Three.MeshStandardMaterial
    if (BODYWORK.test(mesh.name)) {
      // Lacquered paint: the model ships with a plain material.
      const paint = new THREE.MeshPhysicalMaterial({
        map: original.map,
        color: tint ?? 0xffffff,
        roughness: 0.38,
        metalness: 0.35,
        clearcoat: 1,
        clearcoatRoughness: 0.07,
        side: original.side
      })
      paint.envMapIntensity = 2
      mesh.material = paint
    } else {
      // Cloned: the bikes share their geometry, not their materials.
      const material = original.clone()
      material.envMapIntensity = 1.6
      mesh.material = material
    }
  })

  const bounds = box.setFromObject(bike)
  return { bike, wheels, nose: bounds.max.x, tail: bounds.min.x, height: bounds.max.y }
}
