import React, { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ChevronLeft, ChevronRight, Box } from 'lucide-react'
import { PROJECTS, EXPERIENCE_TIMELINE, SKILLS_TECH, EDUCATION, GENES, GENE_COLORS, genesForSkill } from '@/data/profile'
import { DEEP_DIVES } from '@/data/deep_dives'
import SketchPad from './SketchPad'

// The panel that opens from a section card. Every title in it is clickable:
// a role, project or qualification opens its full details (beside the list
// on desktop, right under it on a phone), and a skill shows where it was
// used. "Explore in 3D" starts the tour at whatever is selected.

export interface PanelDomain {
  id: string
  label: string
  subtitle: string
  color: string
  icon: React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>
}

interface Item {
  id: string
  title: string
  subtitle: string
  meta?: string
  chapter: number
  body: React.ReactNode
}

const Chips = ({ items, color }: { items: string[]; color: string }) => (
  <div className="flex flex-wrap gap-1.5">
    {items.map((t) => (
      <span key={t} className="text-[11px] font-semibold px-2.5 py-1 rounded-full border" style={{ color, borderColor: color + '40', background: color + '12' }}>
        {t}
      </span>
    ))}
  </div>
)

function itemsFor(domainId: string, color: string): Item[] {
  if (domainId === 'experience') {
    return EXPERIENCE_TIMELINE.map((r, i) => ({
      id: r.id, title: r.role, subtitle: r.company, meta: r.dates ?? r.period, chapter: i,
      body: (
        <>
          <p className="text-[13px] text-white/50 mb-4">{r.fullName}{r.dates ? ` · ${r.dates}` : ` · ${r.period}`}</p>
          <p className="text-[15px] leading-relaxed text-white/80 mb-5">{r.desc}</p>
          <Chips items={r.tech} color={color} />
          {r.id === 'alined' && (
            <div className="mt-6">
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-white/50 mb-2.5">Try the pen</p>
              <SketchPad accent={color} />
            </div>
          )}
        </>
      ),
    }))
  }
  if (domainId === 'projects') {
    return PROJECTS.map((p, i) => ({
      id: p.id, title: p.name, subtitle: p.type, meta: p.metric, chapter: i,
      body: (
        <>
          <p className="text-[13px] text-white/50 mb-4">{p.type} · {p.metric}</p>
          <p className="text-[15px] leading-relaxed text-white/80 mb-5">{p.desc}</p>
          <Chips items={p.stack} color={color} />
        </>
      ),
    }))
  }
  if (domainId === 'education') {
    return EDUCATION.map((e, i) => ({
      id: `edu-${i}`, title: e.title, subtitle: e.place, meta: e.when || e.note, chapter: e.chapter,
      body: (
        <>
          <p className="text-[13px] text-white/50 mb-4">{[e.place, e.when, e.note].filter(Boolean).join(' · ')}</p>
          <p className="text-[15px] leading-relaxed text-white/80">{e.body}</p>
        </>
      ),
    }))
  }
  return []
}

// ── Skills: a small strand of "genes" (every role, project and credential);
// the ones that used the selected skill light up in their section's colour.
const GeneStrand = ({ lit }: { lit: Set<string> }) => {
  const W = 440, H = 72, n = GENES.length
  const x = (i: number) => 20 + (i * (W - 40)) / (n - 1)
  const y = (i: number, s: 1 | -1) => H / 2 + s * Math.sin(i * 0.85) * 18
  const strand = (s: 1 | -1) => {
    let d = ''
    for (let k = 0; k <= 120; k++) {
      const i = (k / 120) * (n - 1)
      d += `${k ? 'L' : 'M'}${x(i).toFixed(1)},${y(i, s).toFixed(1)}`
    }
    return d
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" aria-hidden>
      <path d={strand(1)} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={2} />
      <path d={strand(-1)} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={2} />
      {GENES.map((g, i) => {
        const on = lit.has(g.id)
        const c = on ? GENE_COLORS[g.kind] : 'rgba(255,255,255,0.18)'
        return (
          <g key={g.id} style={{ transition: 'opacity .25s' }} opacity={on ? 1 : 0.7}>
            <line x1={x(i)} y1={y(i, 1)} x2={x(i)} y2={y(i, -1)} stroke={c} strokeWidth={on ? 3 : 1.5} strokeLinecap="round" />
            <circle cx={x(i)} cy={y(i, 1)} r={on ? 5.5 : 3.5} fill={c} style={on ? { filter: `drop-shadow(0 0 6px ${c})` } : undefined} />
            <circle cx={x(i)} cy={y(i, -1)} r={on ? 5.5 : 3.5} fill={c} style={on ? { filter: `drop-shadow(0 0 6px ${c})` } : undefined} />
          </g>
        )
      })}
    </svg>
  )
}

const KIND_LABEL = { role: 'Work', project: 'Project', credential: 'Certification' } as const

