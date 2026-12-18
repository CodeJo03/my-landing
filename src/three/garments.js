import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// 상품 id -> 메시 이름. 메시와 재질을 분리해 에셋만 따로 교체할 수 있다.
export const MESH_OF = {
  'white-tee': 'tee',
  'denim-pants': 'jeans',
  'brown-shoes': 'brown',
}

// scripts/build_models.py 의 bits 와 같은 값
const COVER_BIT = { tee: 1, jeans: 2, brown: 4 }

const base = `${import.meta.env.BASE_URL}models/`
const texLoader = new THREE.TextureLoader()
const texCache = new Map()
const loadTexture = (name, srgb) => {
  if (!texCache.has(name)) {
    texCache.set(
      name,
      texLoader.loadAsync(base + name).then((texture) => {
        texture.flipY = false
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping
        texture.anisotropy = 8
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace
        return texture
      }),
    )
  }
  return texCache.get(name)
}

// 원단 결: 편직 무늬를 캔버스로 만든다.
function weave() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let v = 0.5 + 0.28 * Math.sin((x / 8) * Math.PI * 2) * Math.cos(((y + Math.abs((x % 8) - 4)) / 8) * Math.PI * 2)
      v += (Math.random() - 0.5) * 0.16
      const i = (y * size + x) * 4
      image.data[i] = image.data[i + 1] = image.data[i + 2] = Math.max(0, Math.min(255, v * 255))
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

const fabric = (options) =>
  new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.92, metalness: 0, ...options })

async function createMaterial(id) {
  if (id === 'white-tee') {
    const [normalMap, aoMap] = await Promise.all([loadTexture('fold-normal.webp'), loadTexture('fold-ao.webp')])
    const bumpMap = weave()
    bumpMap.repeat.set(26, 26)
    const color = '#f1f0ec'
    return fabric({ color, normalMap, normalScale: new THREE.Vector2(1.5, 1.5), aoMap, aoMapIntensity: 0.7, bumpMap, bumpScale: 0.35, sheen: 0.25, sheenRoughness: 0.7, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.3) })
  }
  if (id === 'denim-pants') {
    const [map, normalMap, aoMap] = await Promise.all([loadTexture('denim.webp', true), loadTexture('fold-normal.webp'), loadTexture('fold-ao.webp')])
    return fabric({ map, normalMap, normalScale: new THREE.Vector2(1.2, 1.2), aoMap, aoMapIntensity: 0.35 })
  }
  if (id === 'brown-shoes') {
    const [map, normalMap] = await Promise.all([loadTexture('brown.webp', true), loadTexture('brown-normal.webp')])
    return fabric({ map, normalMap, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.45 })
  }
  throw new Error(`알 수 없는 상품: ${id}`)
}

const materialCache = new Map()
const getMaterial = (id) => {
  if (!materialCache.has(id)) materialCache.set(id, createMaterial(id))
  return materialCache.get(id)
}

export const mannequinMaterial = new THREE.MeshPhysicalMaterial({
  color: '#b9b6b0',
  roughness: 0.48,
  clearcoat: 0.22,
  clearcoatRoughness: 0.5,
})

const modelCache = new Map()
const loadModel = (gender) => {
  if (!modelCache.has(gender)) {
    const promise = new GLTFLoader().loadAsync(`${base}${gender}.glb`).then(({ scene }) => {
      const meshes = {}
      scene.traverse((node) => {
        if (node.isMesh) meshes[node.name] = node.geometry
      })
      return meshes
    })
    promise.catch(() => modelCache.delete(gender))
    modelCache.set(gender, promise)
  }
  return modelCache.get(gender)
}

// 옷에 완전히 덮인 면은 그리지 않아서 살이나 안쪽 옷이 뚫고 나오지 않는다.
function withoutCovered(geometry, bits) {
  const mask = geometry.getAttribute('_mask') ?? geometry.getAttribute('_MASK')
  if (!mask || !bits) return geometry
  const result = new THREE.BufferGeometry()
  Object.entries(geometry.attributes).forEach(([name, attribute]) => result.setAttribute(name, attribute))
  const source = geometry.index.array
  const kept = []
  for (let i = 0; i < source.length; i += 3) {
    const hidden = mask.getX(source[i]) & mask.getX(source[i + 1]) & mask.getX(source[i + 2]) & bits
    if (!hidden) kept.push(source[i], source[i + 1], source[i + 2])
  }
  result.setIndex(kept)
  result.userData.owned = true
  return result
}

const addMesh = (group, geometry, material) => {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

async function addGarment(group, meshes, id, coveredBy = 0) {
  const name = MESH_OF[id]
  addMesh(group, withoutCovered(meshes[name], coveredBy), await getMaterial(id))
}

/** outfit: { tops, bottoms, shoes } 상품 id */
export async function createDressedMannequin(gender, outfit) {
  const meshes = await loadModel(gender)
  const ids = [outfit.tops, outfit.bottoms, outfit.shoes].filter((id) => MESH_OF[id])
  const group = new THREE.Group()
  const bits = ids.reduce((sum, id) => sum | COVER_BIT[MESH_OF[id]], 0)
  addMesh(group, withoutCovered(meshes.body, bits), mannequinMaterial)
  await Promise.all(
    ids.map((id) => addGarment(group, meshes, id, id === outfit.bottoms && outfit.tops ? COVER_BIT.tee : 0)),
  )
  // 신발 밑창이 바닥에 닿도록 올린다.
  const box = new THREE.Box3().setFromObject(group)
  group.position.y = -box.min.y
  const root = new THREE.Group()
  root.add(group)
  return root
}

export async function createGarment(id, gender = 'male') {
  const meshes = await loadModel(gender)
  const group = new THREE.Group()
  await addGarment(group, meshes, id)
  return group
}

export function disposeOwned(root) {
  root.traverse((node) => {
    if (node.geometry?.userData.owned) node.geometry.dispose()
  })
}

/** 매장 조명: 모든 상품과 마네킹이 같은 값을 쓴다. */
export function lightScene(scene, renderer) {
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04)
  pmrem.dispose()
  scene.environment = environment.texture
  scene.environmentIntensity = 0.42
  const key = new THREE.DirectionalLight('#fffaf2', 1.75)
  key.position.set(-1.8, 3.4, 2.6)
  key.target.position.set(0, 0.9, 0)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.5, bottom: -1.3, near: 0.5, far: 8 })
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.012
  key.shadow.radius = 5
  const rim = new THREE.DirectionalLight('#eef3ff', 1.1)
  rim.position.set(2.2, 2.4, -2.4)
  scene.add(key, key.target, rim)
  return () => {
    environment.dispose()
    key.shadow.map?.dispose()
  }
}
