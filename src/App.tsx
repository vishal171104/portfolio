import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerspectiveCamera, Stars } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette, Noise } from '@react-three/postprocessing'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { 
  Code2, BrainCircuit, Layers, GraduationCap, X, 
  Terminal, Activity, ShieldCheck, Database, Cpu, Mail, Github, Linkedin, MousePointerClick, Sparkles
} from 'lucide-react'
import { cn } from '@/lib/utils'
import Universe from './components/ThreeScene/Universe'
import DNAHelix from './components/ThreeScene/DNAHelix'
// Static import on purpose — see the comment at the render site: React.lazy
// deadlocks the R3F canvas init in production builds.
import DeepDive from './components/ThreeScene/DeepDive'
import MutationLog from './components/MutationLog'
import CustomCursor from './components/CustomCursor'
import DetailPanel from './components/DetailPanel'
import { damp, wheelPixels, createSnapper } from './lib/smoothScroll'

const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768)
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return isMobile
}

// --- DATA ---
const DOMAINS = [
  {
    id:'skills', label:'Skills', color:'#38bdf8', icon: Code2,
    subtitle:'Languages & Tools',
    stats: { count: 24, label: 'Techs' },
    details: [
        { label: 'AI / ML', value: 'NLP · Computer Vision · DistilBERT' },
        { label: 'Frontend', value: 'React · Next.js · Flutter' },
        { label: 'Backend', value: 'Python / FastAPI · Node / Express' }
    ]
  },
  {
    id:'experience', label:'Experience', color:'#a855f7', icon: Layers,
    subtitle:'Internships & Roles',
    stats: { count: 5, label: 'Roles' },
    details: [
        { label: 'Alined', value: 'AI + Full-Stack Developer' },
        { label: 'Digit7', value: 'AI/ML Intern — Computer Vision' },
        { label: 'SST · NRL', value: 'Full-Stack Dev Intern' },
        { label: 'NUS · GreenOrange', value: 'ML Academic & Frontend Intern' }
    ]
  },
  {
    id:'projects', label:'Projects', color:'#fbbf24', icon: BrainCircuit,
    subtitle:'Selected Work',
    stats: { count: 4, label: 'Built' },
    details: [
        { label: 'TicketAI', value: 'NLP Support Classifier — 96.5%' },
        { label: 'RankGym', value: 'Gamified iOS Fitness App' },
        { label: 'Retail', value: 'MaligaiKadai Management System' }
    ]
  },
  {
    id:'education', label:'Education', color:'#22c55e', icon: GraduationCap,
    subtitle:'Degree & Certifications',
    stats: { count: 7.57, label: 'CGPA' },
    details: [
        { label: 'VIT Vellore', value: 'B.Tech CSE (2022-26)' },
        { label: 'Scores', value: 'CGPA 7.57 · IELTS 7.0 (C1)' }
    ]
  },
];


// Pulls its child toward the cursor while hovered and springs back on leave.
// Strength is the fraction of the cursor's offset-from-center applied.
// The OUTER div stays put and owns measurement + mouse events; only the inner
// div translates — measuring the moving element would feed back into itself.
const Magnetic = ({ children, strength = 0.3, className }: { children: React.ReactNode; strength?: number; className?: string }) => {
  const ref = useRef<HTMLDivElement>(null)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  return (
    <div
      ref={ref}
      className={className}
      onMouseMove={(e) => {
        const r = ref.current?.getBoundingClientRect()
        if (!r) return
        setOffset({
          x: (e.clientX - r.left - r.width / 2) * strength,
          y: (e.clientY - r.top - r.height / 2) * strength,
        })
      }}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
    >
      <motion.div
        animate={{ x: offset.x, y: offset.y }}
        transition={{ type: 'spring', stiffness: 220, damping: 16, mass: 0.4 }}
      >
        {children}
      </motion.div>
    </div>
  )
}

// Scrambles through genome-flavoured glyphs before locking each letter in,
// left to right — the name literally "decodes" on arrival.
const DecodeText = ({ text }: { text: string }) => {
  const [display, setDisplay] = useState(text)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const GLYPHS = 'ACGTACGT<>/\\|=~'
    const DURATION_MS = 1500
    // Elapsed-time based (not frame-counted) so throttled timers in background
    // tabs still finish the decode on schedule.
    const start = performance.now()
    const id = setInterval(() => {
      const progress = (performance.now() - start) / DURATION_MS
      setDisplay(text.split('').map((ch, i) => {
        if (ch === ' ') return ' '
        // Each letter locks in once the sweep passes its position
        return (i / text.length) < (progress * 1.3 - 0.15)
          ? ch
          : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
      }).join(''))
      if (progress >= 1) {
        setDisplay(text)
        clearInterval(id)
      }
    }, 40)
    return () => clearInterval(id)
  }, [text])
  return <>{display}</>
}