const SkillDetail = ({ skill }: { skill: string | null }) => {
  const genes = skill ? genesForSkill(skill) : []
  const lit = new Set(genes.map(g => g.id))
  return (
    <div>
      <GeneStrand lit={lit} />
      <div className="flex gap-4 mt-2 mb-5 text-[11px] text-white/45">
        {(['role', 'project', 'credential'] as const).map(k => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: GENE_COLORS[k] }} />{KIND_LABEL[k]}
          </span>
        ))}
      </div>
      {!skill ? (
        <p className="text-[15px] text-white/60 leading-relaxed">Pick a skill to see where I've used it.</p>
      ) : genes.length ? (
        <>
          <p className="text-[13px] text-white/50 mb-3">Where I've used {skill}</p>
          <ul className="space-y-2.5">
            {genes.map(g => (
              <li key={g.id} className="flex items-start gap-3">
                <span className="mt-1.5 w-2 h-2 rounded-full shrink-0" style={{ background: GENE_COLORS[g.kind] }} />
                <span className="text-[15px] leading-snug text-white/85">
                  <span className="font-semibold text-white">{g.name}</span>
                  <span className="text-white/55"> — {g.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-[15px] text-white/60 leading-relaxed">{skill} is part of my toolkit but isn't tied to a specific role or project on this site.</p>
      )}
    </div>
  )
}

interface Props {
  domain: PanelDomain
  domains: PanelDomain[]
  layoutKey: string
  onClose: () => void
  onSwitch: (id: string) => void
  onExplore: (chapter: number) => void
}

const DetailPanel: React.FC<Props> = ({ domain, domains, layoutKey, onClose, onSwitch, onExplore }) => {
  const idx = domains.findIndex(d => d.id === domain.id)
  const prev = domains[(idx - 1 + domains.length) % domains.length]
  const next = domains[(idx + 1) % domains.length]
  const items = useMemo(() => itemsFor(domain.id, domain.color), [domain.id, domain.color])
  const isSkills = domain.id === 'skills'

  // Selection resets to the first entry whenever the section changes
  const [selected, setSelected] = useState<string | null>(null)
  const [skill, setSkill] = useState<string | null>(null)       // pinned by click/tap
  const [hoverSkill, setHoverSkill] = useState<string | null>(null) // preview on hover
  useEffect(() => { setSelected(items[0]?.id ?? null); setSkill(null); setHoverSkill(null) }, [domain.id, items])

  const current = items.find(i => i.id === selected) ?? items[0]
  const shownSkill = hoverSkill ?? skill
  const skillChapter = shownSkill ? SKILLS_TECH.find(g => g.skills.includes(shownSkill))?.chapter ?? 0 : 0
  const chapter = isSkills ? skillChapter : current?.chapter ?? 0
  // Name the tour stop the button lands on
  const startsAt = isSkills ? (shownSkill ? DEEP_DIVES.skills.chapters[chapter]?.title : null) : current?.title

  // Esc closes; ← / → move between sections
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea')) return
      if (document.querySelector('[data-overlay-open]')) return // the terminal is on top
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') onSwitch(prev.id)
      else if (e.key === 'ArrowRight') onSwitch(next.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onSwitch, prev.id, next.id])

  const cta = (
    <div>
      <button
        onClick={() => onExplore(chapter)}
        className="w-full py-4 px-5 rounded-2xl text-black font-black uppercase tracking-[0.25em] text-[0.7rem] md:text-[0.8rem] flex items-center justify-center gap-3 transition-[filter,transform] hover:brightness-110 active:scale-[0.99]"
        style={{ background: domain.color }}
      >
        <Box size={16} /> Explore in 3D
      </button>
      <p className="text-center text-[12px] text-white/40 mt-2 h-4 truncate">
        {startsAt ? <>Starts at <span className="text-white/65">{startsAt}</span></> : 'Starts at the beginning'}
      </p>
    </div>
  )

  const detailFor = (item: Item) => (
    <motion.div
      key={item.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <h3 className="text-xl md:text-2xl font-black leading-tight mb-1 text-white">{item.title}</h3>
      <p className="text-[13px] font-bold uppercase tracking-[0.18em] mb-3" style={{ color: domain.color }}>{item.subtitle}</p>
      {item.body}
    </motion.div>
  )

  return (
    <motion.div
      layoutId={layoutKey}
      className="relative w-full max-w-6xl max-h-[92vh] md:h-[80vh] rounded-[1.5rem] md:rounded-[2.5rem] bg-[#0b0b10]/90 border border-white/15 shadow-2xl backdrop-blur-3xl flex flex-col overflow-hidden"
    >
      {/* ── Header: section, quick switch to the neighbours, back ── */}
      <div className="flex items-center gap-3 md:gap-5 px-5 py-4 md:px-10 md:py-7 border-b border-white/10 shrink-0">
        {/* Icon hidden on narrow phones so the section name never truncates */}
        <div className="hidden sm:block p-3 md:p-4 rounded-2xl bg-white/5 border border-white/10 shrink-0">
          <domain.icon size={22} style={{ color: domain.color }} />
        </div>
        <div className="min-w-0 flex-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={domain.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              <h2 className="text-xl sm:text-2xl md:text-4xl font-black uppercase tracking-tight leading-none truncate">{domain.label}</h2>
              <p className="text-[10px] sm:text-[11px] md:text-xs text-white/45 uppercase tracking-[0.2em] md:tracking-[0.25em] mt-1.5 truncate">{domain.subtitle}</p>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          <button onClick={() => onSwitch(prev.id)} title={`Previous: ${prev.label} (←)`}
            className="flex items-center gap-1 px-2.5 md:px-3.5 py-2 rounded-full border border-white/10 text-white/60 hover:text-white hover:border-white/30 transition-colors text-[11px] uppercase tracking-[0.15em]">
            <ChevronLeft size={16} /><span className="hidden lg:inline">{prev.label}</span>
          </button>
          <button onClick={() => onSwitch(next.id)} title={`Next: ${next.label} (→)`}
            className="flex items-center gap-1 px-2.5 md:px-3.5 py-2 rounded-full border border-white/10 text-white/60 hover:text-white hover:border-white/30 transition-colors text-[11px] uppercase tracking-[0.15em]">
            <span className="hidden lg:inline">{next.label}</span><ChevronRight size={16} />
          </button>
          <button onClick={onClose} title="Back (Esc)"
            className="ml-1 md:ml-2 p-2.5 md:p-3 rounded-full border border-white/10 hover:bg-white hover:text-black transition-colors">
            <ArrowLeft size={18} />
          </button>
        </div>
      </div>

      {/* ── Body: clickable list | details of the selected entry ── */}
      <div className="flex-1 min-h-0 grid md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 md:px-8 md:py-6 thin-scroll">
          {isSkills ? (
            <div className="space-y-5">
              {SKILLS_TECH.map((group) => (
                <div key={group.category}>
                  <p className="text-[11px] font-bold uppercase tracking-[0.25em] mb-2.5" style={{ color: group.color }}>{group.category}</p>
                  <div className="flex flex-wrap gap-2">
                    {group.skills.map((sk) => {
                      const on = shownSkill === sk
                      return (
                        <button
                          key={sk}
                          onClick={() => setSkill(skill === sk ? null : sk)}
                          // Preview on mouse hover only: a tap on a phone also
                          // fires mouse-enter but never the matching leave.
                          onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHoverSkill(sk) }}
                          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHoverSkill(null) }}
                          aria-pressed={skill === sk}
                          className="px-3.5 py-2 rounded-full text-[13px] font-semibold border transition-[background,box-shadow,transform] duration-150 hover:-translate-y-0.5"
                          style={{
                            borderColor: group.color + (on ? 'aa' : '40'),
                            color: on ? '#fff' : group.color,
                            background: group.color + (on ? '40' : '12'),
                            boxShadow: on ? `0 0 18px ${group.color}55` : 'none',
                          }}
                        >
                          {sk}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
              {/* Phones: the "where used" card sits under the chips */}
              <div className="md:hidden pt-2"><SkillDetail skill={shownSkill} /></div>
            </div>
          ) : (
            <ul className="space-y-2">
              {items.map((item) => {
                const on = item.id === current?.id
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => setSelected(item.id)}
                      aria-expanded={on}
                      className="w-full text-left px-4 py-3.5 md:px-5 md:py-4 rounded-2xl border transition-colors duration-150 group"
                      style={{
                        borderColor: on ? domain.color + '80' : 'rgba(255,255,255,0.08)',
                        background: on ? domain.color + '14' : 'rgba(255,255,255,0.02)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className={`text-[15px] md:text-base font-bold leading-snug ${on ? 'text-white' : 'text-white/80 group-hover:text-white'}`}>{item.title}</p>
                          <p className="text-[13px] mt-0.5" style={{ color: on ? domain.color : 'rgba(255,255,255,0.45)' }}>{item.subtitle}</p>
                        </div>
                        {item.meta && <span className="text-[12px] text-white/45 shrink-0 mt-0.5 text-right">{item.meta}</span>}
                      </div>
                    </button>
                    {/* Phones: details open right under the tapped title */}
                    <AnimatePresence initial={false}>
                      {on && (
                        <motion.div
                          className="md:hidden overflow-hidden"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <div className="px-4 pt-3 pb-2">{item.body}</div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Desktop: details of the selected entry beside the list */}
        <div className="hidden md:flex min-h-0 flex-col border-l border-white/10 px-8 py-6 lg:px-10">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain thin-scroll pr-1">
            <AnimatePresence mode="wait" initial={false}>
              {isSkills ? (
                <motion.div key="skills" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  <SkillDetail skill={shownSkill} />
                </motion.div>
              ) : current ? detailFor(current) : null}
            </AnimatePresence>
          </div>
          <div className="pt-5 shrink-0">{cta}</div>
        </div>
      </div>

      {/* Phones: the 3D button stays reachable at the bottom */}
      <div className="md:hidden px-4 pb-4 pt-2 border-t border-white/10 shrink-0">{cta}</div>
    </motion.div>
  )
}

export default DetailPanel
