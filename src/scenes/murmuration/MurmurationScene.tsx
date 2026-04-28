import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree }                   from '@react-three/fiber'
import * as THREE                               from 'three'
import type { SceneProps }                      from '@/types/audio'
import tunnelVert           from '@/shaders/tunnel.vert.glsl'
import murmComputeFrag      from '@/shaders/murmuration_compute.frag.glsl'
import murmVert             from '@/shaders/murmuration.vert.glsl'
import murmFrag             from '@/shaders/murmuration.frag.glsl'

const TEX   = 100
const COUNT = TEX * TEX

function makeRT() {
  return new THREE.WebGLRenderTarget(TEX, TEX, {
    minFilter:   THREE.NearestFilter,
    magFilter:   THREE.NearestFilter,
    type:        THREE.HalfFloatType,
    format:      THREE.RGBAFormat,
    depthBuffer: false,
  })
}

const SEED_POS_FRAG = `
  varying vec2 vUv;
  float h(float n){ return fract(sin(n)*43758.5453); }
  void main(){
    float id = vUv.y * float(${TEX}) + vUv.x;
    gl_FragColor = vec4(h(id*0.1+0.1)*6.0-3.0, h(id*0.1+0.2)*6.0-3.0, h(id*0.1+0.3)*6.0-3.0, 1.0);
  }
`
const SEED_VEL_FRAG = `
  varying vec2 vUv;
  float h(float n){ return fract(sin(n)*43758.5453); }
  void main(){
    float id = vUv.y * float(${TEX}) + vUv.x;
    gl_FragColor = vec4((h(id*0.2+1.1)-0.5)*0.4, (h(id*0.2+1.2)-0.5)*0.4, (h(id*0.2+1.3)-0.5)*0.4, 1.0);
  }
`
const POS_INT_FRAG = `
  uniform sampler2D u_posTex;
  uniform sampler2D u_velTex;
  uniform float     u_delta;
  varying vec2 vUv;
  void main(){
    vec3 p = texture2D(u_posTex, vUv).xyz;
    vec3 v = texture2D(u_velTex, vUv).xyz;
    gl_FragColor = vec4(p + v * u_delta, 1.0);
  }
`

