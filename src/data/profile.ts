// Single source of truth for the portfolio's facts. The detail panels, the
// skills gene map, the terminal and the offline "ask" fallback all read from
// here, so a new role or project only has to be added once. Keep it in sync
// with the resume PDF (public/Vishal_S_I_Resume.pdf) and with the 3D chapter
// copy in deep_dives.ts.

export interface Project {
  id: string
  name: string
  type: string
  stack: string[]
  metric: string
  desc: string
}

export interface Role {
  id: string
  period: string
  dates?: string
  company: string
  fullName: string
  role: string
  highlight: string
  tech: string[]
  desc: string
}

export const PROJECTS: Project[] = [
  {
    id: 'ticketai',
    name: 'AI Ticket Classifier', type: 'NLP Support Triage',
    stack: ['Python', 'FastAPI', 'DistilBERT'],
    metric: '96.5% accuracy',
    desc: 'End-to-end NLP pipeline benchmarking TF-IDF, SVM, DistilBERT & Sentence-BERT; deployed with confidence-based human-in-the-loop routing (Macro F1: 0.96).',
  },
  {
    id: 'rankgym',
    name: 'RankGym', type: 'Gamified iOS Fitness App',
    stack: ['Next.js 15', 'TypeScript', 'HealthKit'],
    metric: 'E→S rank RPG',
    desc: 'Workout tracking as an RPG — daily quests, XP, streaks and rank progression; Apple HealthKit sync via Capacitor with fully local data.',
  },
  {
    id: 'maligaikadai',
    name: 'MaligaiKadai', type: 'Retail Management System',
    stack: ['React.js', 'FastAPI', 'MongoDB'],
    metric: 'Live inventory',
    desc: 'Normalised schemas for products, suppliers and transactions; automated invoice generation and real-time inventory reconciliation via REST APIs.',
  },
  {
    id: 'vehicletrack',
    name: 'Vehicle Tracking', type: 'Logistics Dashboard',
    stack: ['React.js', 'Node.js', 'REST APIs'],
    metric: 'Real-time telemetry',
    desc: 'Real-time backend APIs with interactive frontend visualisations for logistics tracking; modular pipeline design under latency constraints.',
  },
]

export const EXPERIENCE_TIMELINE: Role[] = [
  {
    id: 'alined', period: '2026', dates: 'Aug – Oct 2026',
    company: 'Alined', fullName: 'Alined — 3D Sketching Platform',
    role: 'AI + Full-Stack Developer', highlight: '5 core tools',
    tech: ['React', '2D/3D Geometry', 'Supabase', 'Tailwind · shadcn/ui'],
    desc: 'Engineered the drawing core of a 3D sketching tool: smoothed freehand strokes, a magic-wand surface picker, parametric staircases that anchor metal and glass railings, and a copy-lasso that clones whole planes. Also untangled the frontend into geometry, input, renderer and state modules.',
  },
  {
    id: 'digit7', period: '2026',
    company: 'Digit7', fullName: 'Digit7 India Pvt. Ltd.',
    role: 'AI/ML Intern — Computer Vision', highlight: 'CV evaluation',
    tech: ['Computer Vision', 'Model Evaluation', 'Python'],
    desc: 'Evaluated annotation quality and model outputs for a cashierless retail CV system; designed targeted protocols that surfaced occlusion failure modes invisible to aggregate metrics.',
  },
  {
    id: 'sst', period: '2025',
    company: 'SST Cloud', fullName: 'SST Cloud Solutions — Client: National Rugby League (AU)',
    role: 'Full-Stack Dev Intern', highlight: 'Production APIs',
    tech: ['Node.js', 'Express.js', 'React.js'],
    desc: 'Built scalable REST APIs and integrated React frontends for a live production system; resolved Level-2 production issues via log-driven root-cause analysis.',
  },
  {
    id: 'nus', period: '2024',
    company: 'NUS', fullName: 'NUS School of Computing, Singapore',
    role: 'ML Academic Intern', highlight: '>60% variance',
    tech: ['Python', 'Scikit-learn', 'Regression'],
    desc: 'Built Ridge, Lasso and gradient-boosted models for profit-margin prediction across ~3,000 retail transactions; 3 engineered ratio features explained most of the variance.',
  },
  {
    id: 'greenorange', period: '2024',
    company: 'GreenOrange', fullName: 'GreenOrange Information Technology',
    role: 'Frontend Intern', highlight: '87% accuracy',
    tech: ['Flutter', 'Dart', 'FastAPI'],
    desc: 'Built Flutter mobile UI integrated with FastAPI backend services; shipped ML-backed features reaching 87% model accuracy in production.',
  },
]

