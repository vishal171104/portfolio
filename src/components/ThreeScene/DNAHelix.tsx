import React, { useRef, useMemo, useState, useEffect, useCallback, memo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Points, PointMaterial } from '@react-three/drei'
import { damp } from '@/lib/smoothScroll'

interface DNAHelixProps {
  count?: number;
  radius?: number;
  height?: number;
  turns?: number;
  interactive?: boolean;
  activeDomainId?: string | null;
  onHoverDomain?: (id: string | null) => void;
  onSelectDomain?: (id: string) => void;
  isScanning?: boolean;
  isDecoded?: boolean;
  // Smoothed scroll position (0..1), read every frame — never passed as a
  // prop value, so scrolling doesn't re-render the 400 beads.
  scroll?: { current: number };
  // Section lit by the scroll position (changes only at section boundaries)
  scrollLitDomain?: string | null;
}

const DOMAIN_COLORS: Record<string, string> = {
  skills: '#38bdf8',     // Blue
  experience: '#a855f7', // Purple
  projects: '#fbbf24',   // Gold
  education: '#22c55e',  // Green
}

const DOMAIN_IDS = ['skills', 'experience', 'projects', 'education']

// ── Geometry ────────────────────────────────────────────────────────────────
// The decoded helix follows real B-DNA proportions: it is RIGHT-handed (the
// old one twisted the wrong way — a classic DNA-illustration mistake), the
// pitch is ~3.3× the radius, there are ~12 nucleotides per turn, and the two
// backbones sit GROOVE apart instead of directly opposite, which opens up the
// characteristic major and minor grooves.
const DECODED_TURNS = 17
const DECODED_RADIUS = 1.7
const GROOVE = 2.2 // radians between the strands (same value as the 3D tour)
// Decoded strand ends fade over this fraction of the helix length.
const END_FADE = 0.05

// Base-pair palette shared with the 3D tour (DeepDive.tsx)
const BASE_COLORS = {
  A: new THREE.Color('#4f9dff'),
  T: new THREE.Color('#ffd24f'),
  G: new THREE.Color('#4fff88'),
  C: new THREE.Color('#ff5f6b'),
}
const BASE_PAIRS: Array<[keyof typeof BASE_COLORS, keyof typeof BASE_COLORS]> = [['A', 'T'], ['T', 'A'], ['G', 'C'], ['C', 'G']]
// Deterministic "sequence" so the base pairs don't reshuffle between renders
const pairAt = (n: number) => BASE_PAIRS[Math.floor(Math.abs(Math.sin(n * 12.9898) * 43758.5453)) % 4]

// Right-handed helix around +Y: (cos θ, y, −sin θ). Writing +sin here instead
// would mirror it into left-handed DNA.
const onHelix = (angle: number, r: number, y: number, out: THREE.Vector3) =>
  out.set(Math.cos(angle) * r, y, -Math.sin(angle) * r)

// Landing-page helix (looser, stylised) and decoded helix (realistic)
function heroPos(t: number, strand: 1 | 2, radius: number, height: number, turns: number, mix: number, out: THREE.Vector3) {
  const angle = t * Math.PI * 2 * turns + (strand === 2 ? Math.PI : 0)
  return onHelix(angle, radius * (1 - mix * 0.4), (t - 0.5) * height, out)
}
function decodedPos(t: number, strand: 1 | 2, height: number, out: THREE.Vector3, r = DECODED_RADIUS) {
  const angle = t * Math.PI * 2 * DECODED_TURNS + (strand === 2 ? GROOVE : 0)
  return onHelix(angle, r, (t - 0.5) * (height * 1.2), out)
}

const NO_SCROLL = { current: 0 }