export function MurmurationScene({ bands, beatImpulse, intensity, palette, tension }: SceneProps) {
  const { gl } = useThree()

  const posA = useMemo(() => makeRT(), [])
  const posB = useMemo(() => makeRT(), [])
  const velA = useMemo(() => makeRT(), [])
  const velB = useMemo(() => makeRT(), [])

  const pingRef = useRef({ posRead: posA, posWrite: posB, velRead: velA, velWrite: velB })

  const [computeScene] = useState(() => new THREE.Scene())
  const [computeCamera] = useState(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))
  const computeQuadRef = useRef<THREE.Mesh | null>(null)

  const velMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader:   tunnelVert,
    fragmentShader: murmComputeFrag,
    uniforms: {
      u_posTex:      { value: null as THREE.Texture | null },
      u_velTex:      { value: null as THREE.Texture | null },
      u_time:        { value: 0 },
      u_bass:        { value: 0 },
      u_high:        { value: 0 },
      u_intensity:   { value: 1 },
      u_beatImpulse: { value: 0 },
      u_tension:     { value: 0 },
      u_delta:       { value: 0.016 },
    },
    depthWrite: false,
    depthTest:  false,
  }), [])

  const posMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader:   tunnelVert,
    fragmentShader: POS_INT_FRAG,
    uniforms: {
      u_posTex: { value: null as THREE.Texture | null },
      u_velTex: { value: null as THREE.Texture | null },
      u_delta:  { value: 0.016 },
    },
    depthWrite: false,
    depthTest:  false,
  }), [])

  const renderMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader:   murmVert,
    fragmentShader: murmFrag,
    uniforms: {
      u_posTex:      { value: null as THREE.Texture | null },
      u_velTex:      { value: null as THREE.Texture | null },
      u_intensity:   { value: 1 },
      u_beatImpulse: { value: 0 },
      u_color1:      { value: new THREE.Color(palette[1]) },
      u_color2:      { value: new THREE.Color(palette[2]) },
    },
    transparent: true,
    depthWrite:  false,
    depthTest:   false,
    blending:    THREE.AdditiveBlending,
  }), []) // eslint-disable-line react-hooks/exhaustive-deps

  const particleGeo = useMemo(() => {
    const positions = new Float32Array(COUNT * 3)
    const texUvs    = new Float32Array(COUNT * 2)
    for (let i = 0; i < COUNT; i++) {
      const x = i % TEX
      const y = Math.floor(i / TEX)
      texUvs[i * 2]     = (x + 0.5) / TEX
      texUvs[i * 2 + 1] = (y + 0.5) / TEX
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aTexUv',   new THREE.BufferAttribute(texUvs,    2))
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5)
    return geo
  }, [])

  useEffect(() => {
    const geo  = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, velMat)
    computeScene.add(mesh)
    computeQuadRef.current = mesh

    const seedScene  = new THREE.Scene()
    const seedCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    const runSeed = (frag: string, targets: THREE.WebGLRenderTarget[]) => {
      const mat  = new THREE.ShaderMaterial({ vertexShader: tunnelVert, fragmentShader: frag, depthWrite: false, depthTest: false })
      const smsh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
      seedScene.add(smsh)
      targets.forEach(rt => {
        gl.setRenderTarget(rt)
        gl.clear()
        gl.render(seedScene, seedCamera)
      })
      seedScene.remove(smsh)
      smsh.geometry.dispose()
      mat.dispose()
    }

    runSeed(SEED_POS_FRAG, [posA, posB])
    runSeed(SEED_VEL_FRAG, [velA, velB])
    gl.setRenderTarget(null)

    renderMat.uniforms.u_posTex.value = posA.texture
    renderMat.uniforms.u_velTex.value = velA.texture

    return () => {
      computeScene.remove(mesh)
      geo.dispose()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => {
    posA.dispose(); posB.dispose(); velA.dispose(); velB.dispose()
    velMat.dispose(); posMat.dispose(); renderMat.dispose()
    particleGeo.dispose()
  }, [posA, posB, velA, velB, velMat, posMat, renderMat, particleGeo])

  useFrame(({ clock }, delta) => {
    const { posRead, posWrite, velRead, velWrite } = pingRef.current
    const t  = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)

    const vu = velMat.uniforms
    vu.u_posTex.value      = posRead.texture
    vu.u_velTex.value      = velRead.texture
    vu.u_time.value        = t
    vu.u_bass.value        = bands.bass
    vu.u_high.value        = bands.high
    vu.u_intensity.value   = intensity
    vu.u_beatImpulse.value = beatImpulse
    vu.u_tension.value     = tension
    vu.u_delta.value       = dt

    const quad = computeQuadRef.current
    if (!quad) return

    quad.material = velMat
    gl.setRenderTarget(velWrite)
    gl.render(computeScene, computeCamera)

    const pu = posMat.uniforms
    pu.u_posTex.value = posRead.texture
    pu.u_velTex.value = velWrite.texture
    pu.u_delta.value  = dt

    quad.material = posMat
    gl.setRenderTarget(posWrite)
    gl.render(computeScene, computeCamera)

    gl.setRenderTarget(null)

    pingRef.current = {
      posRead:  posWrite,
      posWrite: posRead,
      velRead:  velWrite,
      velWrite: velRead,
    }

    renderMat.uniforms.u_posTex.value      = posWrite.texture
    renderMat.uniforms.u_velTex.value      = velWrite.texture
    renderMat.uniforms.u_intensity.value   = intensity
    renderMat.uniforms.u_beatImpulse.value = beatImpulse
    renderMat.uniforms.u_color1.value.set(palette[1])
    renderMat.uniforms.u_color2.value.set(palette[2])
  }, 1)

  return (
    <points frustumCulled={false}>
      <primitive object={particleGeo} attach="geometry" />
      <primitive object={renderMat}   attach="material" />
    </points>
  )
}