// Soft studio reflections for the helix's glossy beads and backbone. Built
// in-memory from three's RoomEnvironment — no HDR download, so nothing can
// hang the scene the way a dead font/HDR URL would.
const StudioEnvironment = () => {
    const { gl, scene } = useThree()
    useEffect(() => {
        const pmrem = new THREE.PMREMGenerator(gl)
        const room = new RoomEnvironment()
        const env = pmrem.fromScene(room, 0.04).texture
        scene.environment = env
        scene.environmentIntensity = 0.55
        return () => {
            scene.environment = null
            env.dispose()
            pmrem.dispose()
            room.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.() })
        }
    }, [gl, scene])
    return null
}

type ScrollState = { target: number; current: number }
type Pointer = { x: number; y: number }

// Eases the displayed scroll toward its target every frame and tells React
// only when something it renders actually changes: the section in focus, or
// which section the helix should light. Scrolling itself never re-renders.
const ScrollDriver = ({ scroll, stage, onSection, onLit }: {
    scroll: ScrollState; stage: string
    onSection: (index: number) => void; onLit: (domainId: string | null) => void
}) => {
    const last = useRef({ section: -1, lit: undefined as string | null | undefined, stage: '' })
    useFrame((_, dt) => {
        scroll.current = damp(scroll.current, scroll.target, 8, dt)
        if (Math.abs(scroll.target - scroll.current) < 1e-5) scroll.current = scroll.target

        const f = scroll.current * 3
        const section = Math.round(f)
        if (section !== last.current.section || stage !== last.current.stage) {
            last.current.section = section
            last.current.stage = stage
            onSection(section)
        }
        const lit = Math.abs(f - section) < 0.15 ? DOMAINS[section].id : null
        if (lit !== last.current.lit) {
            last.current.lit = lit
            onLit(lit)
        }
    })
    return null
}

const CinematicCamera = ({ stage, scroll, pointer }: { stage: string, scroll: ScrollState, pointer: Pointer }) => {
    const { camera } = useThree()
    useFrame((state, dt) => {
        let targetZ = 30
        let targetY = 0
        let targetX = 0

        if (stage === 'scanning') {
            targetZ = 20
            targetY = Math.sin(state.clock.elapsedTime) * 1.5
        } else if (stage === 'decoded') {
            targetZ = 28
            targetX = 8
            // Match the DNAHelix height (80) with some padding
            targetY = (scroll.current - 0.5) * 70
        } else if (stage === 'detail') {
            targetZ = 15
            targetX = -4
            targetY = (scroll.current - 0.5) * 70
        }

        // Cursor parallax: the camera leans a few units toward the pointer while
        // still LOOKING at the un-shifted target, so the scene visibly shifts
        // perspective instead of just rotating. Strongest on the hero.
        const parallax = stage === 'hero' ? 4 : stage === 'decoded' ? 1.5 : 0
        const lookY = targetY
        targetX += pointer.x * parallax
        targetY += -pointer.y * parallax * 0.75

        // The scroll value is already eased, so the vertical follow can be
        // tighter than the slow cinematic dolly between stages.
        const follow = stage === 'decoded' || stage === 'detail' ? 4.5 : 2.45
        camera.position.z = damp(camera.position.z, targetZ, 2.45, dt)
        camera.position.y = damp(camera.position.y, targetY, follow, dt)
        camera.position.x = damp(camera.position.x, targetX, 2.45, dt)
        camera.lookAt(0, lookY, 0)
    })
    return null
}