const DNAHelix: React.FC<DNAHelixProps> = ({
  count = 200,
  radius = 4,
  height = 80,
  turns = 5,
  interactive = true,
  activeDomainId,
  onHoverDomain,
  onSelectDomain,
  isScanning = false,
  isDecoded = false,
  scroll = NO_SCROLL,
  scrollLitDomain = null,
}) => {
  const groupRef = useRef<THREE.Group>(null)
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)
  const [scanProgress, setScanProgress] = useState(-0.2)

  const transitionProgress = useRef(0)
  const particleRef = useRef<THREE.Points>(null)

  useEffect(() => {
    if (isScanning) setScanProgress(-0.2)
  }, [isScanning])

  const points = useMemo(() => {
    const list = []
    for (let i = 0; i < count; i++) {
        const t = i / (count - 1)
        const domainIndex = Math.floor(t * 4)
        const domainId = DOMAIN_IDS[Math.min(domainIndex, 3)]
        const color = DOMAIN_COLORS[domainId]
        list.push({ id: `s1-${i}`, domainId, color, strand: 1 as const, t })
        list.push({ id: `s2-${i}`, domainId, color, strand: 2 as const, t })
    }
    return list
  }, [count])

  const particleData = useMemo(() => {
    const positions = new Float32Array(300 * 3)
    const offsets = new Float32Array(300)
    for (let i = 0; i < 300; i++) offsets[i] = Math.random()
    return { positions, offsets }
  }, [])

  // Which sections are lit: the one in focus and the one the scroll rests on
  const lit = useMemo(() => new Set([activeDomainId, scrollLitDomain].filter(Boolean) as string[]), [activeDomainId, scrollLitDomain])
  const litKey = [...lit].sort().join('|')

  // Stable handlers so memoised beads don't re-render when the parent does
  const callbacks = useRef({ onHoverDomain, onSelectDomain })
  callbacks.current = { onHoverDomain, onSelectDomain }
  const handleOver = useCallback((id: string, domainId: string) => {
    setHoveredNode(id)
    callbacks.current.onHoverDomain?.(domainId)
  }, [])
  const handleOut = useCallback(() => {
    setHoveredNode(null)
    callbacks.current.onHoverDomain?.(null)
  }, [])
  const handleSelect = useCallback((domainId: string) => callbacks.current.onSelectDomain?.(domainId), [])

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime()
    const mix = transitionProgress.current

    // Smooth transition (frame-rate independent)
    transitionProgress.current = damp(transitionProgress.current, isDecoded ? 1 : 0, 2.45, delta)
    if (Math.abs(transitionProgress.current - (isDecoded ? 1 : 0)) < 1e-4) transitionProgress.current = isDecoded ? 1 : 0
    const sp = scroll.current

    if (groupRef.current) {
        // "Breathing" biological scale shifts
        const breath = 1 + Math.sin(time * 0.8) * 0.05
        groupRef.current.scale.set(breath, breath, breath)

        if (!isDecoded) {
            groupRef.current.rotation.y += 0.3 * Math.min(delta, 0.1)
            groupRef.current.rotation.z = Math.sin(time * 0.3) * 0.06
        } else {
            // Decoded vertical axis rotation follows the (already smoothed) scroll
            groupRef.current.rotation.y = damp(groupRef.current.rotation.y, Math.PI / 4 + sp * Math.PI * 2, 2.5, delta)
            groupRef.current.rotation.z = damp(groupRef.current.rotation.z, Math.sin(sp * 10) * 0.1, 3, delta)
        }

        if (interactive && !isDecoded) {
            groupRef.current.rotation.x = damp(groupRef.current.rotation.x, (state.pointer.y * Math.PI) / 10, 3, delta)
        }
    }

    if (isScanning && scanProgress < 1.1) {
      setScanProgress(p => p + delta * 0.5)
    }

    // Particles drift along the strands
    if (particleRef.current) {
        const pos = particleRef.current.geometry.attributes.position.array as Float32Array
        const h = new THREE.Vector3(), d = new THREE.Vector3()
        for (let i = 0; i < 300; i++) {
            const t = (particleData.offsets[i] + time * 0.05) % 1
            const strand = i % 2 === 0 ? 1 : 2
            onHelix(t * Math.PI * 2 * turns + (strand === 2 ? Math.PI : 0), radius * (1 - mix * 0.2), (t - 0.5) * height, h)
            decodedPos(t, strand, height, d, DECODED_RADIUS * 0.5 * (1 - mix * 0.5))
            h.lerp(d, mix)
            pos[i * 3] = h.x; pos[i * 3 + 1] = h.y; pos[i * 3 + 2] = h.z
        }
        particleRef.current.geometry.attributes.position.needsUpdate = true
    }
  })

  return (
    <group ref={groupRef}>
      <Points ref={particleRef}>
        <PointMaterial
            transparent
            vertexColors
            size={0.08}
            sizeAttenuation
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            color="#fff"
            opacity={0.3}
        />
      </Points>

      {/* Sequential Scanner Beam with Chromatic Aberration */}
      {isScanning && scanProgress > -0.1 && scanProgress < 1 && (
        <group position={[0, (scanProgress - 0.5) * height, 0]}>
           {/* Red channel (aberration) */}
           <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
             <ringGeometry args={[radius - 0.8, radius + 4.2, 64]} />
             <meshBasicMaterial color="#ff0044" transparent opacity={0.3} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
           </mesh>
           {/* Main Cyan beam */}
           <mesh rotation={[Math.PI / 2, 0, 0]}>
             <ringGeometry args={[radius - 1, radius + 4, 64]} />
             <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
           </mesh>
           {/* Blue channel (aberration) */}
           <mesh position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
             <ringGeometry args={[radius - 1.2, radius + 3.8, 64]} />
             <meshBasicMaterial color="#0044ff" transparent opacity={0.3} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
           </mesh>

           <pointLight color="#38bdf8" intensity={4} distance={15} />
           <pointLight position={[0, 0.5, 0]} color="#ff0044" intensity={2} distance={10} />
           <pointLight position={[0, -0.5, 0]} color="#0044ff" intensity={2} distance={10} />
        </group>
      )}

      {points.map((p) => (
        <Atom
           key={p.id}
           p={p}
           isDecoded={isDecoded}
           transitionProgress={transitionProgress}
           radius={radius}
           height={height}
           turns={turns}
           lit={lit.has(p.domainId)}
           isNodeHovered={hoveredNode === p.id}
           isScanReached={isScanning && scanProgress > p.t}
           isScanningRow={isScanning && Math.abs(p.t - scanProgress) < 0.05}
           isScanning={isScanning}
           onOver={handleOver}
           onOut={handleOut}
           onSelect={handleSelect}
        />
      ))}

      <Backbone
        height={height}
        transitionProgress={transitionProgress}
        lit={lit}
      />

      <BasePairs
        count={count}
        isDecoded={isDecoded}
        transitionProgress={transitionProgress}
        radius={radius}
        height={height}
        turns={turns}
        lit={lit}
        litKey={litKey}
        isScanning={isScanning}
        scanProgress={scanProgress}
      />
    </group>
  )
}