// Grouped so the two backend ecosystems never blur: Python (FastAPI) and
// JavaScript (Node/Express) are separate, labelled categories.
// `chapter` = which stop of the Skills 3D tour covers the group.
export const SKILLS_TECH = [
  { category: 'AI ∕ ML',          color: '#38bdf8', chapter: 0, skills: ['NLP', 'Computer Vision', 'DistilBERT', 'Scikit-learn', 'TF-IDF', 'SVM'] },
  { category: 'Frontend & Mobile', color: '#22c55e', chapter: 1, skills: ['React.js', 'Next.js', 'TypeScript', 'Tailwind', 'Framer Motion', 'Flutter'] },
  { category: 'Backend · Python', color: '#a855f7', chapter: 2, skills: ['FastAPI', 'REST APIs'] },
  { category: 'Backend · Node',   color: '#818cf8', chapter: 2, skills: ['Node.js', 'Express.js'] },
  { category: 'Languages',        color: '#fbbf24', chapter: 3, skills: ['Python', 'JavaScript', 'Java', 'C++', 'Dart'] },
  { category: 'Cloud & Data',     color: '#f87171', chapter: 4, skills: ['AWS SageMaker', 'Docker', 'Git', 'MongoDB', 'Supabase', 'Firebase', 'SQL'] },
]

// `chapter` = which stop of the Education 3D tour covers the entry.
export const EDUCATION = [
  { title: 'B.Tech Computer Science & Engineering', place: 'VIT Vellore', when: '2022 – 2026', note: 'CGPA 7.57', chapter: 0,
    body: 'Four-year degree in computer science and engineering at VIT Vellore, finished in 2026 with a CGPA of 7.57.' },
  { title: 'Big Data Analytics using Deep Learning', place: 'NUS School of Computing', when: 'Dec 2024', note: 'Credit-transferred to VIT', chapter: 1,
    body: 'Programme at the National University of Singapore, School of Computing. The credits were transferred to my VIT degree.' },
  { title: 'Deep Learning with Amazon SageMaker', place: 'AWS', when: '', note: 'Certification', chapter: 1,
    body: 'AWS certification on training and deploying deep learning models with Amazon SageMaker.' },
  { title: 'IELTS 7.0 (C1) · Class XII 82%', place: 'Coimbatore', when: '', note: '', chapter: 2,
    body: 'Finished Class XII with 82% in Coimbatore, and scored 7.0 overall (C1 level) in IELTS.' },
]

export const CONTACT = {
  email: 'vishal171104@gmail.com',
  github: 'https://github.com/vishal171104',
  linkedin: 'https://linkedin.com/in/vishal-si',
  resume: 'Vishal_S_I_Resume.pdf',
}

// ── Skill → where it was used ───────────────────────────────────────────────
// Each "gene" is one place a skill was expressed: a role, a project, or a
// credential. The skills panel lights these up on a mini helix when a skill
// is hovered. Links are hand-checked against each entry's stack/description
// above — nothing here should claim more than those entries say.

export type GeneKind = 'role' | 'project' | 'credential'

export interface Gene {
  id: string
  kind: GeneKind
  name: string     // short label on the helix
  detail: string   // one-line description in the "expressed in" list
  skills: string[] // names exactly as in SKILLS_TECH
}

export const GENES: Gene[] = [
  { id: 'alined', kind: 'role', name: 'Alined', detail: 'AI + Full-Stack Developer · 2026',
    skills: ['React.js', 'Tailwind', 'Supabase'] },
  { id: 'digit7', kind: 'role', name: 'Digit7', detail: 'AI/ML Intern — Computer Vision · 2026',
    skills: ['Computer Vision', 'Python'] },
  { id: 'sst', kind: 'role', name: 'SST · NRL', detail: 'Full-Stack Dev Intern · 2025',
    skills: ['Node.js', 'Express.js', 'React.js', 'REST APIs', 'JavaScript'] },
  { id: 'nus', kind: 'role', name: 'NUS', detail: 'ML Academic Intern · 2024',
    skills: ['Python', 'Scikit-learn'] },
  { id: 'greenorange', kind: 'role', name: 'GreenOrange', detail: 'Frontend Intern · 2024',
    skills: ['Flutter', 'Dart', 'FastAPI'] },
  { id: 'ticketai', kind: 'project', name: 'TicketAI', detail: 'AI Ticket Classifier — 96.5% accuracy',
    skills: ['NLP', 'DistilBERT', 'TF-IDF', 'SVM', 'Python', 'FastAPI'] },
  { id: 'rankgym', kind: 'project', name: 'RankGym', detail: 'Gamified iOS fitness app',
    skills: ['Next.js', 'React.js', 'TypeScript'] },
  { id: 'maligaikadai', kind: 'project', name: 'MaligaiKadai', detail: 'Retail management system',
    skills: ['React.js', 'FastAPI', 'MongoDB', 'REST APIs', 'Python'] },
  { id: 'vehicletrack', kind: 'project', name: 'Vehicle Tracking', detail: 'Real-time logistics dashboard',
    skills: ['React.js', 'Node.js', 'REST APIs', 'JavaScript'] },
  { id: 'portfolio', kind: 'project', name: 'This site', detail: 'The 3D portfolio you are inside',
    skills: ['React.js', 'TypeScript', 'Tailwind', 'Framer Motion', 'Git'] },
  { id: 'aws', kind: 'credential', name: 'AWS cert', detail: 'Deep Learning with Amazon SageMaker',
    skills: ['AWS SageMaker'] },
]

export const GENE_COLORS: Record<GeneKind, string> = {
  role: '#a855f7',       // experience purple
  project: '#fbbf24',    // projects gold
  credential: '#22c55e', // education green
}

export const genesForSkill = (skill: string) => GENES.filter(g => g.skills.includes(skill))
