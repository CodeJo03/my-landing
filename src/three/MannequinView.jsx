import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { createDressedMannequin, disposeOwned, lightScene } from './garments'

/** 전면·후면 두 시점만 제공하는 3D 마네킹 */
export default function MannequinView({ gender, height, outfit, side, label }) {
  const hostRef = useRef(null)
  const stageRef = useRef(null)
  const [status, setStatus] = useState('loading')
  const { tops, bottoms, shoes } = outfit
  const viewRef = useRef({ height, side })

  const draw = () => {
    const stage = stageRef.current
    if (!stage?.model) return
    const scale = viewRef.current.height / 175
    stage.model.scale.set(scale ** 0.6, scale, scale ** 0.6)
    stage.model.rotation.y = viewRef.current.side === 'back' ? Math.PI : 0
    stage.render()
  }

  useEffect(() => {
    const host = hostRef.current
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setStatus('error')
      return undefined
    }
    const scene = new THREE.Scene()
    const unlight = lightScene(scene, renderer)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2, 48), new THREE.ShadowMaterial({ opacity: 0.22 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30)
    const render = () => renderer.render(scene, camera)
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host
      if (!w || !h) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(w, h)
      camera.aspect = w / h
      const distance = Math.max(5.1, 2.5 / camera.aspect)
      camera.position.set(0, 1.1, distance)
      camera.lookAt(0, 0.95, 0)
      camera.updateProjectionMatrix()
      render()
    }
    host.append(renderer.domElement)
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    stageRef.current = { scene, render, model: null }
    return () => {
      observer.disconnect()
      if (stageRef.current?.model) disposeOwned(stageRef.current.model)
      stageRef.current = null
      unlight()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  useEffect(() => {
    let active = true
    createDressedMannequin(gender, { tops, bottoms, shoes })
      .then((model) => {
        const stage = stageRef.current
        if (!active || !stage) return disposeOwned(model)
        if (stage.model) {
          stage.scene.remove(stage.model)
          disposeOwned(stage.model)
        }
        stage.model = model
        stage.scene.add(model)
        draw()
        setStatus('ready')
        return undefined
      })
      .catch(() => active && setStatus('error'))
    return () => {
      active = false
    }
  }, [gender, tops, bottoms, shoes])

  useEffect(() => {
    viewRef.current = { height, side }
    draw()
  }, [height, side])

  return (
    <div className="mannequin-canvas" ref={hostRef} role="img" aria-label={label}>
      {status === 'loading' && <p>마네킹을 불러오는 중입니다</p>}
      {status === 'error' && <p>3D 마네킹을 표시할 수 없습니다</p>}
    </div>
  )
}