// ── Nucleotides (the interactive beads) ─────────────────────────────────────
// Memoised with primitive props: hovering one bead or moving the scan line
// re-renders only the beads whose look actually changes.
interface AtomProps {
    p: { id: string; domainId: string; color: string; strand: 1 | 2; t: number }
    isDecoded: boolean
    transitionProgress: { current: number }
    radius: number; height: number; turns: number
    lit: boolean
    isNodeHovered: boolean
    isScanReached: boolean
    isScanningRow: boolean
    isScanning: boolean
    onOver: (id: string, domainId: string) => void
    onOut: () => void
    onSelect: (domainId: string) => void
}

const Atom = memo(({ p, isDecoded, transitionProgress, radius, height, turns, lit, isNodeHovered, isScanReached, isScanningRow, isScanning, onOver, onOut, onSelect }: AtomProps) => {
    const meshRef = useRef<THREE.Group>(null)
    const matRef = useRef<THREE.MeshPhysicalMaterial>(null)
    const tmp = useMemo(() => ({ h: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(), lastMix: -1 }), [])

    useFrame(() => {
        if (!meshRef.current) return

        const mix = transitionProgress.current
        // Position only changes while the helix morphs between its two shapes
        if (mix !== tmp.lastMix) {
            heroPos(p.t, p.strand, radius, height, turns, mix, tmp.h)
            decodedPos(p.t, p.strand, height, tmp.d)
            meshRef.current.position.copy(tmp.h.lerp(tmp.d, mix))
            tmp.lastMix = mix
        }

        if (lit) {
            // Decoded beads sit close together, so the pulse stays gentle —
            // a big swell merges neighbours into one solid glowing tube.
            const k = isDecoded
                ? 1.06 + Math.sin(Date.now() * 0.006) * 0.06
                : 1.3 + Math.sin(Date.now() * 0.008) * 0.2
            meshRef.current.scale.lerp(tmp.s.set(k, k, k), 0.1)
        } else if (meshRef.current.scale.x !== 1) {
            meshRef.current.scale.lerp(tmp.s.set(1, 1, 1), 0.1)
            if (Math.abs(meshRef.current.scale.x - 1) < 1e-3) meshRef.current.scale.set(1, 1, 1)
        }

        // Taper the strand ends in the decoded view instead of stopping on a
        // hard, over-bright cap.
        if (matRef.current && isDecoded) {
            matRef.current.opacity = Math.min(1, Math.min(p.t, 1 - p.t) / END_FADE)
        }
    })

    const isHovered = isNodeHovered || lit

    // Landing/scan view keeps its original chunky beads. The decoded view is
    // seen up close: small glossy beads (the phosphate groups) threaded on a
    // translucent backbone, lit by the studio environment rather than by
    // their own glow.
    const beadRadius = isDecoded
        ? (isNodeHovered ? 0.34 : lit ? 0.24 : 0.2)
        : (isHovered ? 0.6 : 0.3)
    const glow = isScanningRow ? 8
        : isDecoded ? (isNodeHovered ? 2.2 : lit ? 0.9 : 0.3)
        : isHovered ? 8 : (isScanReached ? 2 : 0.2)

    return (
        <group
            ref={meshRef}
            onPointerOver={(e) => {
                e.stopPropagation()
                onOver(p.id, p.domainId)
            }}
            onPointerOut={onOut}
            onClick={() => onSelect(p.domainId)}
        >
            {/* Larger hit-target so hovering the thin strand is forgiving. Hidden:
                still caught by the pointer, but never drawn (400 fewer draw calls). */}
            <mesh visible={false}>
                <sphereGeometry args={[0.9, 8, 8]} />
                <meshBasicMaterial />
            </mesh>
            <mesh>
                <sphereGeometry args={[beadRadius, 20, 20]} />
                <meshPhysicalMaterial
                    ref={matRef}
                    color={isScanningRow ? '#fff' : (isScanReached || isDecoded ? p.color : '#222')}
                    emissive={isScanningRow ? '#fff' : (isScanReached || isDecoded ? p.color : '#111')}
                    emissiveIntensity={glow}
                    roughness={0.22}
                    metalness={0.05}
                    clearcoat={1}
                    clearcoatRoughness={0.12}
                    transparent
                    opacity={isDecoded ? 1 : (isScanReached || isScanning ? 1 : 0.3)}
                />
            </mesh>
        </group>
    )
})