// The hero name tilts toward the cursor. It writes its own transform each
// frame instead of going through React state, so moving the mouse never
// re-renders the page (or the 3D scene behind it).
const TiltTitle = ({ pointer, children }: { pointer: Pointer; children: React.ReactNode }) => {
    const ref = useRef<HTMLHeadingElement>(null)
    useEffect(() => {
        let raf = 0, last = ''
        const tick = () => {
            const next = `perspective(1000px) rotateX(${pointer.y * -6}deg) rotateY(${pointer.x * 6}deg) translateZ(0)`
            if (ref.current && next !== last) {
                ref.current.style.transform = next
                last = next
            }
            raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(raf)
    }, [pointer])
    return (
        <h1
            ref={ref}
            className="text-5xl sm:text-7xl md:text-8xl lg:text-[10rem] font-black tracking-tighter text-center bg-gradient-to-b from-white via-white to-white/20 bg-clip-text text-transparent leading-[0.85] md:leading-[0.8] transition-transform duration-300 ease-out will-change-transform"
        >
            {children}
        </h1>
    )
}

const App: React.FC = () => {
  const [viewStage, setViewStage] = useState<'hero' | 'scanning' | 'decoded' | 'detail' | 'cinematic'>('hero')
  const [activeDomain, setActiveDomain] = useState<string | null>(null)
  const [scanLogs, setScanLogs] = useState<string[]>([])
  // Scroll and pointer live in refs: they change every frame, and nothing
  // React renders depends on their exact value.
  const scroll = useRef<ScrollState>({ target: 0, current: 0 }).current
  const pointer = useRef<Pointer>({ x: 0, y: 0 }).current
  const [scrollLitDomain, setScrollLitDomain] = useState<string | null>(null)
  // Which chapter a 3D tour opens at (set from the detail panel's selection)
  const [diveStart, setDiveStart] = useState(0)
  // The section card a detail panel opened from: its shared-layout key stays
  // fixed while the visitor switches sections inside the panel, so switching
  // crossfades the content instead of re-morphing from another card.
  const panelOrigin = useRef<string | null>(null)
  const prevStage = useRef(viewStage)
  if (viewStage === 'detail' && prevStage.current !== 'detail') panelOrigin.current = activeDomain
  prevStage.current = viewStage
  // Terminal overlay: 'boot' from the landing icon, 'ask' from the Ask button
  const [terminal, setTerminal] = useState<null | 'boot' | 'ask'>(null)
  const [showGuide, setShowGuide] = useState(false)   // one-time nav hint in the decoded view
  const guideShownRef = useRef(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const isMobileHint = useIsMobile()

  // Show the "how to navigate" hint once the sections first appear, then fade
  // it after 8s. It also disappears the instant a section is opened, since it
  // only renders while viewStage === 'decoded'.
  useEffect(() => {
    if (viewStage === 'decoded' && !guideShownRef.current) {
      guideShownRef.current = true
      setShowGuide(true)
      const t = setTimeout(() => setShowGuide(false), 8000)
      return () => clearTimeout(t)
    }
  }, [viewStage])

  useEffect(() => {
    const handleMouse = (e: MouseEvent) => {
        pointer.x = (e.clientX / window.innerWidth) - 0.5
        pointer.y = (e.clientY / window.innerHeight) - 0.5
    }
    window.addEventListener('mousemove', handleMouse, { passive: true })
    return () => window.removeEventListener('mousemove', handleMouse)
  }, [pointer])

  // Scrolling the helix: wheel, trackpad, touch and keys all move a target
  // (in sections: 0..3); the ScrollDriver eases toward it, and each gesture
  // settles on a section once input goes quiet.
  useEffect(() => {
    if (viewStage !== 'decoded') return
    const SECTIONS = DOMAINS.length - 1
    const snapper = createSnapper({ delay: 160, threshold: 0.05 })
    const clampSteps = (v: number) => Math.min(Math.max(v, 0), SECTIONS)
    const read = () => scroll.target * SECTIONS
    const write = (steps: number) => { scroll.target = clampSteps(steps) / SECTIONS }
    const nudge = (steps: number) => {
        write(clampSteps(read() + steps))
        snapper.input(read, write)
    }
    const overlayOpen = () => !!document.querySelector('[data-overlay-open]')

    const onWheel = (e: WheelEvent) => {
        if (overlayOpen()) return
        nudge(wheelPixels(e) * 0.0027)        // ~370px of wheel per section
    }
    const onKey = (e: KeyboardEvent) => {
        if (overlayOpen() || (e.target as HTMLElement)?.closest?.('input, textarea')) return
        const now = Math.round(read())
        if (e.key === 'ArrowDown' || e.key === 'PageDown') write(now + 1)
        else if (e.key === 'ArrowUp' || e.key === 'PageUp') write(now - 1)
        else if (e.key === 'Home') write(0)
        else if (e.key === 'End') write(SECTIONS)
        else return
        e.preventDefault()
    }
    let touchY: number | null = null
    const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0].clientY }
    const onTouchMove = (e: TouchEvent) => {
        if (touchY === null || overlayOpen()) return
        const y = e.touches[0].clientY
        nudge((touchY - y) * 0.004)
        touchY = y
    }
    const onTouchEnd = () => { touchY = null }

    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    return () => {
        snapper.cancel()
        window.removeEventListener('wheel', onWheel)
        window.removeEventListener('keydown', onKey)
        window.removeEventListener('touchstart', onTouchStart)
        window.removeEventListener('touchmove', onTouchMove)
        window.removeEventListener('touchend', onTouchEnd)
    }
  }, [viewStage, scroll])

  const handleSection = useCallback((index: number) => {
    if (viewStage === 'decoded') setActiveDomain(DOMAINS[Math.min(Math.max(index, 0), DOMAINS.length - 1)].id)
  }, [viewStage])

  const jumpToDomain = useCallback((id: string) => {
    const index = DOMAINS.findIndex(d => d.id === id)
    if (index !== -1) scroll.target = index / (DOMAINS.length - 1)
  }, [scroll])

  const handleHoverDomain = useCallback((id: string | null) => {
    // Hover highlighting only makes sense while browsing the decoded helix;
    // during detail/cinematic activeDomain also gates+keys those views, so
    // stray hover events (incl. the null on pointer-out) must not rewrite it.
    if (viewStage === 'decoded' && id) setActiveDomain(id)
  }, [viewStage])

  const handleSelectDomain = useCallback((id: string) => {
    setActiveDomain(id)
    setViewStage('detail')
    jumpToDomain(id)
  }, [jumpToDomain])

  const startScan = () => {
    setViewStage('scanning')
    setScanLogs([])
    const logs = [
      "Loading portfolio…",
      "Skills — ready",
      "Experience — ready",
      "Projects — ready",
      "Education — ready",
      "Welcome"
    ]
    logs.forEach((log, i) => {
      setTimeout(() => {
        setScanLogs(prev => [...prev, log].slice(-4))
        if (i === logs.length - 1) setTimeout(() => {
          // Guarded: if the user already navigated past the scan (fast clicks
          // into detail or a dive), this stale timer must not yank them back.
          setViewStage(v => v === 'scanning' ? 'decoded' : v)
        }, 1200)
      }, i * 600)
    })
  }

  return (
    <div className="fixed inset-0 select-none bg-black text-white font-sans overflow-hidden">

      <CustomCursor />

      {/* ── UNIFIED 3D ENGINE ── */}
      <div className="absolute inset-0 z-0">
        <Canvas
          gl={{ antialias: false, alpha: false }}
          dpr={[1, 1.5]}
          frameloop={viewStage === 'cinematic' ? 'never' : 'always'}
        >
            <PerspectiveCamera makeDefault position={[0, 0, 40]} fov={35} />
            <ScrollDriver scroll={scroll} stage={viewStage} onSection={handleSection} onLit={setScrollLitDomain} />
            <CinematicCamera stage={viewStage} scroll={scroll} pointer={pointer} />
            <StudioEnvironment />
            
            <ambientLight intensity={0.4} />
            <pointLight position={[10, 10, 10]} intensity={3} color="#38bdf8" />
            <pointLight position={[-10, -10, -10]} intensity={2} color="#a855f7" />

            <Universe calm={viewStage !== 'hero'} onSelectDomain={(id) => {
                if (viewStage === 'hero') handleSelectDomain(id)
            }} />
            <DNAHelix
                isScanning={viewStage === 'scanning'}
                isDecoded={viewStage === 'decoded' || viewStage === 'detail'}
                activeDomainId={activeDomain}
                onHoverDomain={handleHoverDomain}
                onSelectDomain={handleSelectDomain}
                scroll={scroll}
                scrollLitDomain={scrollLitDomain}
            />

            <EffectComposer enableNormalPass={false}>
                <Bloom luminanceThreshold={1} mipmapBlur intensity={0.9} radius={0.3} />
                <Noise opacity={0.05} />
                <Vignette eskil={false} offset={0.1} darkness={1.1} />
            </EffectComposer>
        </Canvas>
      </div>

      {/* ── OVERLAY UI ── */}
      <div className="relative z-10 w-full h-full pointer-events-none flex flex-col items-center justify-center p-4 md:p-8">

        {/* RECRUITER HUD */}
        <nav className="fixed top-4 right-4 md:top-8 md:right-8 z-[100] flex gap-2 md:gap-4 pointer-events-auto">
            <Magnetic strength={0.35}>
                <button
                    onClick={() => setTerminal('ask')}
                    title="Ask a question about my work"
                    className="px-3 py-1.5 md:px-6 md:py-2 rounded-full border border-primary/30 bg-primary/10 text-primary backdrop-blur-xl text-[0.5rem] md:text-[0.6rem] font-black tracking-[0.2em] md:tracking-[0.3em] uppercase hover:bg-white hover:text-black hover:border-white transition-all flex items-center gap-2 md:gap-3"
                >
                    <Sparkles size={12} /> Ask
                </button>
            </Magnetic>
            {[
                { label: 'Resume', icon: Activity, href: 'Vishal_S_I_Resume.pdf', download: true },
                { label: 'GitHub', icon: Github, href: 'https://github.com/vishal171104' }
            ].map(link => (
                <Magnetic key={link.label} strength={0.35}>
                    <a href={link.href} target="_blank" rel="noopener noreferrer" {...(link.download ? { download: 'Vishal_S_I_Resume.pdf' } : {})} className="px-3 py-1.5 md:px-6 md:py-2 rounded-full border border-white/10 bg-black/40 backdrop-blur-xl text-[0.5rem] md:text-[0.6rem] font-black tracking-[0.2em] md:tracking-[0.3em] uppercase hover:bg-white hover:text-black transition-all flex items-center gap-2 md:gap-3">
                        <link.icon size={12} /> {link.label}
                    </a>
                </Magnetic>
            ))}
        </nav>

        {/* HERO HEADER */}
        <AnimatePresence>
            {viewStage === 'hero' && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, y: -50 }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className="flex flex-col items-center pointer-events-auto pt-20 md:pt-0 px-2"
                >
                    <div className="mb-4 md:mb-6 px-4 md:px-6 py-1.5 md:py-2 rounded-full border border-primary/20 bg-primary/5 backdrop-blur-md text-center flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                        <p className="text-[0.45rem] md:text-[0.6rem] font-black tracking-[0.3em] md:tracking-[0.4em] text-primary uppercase">
                            Open to SDE &amp; ML Engineer Roles
                        </p>
                    </div>
                    <TiltTitle pointer={pointer}>
                        <DecodeText text="VISHAL S I" />
                    </TiltTitle>
                    <p className="mt-4 md:mt-8 text-sm md:text-xl font-serif italic text-white/50 tracking-[0.2em] md:tracking-[0.3em] text-center">
                        Full-Stack Engineer · AI / ML
                    </p>

                    <Magnetic strength={0.22} className="mt-10 md:mt-20">
                        <button
                            onClick={startScan}
                            className="group relative py-4 px-10 md:py-6 md:px-20 rounded-full bg-primary/10 border border-primary/20 backdrop-blur-xl transition-all hover:bg-primary/20 hover:border-primary/40 active:scale-95 shadow-[0_0_50px_rgba(56,189,248,0.1)]"
                        >
                            <div className="absolute inset-0 rounded-full blur-2xl bg-primary/20 group-hover:bg-primary/40 transition-all" />
                            <span className="relative text-xs md:text-sm font-black tracking-[0.3em] md:tracking-[0.5em] text-primary transition-all group-hover:tracking-[0.6em] uppercase">
                                Explore My Work
                            </span>
                        </button>
                    </Magnetic>

                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 1.6 }}
                        className="mt-6 md:mt-10 flex items-center gap-2 text-white/30 select-none"
                    >
                        <motion.span
                            animate={{ y: [0, -4, 0] }}
                            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                            className="text-primary/60 text-xs"
                        >↑</motion.span>
                        <span className="text-[0.45rem] md:text-[0.55rem] font-black tracking-[0.3em] md:tracking-[0.4em] uppercase">Click the button to begin</span>
                    </motion.div>

                    <div className="mt-12 md:mt-24 flex gap-8 md:gap-12 pointer-events-auto">
                        <a href="https://github.com/vishal171104" target="_blank" rel="noopener noreferrer">
                            <Github size={20} className="text-white/20 hover:text-primary transition-colors cursor-pointer" />
                        </a>
                        <a href="https://linkedin.com/in/vishal-si" target="_blank" rel="noopener noreferrer">
                            <Linkedin size={20} className="text-white/20 hover:text-primary transition-colors cursor-pointer" />
                        </a>
                        <button
                            onClick={() => setTerminal('boot')}
                            title="Open terminal"
                            className="group relative"
                        >
                            <Terminal size={20} className="text-white/20 hover:text-[#38bdf8] transition-all group-hover:drop-shadow-[0_0_8px_#38bdf8] cursor-pointer" />
                            <span className="absolute -top-7 left-1/2 -translate-x-1/2 text-[0.45rem] font-black tracking-[0.3em] uppercase text-white/40 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                                Terminal
                            </span>
                        </button>
                        <a href="mailto:vishal171104@gmail.com">
                            <Mail size={20} className="text-white/20 hover:text-primary transition-colors cursor-pointer" />
                        </a>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>

        {/* SCANNING LOGS */}
        <AnimatePresence>
            {viewStage === 'scanning' && (
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="grid grid-cols-1 gap-4 w-[25vw]">
                        {scanLogs.map((log, i) => (
                            <motion.div 
                                key={log}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1 - (scanLogs.length - 1 - i) * 0.3, x: 0 }}
                                className="flex items-center gap-4 py-4 px-8 rounded-2xl bg-white/5 border-l-4 border-primary backdrop-blur-xl"
                            >
                                <Activity size={16} className="text-primary animate-pulse" />
                                <span className="text-[0.7rem] font-mono tracking-[0.2em] uppercase text-primary/80 leading-none">
                                    {log}
                                </span>
                            </motion.div>
                        ))}
                    </div>
                </div>
            )}
        </AnimatePresence>

        {/* DECODED STATE: FLOATING MODULES */}
        <AnimatePresence>


            {(viewStage === 'decoded' || viewStage === 'detail') && (() => {
                // Each side keeps exactly one card open: the active one if it lives
                // on that side, otherwise the one nearest to it. The other card
                // collapses to a one-line preview, so both always fit on screen
                // and neither side ever looks empty.
                const activeIdx = Math.max(0, DOMAINS.findIndex(d => d.id === activeDomain))
                const openLeft = DOMAINS[Math.min(activeIdx, 1)].id
                const openRight = DOMAINS[Math.max(activeIdx, 2)].id
                const column = (domains: typeof DOMAINS, openId: string) => (
                    <div className="flex flex-col gap-4 md:gap-5 w-full md:w-[min(24vw,380px)]">
                        {domains.map((domain) => (
                            <ModuleCard
                                key={domain.id}
                                domain={domain}
                                activeDomain={activeDomain}
                                expanded={domain.id === openId}
                                setViewStage={setViewStage}
                                setActiveDomain={setActiveDomain}
                            />
                        ))}
                    </div>
                )
                return (
                    <div className="absolute inset-0 flex flex-col md:flex-row items-stretch md:items-center justify-start md:justify-between px-4 pt-24 pb-36 md:px-[5vw] md:pt-24 md:pb-32 short:md:pt-20 short:md:pb-28 pointer-events-auto md:pointer-events-none gap-4 md:gap-0 overflow-y-auto md:overflow-visible">
                        {column(DOMAINS.slice(0, 2), openLeft)}
                        {column(DOMAINS.slice(2, 4), openRight)}
                    </div>
                )
            })()}
        </AnimatePresence>
      </div>

      {/* ── NAVIGATION HINT (shown briefly when sections first appear) ── */}
      <AnimatePresence>
        {viewStage === 'decoded' && showGuide && (
            <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                // Centred with flex, not -translate-x-1/2: framer's y animation
                // writes an inline transform that wiped the Tailwind translate,
                // pushing the pill off-centre (and off-screen on phones).
                className="fixed top-20 md:top-24 inset-x-0 flex justify-center z-[90] pointer-events-none px-4"
            >
                <div className="px-4 py-2 md:px-6 md:py-2.5 rounded-full border border-white/10 bg-black/70 backdrop-blur-xl flex items-center gap-2.5 shadow-xl">
                    <MousePointerClick size={13} className="text-primary shrink-0" />
                    <p className="text-[0.5rem] md:text-[0.62rem] font-bold tracking-[0.15em] md:tracking-[0.2em] uppercase text-white/70 whitespace-nowrap">
                        {isMobileHint
                            ? 'Tap a section to open it'
                            : 'Click a section to open it · scroll inside the 3D views to travel'}
                    </p>
                </div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* ── STATS HUD ── */}
      <AnimatePresence>
        {viewStage !== 'scanning' && (
            <motion.div
                initial={{ y: 150 }}
                animate={{ y: 0 }}
                className="fixed bottom-0 left-0 right-0 z-50 px-2 pt-2 md:px-8 md:pt-8 flex justify-center pointer-events-none"
            >
                <div className="w-full max-w-5xl px-3 py-3 md:px-16 md:py-5 rounded-t-2xl md:rounded-t-[3rem] bg-black/85 border-t border-x border-white/10 backdrop-blur-3xl flex items-center justify-between gap-2 pointer-events-auto shadow-[0_-12px_60px_rgba(0,0,0,0.6)] overflow-x-auto">
                    <div className="flex items-center gap-2 md:gap-8 pr-2 md:pr-16 border-r border-white/10 shrink-0">
                        <div className="p-2 md:p-4 rounded-full bg-primary/10 border border-primary/20">
                            <ShieldCheck size={16} className="text-primary md:hidden" />
                            <ShieldCheck size={24} className="text-primary hidden md:block" />
                        </div>
                        <div>
                            <p className="text-[0.45rem] md:text-[0.6rem] font-black tracking-widest text-primary uppercase mb-0.5 md:mb-1">Availability</p>
                            <p className="text-[0.6rem] md:text-lg font-mono text-white/90 whitespace-nowrap">OPEN TO WORK</p>
                        </div>
                    </div>

                    <div className="flex gap-3 md:gap-16 flex-1 justify-center shrink-0">
                        {[
                            { label: 'Built', value: '04', icon: Database },
                            { label: 'Roles', value: '05', icon: Cpu },
                            { label: 'CGPA', value: '7.57', icon: Activity },
                            { label: 'Coding', value: '4Y', icon: Terminal }
                        ].map((stat, i) => (
                            <div key={i} className="text-center group cursor-help">
                                <p className="text-[0.4rem] md:text-[0.5rem] font-black tracking-[0.15em] md:tracking-[0.3em] text-white/30 uppercase group-hover:text-white transition-colors mb-1 md:mb-2 whitespace-nowrap">{stat.label}</p>
                                <p className="text-sm md:text-2xl font-black font-serif italic transition-transform group-hover:scale-110 group-hover:text-primary">{stat.value}</p>
                            </div>
                        ))}
                    </div>

                    <div className="pl-2 md:pl-16 border-l border-white/10 shrink-0">
                         <button
                            onClick={() => { setViewStage('hero'); setActiveDomain(null); }}
                            className="p-2.5 md:p-5 rounded-full border border-white/10 hover:border-white/40 bg-white/5 transition-all text-white/30 hover:text-white"
                         >
                            <X size={16} className="md:hidden" />
                            <X size={20} className="hidden md:block" />
                         </button>
                    </div>
                </div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* DETAIL VIEW OVERLAY */}
      <AnimatePresence>
        {viewStage === 'detail' && activeDomain && (
            <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-8 md:px-16 md:py-12"
            >
                {(() => {
                    const domain = DOMAINS.find(d => d.id === activeDomain);
                    if (!domain) return null;
                    return (
                        <DetailPanel
                            domain={domain}
                            domains={DOMAINS}
                            layoutKey={`card-${panelOrigin.current ?? activeDomain}`}
                            onClose={() => setViewStage('decoded')}
                            onSwitch={(id) => { setActiveDomain(id); jumpToDomain(id) }}
                            onExplore={(chapter) => { setDiveStart(chapter); setViewStage('cinematic') }}
                        />
                    );
                })()}
            </motion.div>
        )}
      </AnimatePresence>

      {/*
        ── SCROLL-DRIVEN DEEP DIVE (one cinematic per domain) ──
        Deliberately NOT wrapped in AnimatePresence OR Suspense/lazy. Both were tried
        (on the previous ocean scene) and both break R3F scenes in production builds:
        - AnimatePresence left the resolved child stuck mid-exit (display:none).
        - React.lazy + Suspense deadlocked R3F's canvas init: the boundary mounts the
          subtree hidden, react-use-measure reports 0×0, the GL context is never
          created, and the scene stays permanently black (canvas stuck at 300×150).
        A static import simply works. DeepDive fades itself in via CSS.
      */}
      {viewStage === 'cinematic' && activeDomain && (
        <DeepDive
          key={activeDomain}
          domain={activeDomain}
          startChapter={diveStart}
          onBack={() => {
            setViewStage('detail');
          }}
          onNext={(nextId) => {
            // Chain into the next domain's dive — key remounts with fresh state
            setDiveStart(0);
            setActiveDomain(nextId);
            jumpToDomain(nextId);
          }}
        />
      )}

      {/* ── MUTATION LOG TERMINAL ── */}
      <AnimatePresence>
        {terminal && (
          <div data-overlay-open>
            <MutationLog mode={terminal} onClose={() => setTerminal(null)} />
          </div>
        )}
      </AnimatePresence>

    </div>
  )
}

