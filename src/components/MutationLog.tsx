import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { PROJECTS, EXPERIENCE_TIMELINE, SKILLS_TECH, EDUCATION, CONTACT } from '@/data/profile'
import { askGenome, MAX_QUESTION_CHARS } from '@/lib/ask'

// The terminal behind the landing page's >_ icon. It plays a short boot log
// (any key skips it), then becomes a real prompt: `help` lists what it can do.

interface LogLine {
  text: string
  color: string
  href?: string      // renders the line as a link
  wrap?: boolean     // prose answers wrap; tabular output keeps its spacing
  prompt?: boolean   // an echoed command
}

const C = {
  cyan: '#38bdf8', white: '#ffffff', dim: 'rgba(255,255,255,0.55)', green: '#22c55e',
  gold: '#fbbf24', purple: '#a855f7', red: '#f87171',
}

const BOOT_SEQUENCE: Array<{ delay: number; text: string; color: string }> = [
  { delay: 0,    text: '> INITIALIZING GENOME_OS v4.2...',                        color: C.cyan },
  { delay: 500,  text: '> LOADING ENTITY: Vishal_S_I...',                         color: C.cyan },
  { delay: 1000, text: '  >> Location:    VIT Vellore, India',                    color: C.white },
  { delay: 1300, text: '  >> Role:        CS + AI/ML Engineer',                   color: C.white },
  { delay: 1700, text: '> TRAIT_SCAN: running...',                                color: C.cyan },
  { delay: 2100, text: '  >> problem_solver .................. [ACTIVE]',          color: C.green },
  { delay: 2400, text: '  >> systems_architect ............... [ACTIVE]',          color: C.green },
  { delay: 2700, text: '  >> ml_researcher ................... [ACTIVE]',          color: C.green },
  { delay: 3000, text: '  >> fullstack_builder ............... [ACTIVE]',          color: C.green },
  { delay: 3500, text: '> ACADEMIC_CORE:',                                         color: C.cyan },
  { delay: 3800, text: '  >> B.Tech CSE — VIT Vellore (2022–2026)',                color: C.white },
  { delay: 4100, text: '  >> IELTS: 7.0 (C1)',                                     color: C.white },
  { delay: 4400, text: '  >> CGPA: 7.57 ...................... [STABLE]',           color: C.gold },
  { delay: 4900, text: '> EXPERIENCE_NODES: [5 roles detected]',                  color: C.cyan },
  { delay: 5200, text: '  >> [Alined]      AI + Full-Stack Dev — 3D sketch engine', color: C.purple },
  { delay: 5500, text: '  >> [Digit7]      AI/ML Intern        — CV evaluation',  color: C.purple },
  { delay: 5800, text: '  >> [SST · NRL]   Full-Stack Intern   — Node.js APIs',   color: C.purple },
  { delay: 6100, text: '  >> [NUS]         ML Academic Intern  — regression',     color: C.purple },
  { delay: 6400, text: '  >> [GreenOrange] Frontend Intern     — 87% accuracy',   color: C.purple },
  { delay: 6800, text: '> PROJECT_BLUEPRINTS: compiling...',                      color: C.cyan },
  { delay: 7100, text: '  >> TicketAI      — 96.5% acc, F1 0.96   [VERIFIED]',    color: C.gold },
  { delay: 7400, text: '  >> RankGym       — Gamified iOS Fitness [VERIFIED]',    color: C.gold },
  { delay: 7700, text: '  >> MaligaiKadai  — Retail Management    [VERIFIED]',    color: C.gold },
  { delay: 8200, text: '> GENOME_STABLE — READY ✓',                               color: C.cyan },
]

const HELP: Array<[string, string]> = [
  ['whoami', 'who I am, in one line'],
  ['experience', 'roles and internships'],
  ['projects', 'things I have built'],
  ['skills', 'languages and tools'],
  ['education', 'degree and certifications'],
  ['ask <question>', 'ask anything about my work'],
  ['resume', 'download my résumé'],
  ['contact', 'email, LinkedIn, GitHub'],
  ['open <github|linkedin|resume>', 'open a link'],
  ['clear', 'clear the screen'],
  ['exit', 'close the terminal'],
]
const COMMANDS = ['help', 'whoami', 'experience', 'projects', 'skills', 'education', 'ask', 'resume', 'contact', 'open', 'clear', 'exit', 'ls', 'history', 'sudo']
const PROMPT = 'visitor@vishal:~$'