// ── Sugar-phosphate backbone ────────────────────────────────────────────────
// A translucent, glass-like tube threading each strand's beads in the decoded
// view. One segment per strand per section so each section can light up on
// its own. Purely visual: it never catches the pointer.
class StrandCurve extends THREE.Curve<THREE.Vector3> {
    constructor(private t0: number, private t1: number, private strand: 1 | 2, private height: number) { super() }
    getPoint(u: number, target = new THREE.Vector3()) {
        return decodedPos(this.t0 + (this.t1 - this.t0) * u, this.strand, this.height, target)
    }
}

const Backbone = ({ height, transitionProgress, lit }: { height: number; transitionProgress: { current: number }; lit: Set<string> }) => {
    const segments = useMemo(() => {
        const list: { key: string; domainId: string; geometry: THREE.TubeGeometry }[] = []
        DOMAIN_IDS.forEach((domainId, d) => {
            const t0 = Math.max(d / 4, END_FADE * 0.6)
            const t1 = Math.min((d + 1) / 4, 1 - END_FADE * 0.6)
            for (const strand of [1, 2] as const) {
                const turnsInSegment = (t1 - t0) * DECODED_TURNS
                list.push({
                    key: `${domainId}-${strand}`,
                    domainId,
                    geometry: new THREE.TubeGeometry(new StrandCurve(t0, t1, strand, height), Math.ceil(turnsInSegment * 28), 0.075, 10, false),
                })
            }
        })
        return list
    }, [height])

    useEffect(() => () => segments.forEach(s => s.geometry.dispose()), [segments])

    const mats = useRef<(THREE.MeshPhysicalMaterial | null)[]>([])
    const meshes = useRef<(THREE.Mesh | null)[]>([])

    useFrame(() => {
        // Fades in only once the beads have settled into the decoded shape
        const fade = THREE.MathUtils.smoothstep(transitionProgress.current, 0.65, 1)
        mats.current.forEach((m, i) => {
            if (!m) return
            m.opacity = 0.42 * fade
            if (meshes.current[i]) meshes.current[i]!.visible = fade > 0.01
        })
    })

    return (
        <group>
            {segments.map((s, i) => {
                const isLitSeg = lit.has(s.domainId)
                const color = DOMAIN_COLORS[s.domainId]
                return (
                    <mesh
                        key={s.key}
                        ref={(m) => { meshes.current[i] = m; if (m) m.raycast = () => {} }}
                        geometry={s.geometry}
                        visible={false}
                    >
                        <meshPhysicalMaterial
                            ref={(m) => { mats.current[i] = m }}
                            color={color}
                            emissive={color}
                            emissiveIntensity={isLitSeg ? 0.45 : 0.1}
                            roughness={0.1}
                            metalness={0}
                            clearcoat={1}
                            clearcoatRoughness={0.05}
                            transparent
                            opacity={0}
                            depthWrite={false}
                        />
                    </mesh>
                )
            })}
        </group>
    )
}

