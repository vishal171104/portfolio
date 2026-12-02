// "Ask my genome" — answers questions about Vishal's work.
//
// With VITE_GENOME_CHAT_URL set at build time (see chat-worker/README.md), the
// question goes to a small Cloudflare Worker that asks Claude, grounded only
// in the résumé facts bundled with the worker. Without it — or if the worker
// is down or rate-limits the visitor — we answer locally by matching the
// question against the portfolio data, so the feature never dead-ends.

import { EXPERIENCE_TIMELINE, PROJECTS, SKILLS_TECH, EDUCATION, genesForSkill } from '@/data/profile'

export interface AskResult {
  answer: string
  source: 'ai' | 'local'
  note?: string
}

const CHAT_URL: string | undefined = import.meta.env.VITE_GENOME_CHAT_URL
export const MAX_QUESTION_CHARS = 300

export async function askGenome(question: string): Promise<AskResult> {
  const q = question.trim().slice(0, MAX_QUESTION_CHARS)
  if (CHAT_URL) {
    try {
      const res = await fetch(CHAT_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: q }),
      })
      if (res.status === 429) {
        return { ...answerLocally(q), note: 'AI is rate-limited for you right now — here is what the site data says.' }
      }
      if (res.ok) {
        const data = await res.json() as { answer?: string }
        if (data.answer) return { answer: data.answer, source: 'ai' }
      }
    } catch {
      // network error → fall through to the local answer
    }
    return { ...answerLocally(q), note: 'AI is unreachable right now — here is what the site data says.' }
  }
  return answerLocally(q)
}

// ── Local fallback ───────────────────────────────────────────────────────────

const norm = (s: string) => s.toLowerCase().replace(/\.js\b/g, '').replace(/[^a-z0-9+#\s]/g, ' ').replace(/\s+/g, ' ').trim()

const ALL_SKILLS = SKILLS_TECH.flatMap(g => g.skills)

// Extra spellings people actually type
const SKILL_ALIASES: Record<string, string> = {
  react: 'React.js', reactjs: 'React.js', next: 'Next.js', nextjs: 'Next.js', node: 'Node.js', nodejs: 'Node.js',
  express: 'Express.js', ts: 'TypeScript', js: 'JavaScript', sklearn: 'Scikit-learn', 'scikit learn': 'Scikit-learn',
  bert: 'DistilBERT', cv: 'Computer Vision', 'computer vision': 'Computer Vision', sagemaker: 'AWS SageMaker',
  aws: 'AWS SageMaker', rest: 'REST APIs', api: 'REST APIs', apis: 'REST APIs', tailwindcss: 'Tailwind', postgres: 'SQL',
}

const has = (hay: string, needle: string) => (` ${hay} `).includes(` ${needle} `)

function matchSkills(nq: string): string[] {
  const found = new Set<string>()
  for (const s of ALL_SKILLS) if (has(nq, norm(s))) found.add(s)
  for (const [alias, s] of Object.entries(SKILL_ALIASES)) if (has(nq, alias)) found.add(s)
  return [...found]
}

function answerLocally(question: string): AskResult {
  const nq = norm(question)
  const lines: string[] = []

  // 1. A company or project named outright
  for (const r of EXPERIENCE_TIMELINE) {
    if (has(nq, norm(r.company)) || (r.id === 'sst' && (has(nq, 'nrl') || has(nq, 'rugby')))) {
      lines.push(`${r.role} at ${r.company} (${r.dates ?? r.period}). ${r.desc}`)
    }
  }
  for (const p of PROJECTS) {
    const short = p.id === 'ticketai' ? 'ticketai' : norm(p.name)
    if (has(nq, short) || has(nq, norm(p.name))) lines.push(`${p.name} — ${p.type}. ${p.desc}`)
  }

  // 2. Skills → where they were used
  if (lines.length === 0) {
    for (const skill of matchSkills(nq)) {
      const genes = genesForSkill(skill)
      lines.push(genes.length
        ? `${skill}: used in ${genes.map(g => `${g.name} (${g.detail})`).join('; ')}.`
        : `${skill} is in the toolkit, but isn't tied to a specific role or project listed on this site.`)
    }
  }

  // 3. Broad topics
  if (lines.length === 0) {
    if (/\b(experience|work|job|jobs|intern|internship|roles?|career)\b/.test(nq)) {
      lines.push(EXPERIENCE_TIMELINE.map(r => `${r.role} — ${r.company} (${r.dates ?? r.period})`).join('\n'))
    } else if (/\b(project|projects|built|build|portfolio)\b/.test(nq)) {
      lines.push(PROJECTS.map(p => `${p.name} — ${p.type} · ${p.metric}`).join('\n'))
    } else if (/\b(education|degree|college|university|cgpa|gpa|study|studied|certification|certified)\b/.test(nq)) {
      lines.push(EDUCATION.map(e => `${e.title} — ${e.place}${e.when ? ` (${e.when})` : ''}${e.note ? ` · ${e.note}` : ''}`).join('\n'))
    } else if (/\b(production|shipped|deployed|live)\b/.test(nq)) {
      lines.push('Production work: REST APIs and React frontends for a live NRL system (SST Cloud), Flutter + FastAPI features at 87% model accuracy in production (GreenOrange), and TicketAI deployed with human-in-the-loop routing.')
    } else if (/\b(contact|email|hire|reach|available|availability)\b/.test(nq)) {
      lines.push('Open to SDE & ML Engineer roles. Type `contact` for email, LinkedIn and GitHub.')
    }
  }

  if (lines.length === 0) {
    const examples = ['FastAPI', 'Alined', 'RankGym'].join("', '")
    return {
      answer: `I couldn't match that to anything on the site. Try a skill, company or project — e.g. '${examples}' — or type \`help\`.`,
      source: 'local',
    }
  }
  return { answer: lines.slice(0, 4).join('\n\n'), source: 'local' }
}

// Used by the terminal's tab-completion for `ask`
export const ASK_SUGGESTIONS = [
  'has he shipped FastAPI to production?',
  'what did he build at Alined?',
  'where has he used React?',
]