const ModuleCard = ({ domain, activeDomain, expanded, setViewStage, setActiveDomain }: any) => {
    const index = DOMAINS.findIndex(d => d.id === domain.id)
    const isMobile = useIsMobile()

    const isLeft = index < 2
    const isActive = activeDomain === domain.id
    // Mobile shows every card fully open in a plain scrollable stack.
    const open = isMobile || expanded
    const teaser = domain.details[0]

    // Focus is shown with a lift and a glow, never by fading the other cards
    // out: every card stays readable at all times.
    const animate = isMobile
        ? { opacity: 1, x: 0, scale: 1 }
        : {
            opacity: isActive ? 1 : 0.72,
            x: isActive ? (isLeft ? 14 : -14) : 0,
            scale: isActive ? 1 : 0.98,
        }

    const ease = [0.22, 1, 0.36, 1] as const

    return (
        <motion.div
            layoutId={`card-${domain.id}`}
            initial={{ opacity: 0, x: isMobile ? 0 : (isLeft ? -100 : 100) }}
            animate={animate}
            whileHover={isMobile ? undefined : { opacity: 1 }}
            transition={{ type: "spring", stiffness: 80, damping: 20 }}
            className={cn(
                "relative pointer-events-auto p-5 md:p-6 rounded-[1.5rem] md:rounded-[2rem] bg-black/55 border border-white/10 backdrop-blur-3xl transition-colors duration-500 overflow-hidden group cursor-pointer",
                isActive && "border-white/25 bg-black/70"
            )}
            style={{
                boxShadow: isActive ? `0 0 50px ${domain.color}26, inset 0 0 0 1px ${domain.color}30` : "",
                zIndex: isActive ? 100 : 10
            }}
            onClick={() => {
                setActiveDomain(domain.id)
                // A second click on the focused card opens its detail view
                if (isActive) {
                    setViewStage('detail')
                }
            }}
            onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
                e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
            }}
        >
            {/* Cursor spotlight: a soft pool of the domain's colour that follows the pointer */}
            <div
                className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-[inherit]"
                style={{ background: `radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), ${domain.color}18, transparent 65%)` }}
            />
            {/* Corner sheen — kept outside the float wrapper: that wrapper's CSS
                transform makes it the positioning box, which pinned this
                gradient inside the padding as a visible dark square. */}
            <div className="absolute top-0 right-0 w-40 h-40 pointer-events-none rounded-tr-[inherit]" style={{ background: 'radial-gradient(circle at top right, rgba(255,255,255,0.06), transparent 70%)' }} />
            {/* Idle float wrapper */}
            <div style={{ animation: isMobile ? undefined : `cardFloat ${3.5 + index * 0.6}s ease-in-out infinite` }}>
            <div className="flex items-center gap-4">
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 shadow-xl" style={{ color: domain.color }}>
                    <domain.icon size={20} />
                </div>
                <div className="min-w-0">
                    <h3 className="text-lg md:text-xl font-black tracking-widest uppercase mb-1 leading-none">{domain.label}</h3>
                    <p className="text-[0.5rem] md:text-[0.55rem] tracking-[0.3em] md:tracking-[0.35em] uppercase text-white/40 font-bold">{domain.subtitle}</p>
                </div>
            </div>

            {/* Collapsed: one-line preview of the headline entry */}
            <motion.div
                initial={false}
                animate={{ height: open ? 0 : 'auto', opacity: open ? 0 : 1 }}
                transition={{ duration: 0.45, ease }}
                className="overflow-hidden"
                aria-hidden={open}
            >
                <p className="pt-3 text-[0.8rem] text-white/70 font-serif italic leading-snug truncate">
                    <span className="not-italic font-sans font-black text-[0.55rem] tracking-[0.3em] uppercase mr-2" style={{ color: domain.color }}>{teaser.label}</span>
                    {teaser.value}
                </p>
            </motion.div>

            {/* Open: every entry plus the detail-view button */}
            <motion.div
                initial={false}
                animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }}
                transition={{ duration: 0.45, ease }}
                className="overflow-hidden"
                aria-hidden={!open}
            >
                <div className="pt-5 space-y-3">
                    {domain.details.map((detail: any, j: number) => (
                        <div key={j} className="group/item">
                            <p className="text-[0.55rem] font-black text-white/35 uppercase tracking-[0.3em] mb-1 group-hover/item:text-white/55 transition-colors">{detail.label}</p>
                            <p className="text-[0.8rem] md:text-[0.85rem] text-white/75 font-serif italic leading-snug group-hover/item:text-white transition-colors">{detail.value}</p>
                        </div>
                    ))}
                </div>

                <motion.button
                    layoutId={`btn-${domain.id}`}
                    tabIndex={open ? 0 : -1}
                    onClick={(e) => {
                        e.stopPropagation();
                        setActiveDomain(domain.id);
                        setViewStage('detail');
                    }}
                    className="mt-5 w-full py-3 rounded-2xl border border-white/10 bg-white/5 text-[0.55rem] md:text-[0.6rem] font-black tracking-[0.3em] md:tracking-[0.5em] uppercase hover:bg-white hover:text-black transition-all"
                >
                    View Details
                </motion.button>
            </motion.div>
            </div>{/* end float wrapper */}
        </motion.div>
    )
}

export default App