// ── Base pairs ──────────────────────────────────────────────────────────────
// Every nucleotide pairs with the one across: each rung is two flat half-plates
// (A–T or G–C, in the textbook colours), stacked like real base pairs rather
// than drawn as thin sticks. Instanced: two draw calls for all 2×count halves.
const BasePairs = ({ count, isDecoded, transitionProgress, radius, height, turns, lit, litKey, isScanning, scanProgress }: any) => {
    const halfA = useRef<THREE.InstancedMesh>(null)
    const halfB = useRef<THREE.InstancedMesh>(null)
    const tmp = useMemo(() => ({
        dummy: new THREE.Object3D(),
        h1: new THREE.Vector3(), h2: new THREE.Vector3(), d1: new THREE.Vector3(), d2: new THREE.Vector3(),
        mid: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Color(),
    }), [])

    const geometry = useMemo(() => new THREE.BoxGeometry(0.36, 0.07, 1), [])
    useEffect(() => () => geometry.dispose(), [geometry])

    const lastKey = useRef('')
    useFrame(() => {
        if (!halfA.current || !halfB.current) return
        const mix = transitionProgress.current
        // 400 matrices only need rebuilding while something actually changes
        const key = `${mix}|${isDecoded}|${isScanning ? scanProgress : ''}|${litKey}`
        if (key === lastKey.current) return
        lastKey.current = key
        // The landing view shows a sparse ladder (every 4th pair, as before);
        // the rest fill in as the helix settles into its decoded shape.
        const fill = THREE.MathUtils.smoothstep(mix, 0.5, 1)
        const { dummy, h1, h2, d1, d2, mid, a, b, c } = tmp

        for (let n = 0; n < count; n++) {
            const t = n / (count - 1)
            const visible = isDecoded || (isScanning && scanProgress > t) || (isScanning && Math.abs(t - scanProgress) < 0.1)
            const sparse = n % 4 === 0 ? 1 : fill
            const endFade = isDecoded ? Math.min(1, Math.min(t, 1 - t) / END_FADE) : 1
            // Never exactly 0: a zero-scale instance matrix turns the shader's
            // normal maths into NaN, and bloom would smear that over the frame.
            const s = Math.max(visible ? sparse * endFade : 0, 1e-4)

            heroPos(t, 1, radius, height, turns, mix, h1)
            heroPos(t, 2, radius, height, turns, mix, h2)
            decodedPos(t, 1, height, d1)
            decodedPos(t, 2, height, d2)
            a.copy(h1).lerp(d1, mix)
            b.copy(h2).lerp(d2, mix)
            mid.copy(a).add(b).multiplyScalar(0.5)

            for (const [mesh, from, base] of [[halfA.current, a, 0], [halfB.current, b, 1]] as const) {
                // Each half runs from its backbone to the middle of the rung
                dummy.position.copy(from).add(mid).multiplyScalar(0.5)
                dummy.lookAt(mid)
                dummy.scale.set(s, s, Math.max(from.distanceTo(mid) - 0.12, 0.001) * Math.min(1, s * 4))
                dummy.updateMatrix()
                mesh.setMatrixAt(n, dummy.matrix)

                const domainId = DOMAIN_IDS[Math.min(Math.floor(t * 4), 3)]
                c.copy(BASE_COLORS[pairAt(n)[base]]).multiplyScalar(lit.has(domainId) || !isDecoded ? 1 : 0.4)
                mesh.setColorAt(n, c)
            }
        }
        for (const mesh of [halfA.current, halfB.current]) {
            mesh.instanceMatrix.needsUpdate = true
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        }
    })

    const material = (
        <meshPhysicalMaterial roughness={0.35} metalness={0} clearcoat={0.6} clearcoatRoughness={0.3} emissive="#ffffff" emissiveIntensity={0.04} />
    )

    return (
        <group>
            <instancedMesh ref={halfA} args={[geometry, undefined, count]} frustumCulled={false} raycast={() => null}>{material}</instancedMesh>
            <instancedMesh ref={halfB} args={[geometry, undefined, count]} frustumCulled={false} raycast={() => null}>{material}</instancedMesh>
        </group>
    )
}

export default DNAHelix