const pad = (s: string, n: number) => (s.length >= n ? s + ' ' : s + ' '.repeat(n - s.length))

function downloadResume() {
  const a = document.createElement('a')
  a.href = CONTACT.resume
  a.download = CONTACT.resume
  document.body.appendChild(a)
  a.click()
  a.remove()
}

// Animated "…" while an answer is on its way
const Thinking = () => {
  const [n, setN] = useState(1)
  useEffect(() => {
    const id = setInterval(() => setN(v => (v % 3) + 1), 350)
    return () => clearInterval(id)
  }, [])
  return <p className="text-[0.72rem]" style={{ color: C.cyan }}>reading genome{'.'.repeat(n)}</p>
}

interface MutationLogProps {
  onClose: () => void
  // 'ask' skips the boot log and starts with `ask ` typed in
  mode?: 'boot' | 'ask'
}

const MutationLog: React.FC<MutationLogProps> = ({ onClose, mode = 'boot' }) => {
  const [lines, setLines] = useState<LogLine[]>([])
  const [booted, setBooted] = useState(mode === 'ask')
  const [input, setInput] = useState(mode === 'ask' ? 'ask ' : '')
  const [busy, setBusy] = useState(false)
  const [cursorVisible, setCursorVisible] = useState(true)
  const history = useRef<string[]>([])
  const historyIndex = useRef<number | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])

  const print = useCallback((...add: LogLine[]) => setLines(prev => [...prev, ...add]), [])
  const intro = useCallback((): LogLine[] => [
    { text: ' ', color: C.dim },
    { text: 'Type `help` to see what you can do here, or `ask` a question.', color: C.dim, wrap: true },
  ], [])

  // ── Boot log (skippable) ──
  useEffect(() => {
    if (mode === 'ask') {
      setLines([
        { text: 'Ask anything about my work. Answers come only from my résumé and this site.', color: C.cyan, wrap: true },
        { text: 'For example: ask has he shipped FastAPI to production?', color: C.dim, wrap: true },
      ])
      return
    }
    BOOT_SEQUENCE.forEach((entry, i) => {
      timersRef.current.push(setTimeout(() => {
        setLines(prev => [...prev, { text: entry.text, color: entry.color }])
        if (i === BOOT_SEQUENCE.length - 1) {
          setLines(prev => [...prev, ...intro()])
          setBooted(true)
        }
      }, entry.delay))
    })
    return () => timersRef.current.forEach(clearTimeout)
  }, [mode, intro])

  const skipBoot = useCallback(() => {
    if (booted) return
    timersRef.current.forEach(clearTimeout)
    setLines([...BOOT_SEQUENCE.map(e => ({ text: e.text, color: e.color })), ...intro()])
    setBooted(true)
  }, [booted, intro])

  useEffect(() => {
    const id = setInterval(() => setCursorVisible(v => !v), 530)
    return () => clearInterval(id)
  }, [])

  useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }) }, [lines, busy])
  useEffect(() => { if (booted && !busy) inputRef.current?.focus() }, [booted, busy])

  // ── Commands ──
  const run = useCallback(async (raw: string) => {
    const cmdline = raw.trim()
    print({ text: `${PROMPT} ${cmdline}`, color: C.white, prompt: true })
    if (!cmdline) return
    history.current.push(cmdline)
    historyIndex.current = null
    const [cmd, ...rest] = cmdline.split(/\s+/)
    const arg = rest.join(' ')

    switch (cmd.toLowerCase()) {
      case 'help':
        print(...HELP.map(([c, d]) => ({ text: `  ${pad(c, 32)}${d}`, color: c.startsWith('ask') ? C.cyan : C.white })))
        break
      case 'whoami':
        print({ text: 'Vishal S I. Full-stack engineer working across AI/ML and the web. B.Tech CSE, VIT Vellore (2022–2026). Open to SDE and ML engineer roles.', color: C.white, wrap: true })
        break
      case 'experience':
        print(...EXPERIENCE_TIMELINE.map(r => ({ text: `  ${pad(r.dates ?? r.period, 16)}${r.role} — ${r.company}`, color: C.purple })))
        print({ text: '  Tip: ask what did he build at Alined?', color: C.dim })
        break
      case 'projects':
        print(...PROJECTS.map(p => ({ text: `  ${pad(p.name, 22)}${p.type} · ${p.metric}`, color: C.gold })))
        break
      case 'skills':
        print(...SKILLS_TECH.map(g => ({ text: `  ${pad(g.category, 20)}${g.skills.join(', ')}`, color: g.color, wrap: true })))
        break
      case 'education':
        print(...EDUCATION.map(e => ({ text: `  ${e.title} — ${e.place}${e.when ? ` (${e.when})` : ''}${e.note ? ` · ${e.note}` : ''}`, color: C.green, wrap: true })))
        break
      case 'ls':
        print({ text: '  skills/   experience/   projects/   education/   resume.pdf', color: C.cyan })
        break
      case 'cat':
      case 'resume':
        if (cmd.toLowerCase() === 'cat' && !/resume/i.test(arg)) { print({ text: `cat: ${arg || '(nothing)'}: try \`cat resume.pdf\``, color: C.red }); break }
        downloadResume()
        print({ text: 'Downloading résumé…', color: C.green }, { text: `  ${CONTACT.resume}`, color: C.cyan, href: CONTACT.resume })
        break
      case 'contact':
        print(
          { text: `  email     ${CONTACT.email}`, color: C.white, href: `mailto:${CONTACT.email}` },
          { text: `  linkedin  ${CONTACT.linkedin.replace('https://', '')}`, color: C.white, href: CONTACT.linkedin },
          { text: `  github    ${CONTACT.github.replace('https://', '')}`, color: C.white, href: CONTACT.github },
        )
        break
      case 'open': {
        const target = arg.toLowerCase()
        const url = target === 'github' ? CONTACT.github : target === 'linkedin' ? CONTACT.linkedin : target === 'resume' ? CONTACT.resume : null
        if (!url) { print({ text: 'usage: open github | linkedin | resume', color: C.red }); break }
        window.open(url, '_blank', 'noopener,noreferrer')
        print({ text: `Opening ${target}…`, color: C.green }, { text: `  ${url}`, color: C.cyan, href: url })
        break
      }
      case 'ask': {
        if (!arg) { print({ text: 'usage: ask <question>   e.g. ask where has he used React?', color: C.red }); break }
        setBusy(true)
        const res = await askGenome(arg.slice(0, MAX_QUESTION_CHARS))
        setBusy(false)
        if (res.note) print({ text: res.note, color: C.dim, wrap: true })
        print(...res.answer.split('\n').map(t => ({ text: t || ' ', color: C.white, wrap: true })))
        break
      }
      case 'history':
        print(...history.current.slice(0, -1).map((h, i) => ({ text: `  ${String(i + 1).padStart(3)}  ${h}`, color: C.dim })))
        break
      case 'sudo':
        if (/^hire\s+vishal$/i.test(arg)) {
          print(
            { text: '[sudo] password for recruiter: ********', color: C.dim },
            { text: '✓ Permission granted. Opening an email to Vishal…', color: C.green },
            { text: `  ${CONTACT.email}`, color: C.cyan, href: `mailto:${CONTACT.email}` },
          )
          window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent("Let's talk about a role")}`
        } else {
          print({ text: 'Nice try. The only sudo command allowed here is `sudo hire vishal`.', color: C.gold, wrap: true })
        }
        break
      case 'clear':
        setLines([])
        break
      case 'exit':
      case 'quit':
        onClose()
        break
      default:
        print({ text: `command not found: ${cmd}. Type \`help\`.`, color: C.red })
    }
  }, [onClose, print])

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (busy) return
      const value = input
      setInput('')
      void run(value)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const h = history.current
      if (!h.length) return
      e.preventDefault()
      let i = historyIndex.current ?? h.length
      i = e.key === 'ArrowUp' ? Math.max(0, i - 1) : Math.min(h.length, i + 1)
      historyIndex.current = i
      setInput(h[i] ?? '')
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const word = input.trimStart()
      if (!word || word.includes(' ')) return
      const matches = COMMANDS.filter(c => c.startsWith(word.toLowerCase()))
      if (matches.length === 1) setInput(matches[0] + ' ')
      else if (matches.length > 1) print({ text: `${PROMPT} ${word}`, color: C.white, prompt: true }, { text: '  ' + matches.join('   '), color: C.dim })
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault()
      setLines([])
    }
  }

  // Esc closes; any key during the boot log skips to the prompt
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (!booted) skipBoot()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [booted, onClose, skipBoot])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6 md:p-16"
      style={{ backdropFilter: 'blur(24px)', background: 'rgba(0,2,8,0.92)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, y: 24 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.92, y: 24 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-3xl rounded-3xl overflow-hidden border border-white/10 flex flex-col"
        style={{
          background: 'rgba(1, 3, 10, 0.99)',
          boxShadow: '0 0 0 1px rgba(56,189,248,0.08), 0 0 80px rgba(56,189,248,0.12), 0 0 200px rgba(56,189,248,0.06)',
          height: 'min(80vh, 640px)',
        }}
        onClick={e => { e.stopPropagation(); if (!booted) skipBoot(); inputRef.current?.focus() }}
      >
        {/* CRT scanlines */}
        <div className="absolute inset-0 pointer-events-none z-20 opacity-30"
          style={{ background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)' }} />
        <div className="absolute top-0 left-0 right-0 h-[1px] pointer-events-none z-20"
          style={{ background: 'linear-gradient(90deg, transparent, #38bdf8, transparent)' }} />

        {/* Title bar */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-white/8 shrink-0">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-[#ff5f57] shadow-[0_0_6px_#ff5f57]" />
            <div className="w-3 h-3 rounded-full bg-[#fbbf24] shadow-[0_0_6px_#fbbf24]" />
            <div className="w-3 h-3 rounded-full bg-[#22c55e] shadow-[0_0_6px_#22c55e]" />
          </div>
          <span className="flex-1 text-center text-[0.55rem] font-black tracking-[0.5em] uppercase text-white/25">
            GENOME_OS — TERMINAL
          </span>
          <button onClick={onClose} title="Close (Esc)"
            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors text-white/30 hover:text-white">
            <X size={13} />
          </button>
        </div>

        {/* Output + prompt */}
        <div
          className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-6 space-y-[5px] relative z-10 thin-scroll"
          style={{ fontFamily: "'JetBrains Mono', 'Fira Mono', monospace" }}
        >
          {lines.map((line, i) => {
            const cls = `text-[0.72rem] leading-relaxed select-text ${line.wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre overflow-x-auto'}`
            const style = { color: line.color, textShadow: line.prompt ? 'none' : `0 0 8px ${line.color}40` }
            return line.href ? (
              <a key={i} href={line.href} target={line.href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer"
                className={`${cls} block underline decoration-white/20 underline-offset-4 hover:decoration-current`} style={style}>
                {line.text}
              </a>
            ) : (
              <p key={i} className={cls} style={style}>{line.text}</p>
            )
          })}

          {busy && <Thinking />}

          {booted ? (
            <label className="flex items-center gap-2 text-[0.72rem] pt-1">
              <span className="shrink-0" style={{ color: C.green }}>{PROMPT}</span>
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                disabled={busy}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                aria-label="Terminal command"
                maxLength={MAX_QUESTION_CHARS + 10}
                // 16px on phones stops iOS from zooming into the field
                className="flex-1 min-w-0 bg-transparent outline-none border-none text-white caret-[#38bdf8] text-[16px] sm:text-[0.72rem]"
                style={{ fontFamily: 'inherit' }}
              />
            </label>
          ) : (
            <p className="text-[0.72rem] h-4" style={{ color: C.cyan, textShadow: '0 0 8px #38bdf8' }}>
              {cursorVisible ? '█' : ' '} <span className="text-white/30">press any key to skip</span>
            </p>
          )}

          <div ref={bottomRef} />
        </div>
      </motion.div>
    </motion.div>
  )
}

export default MutationLog
