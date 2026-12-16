export interface Basics {
  name: string
  title: string
  email: string
  phone: string
  location: string
  linkedin: string
  website: string
}

export interface Experience {
  id: string
  role: string
  company: string
  location: string
  start: string
  end: string
  /** one bullet per line */
  bullets: string
}

export interface Education {
  id: string
  degree: string
  school: string
  location: string
  start: string
  end: string
  score: string
}

export interface SkillGroup {
  id: string
  category: string
  /** comma separated */
  items: string
}

export interface Project {
  id: string
  name: string
  tech: string
  link: string
  bullets: string
}

export interface Certification {
  id: string
  name: string
  issuer: string
  year: string
}

export type SectionKey =
  | 'summary'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'certifications'
  | 'achievements'

export type TemplateId =
  | 'classic'
  | 'modern'
  | 'compact'
  | 'executive'
  | 'minimal'
  | 'elegant'
  | 'bold'
  | 'tech'
  | 'creative'
  | 'corporate'
  | 'academic'
  | 'fresh'

export interface Settings {
  template: TemplateId
  accent: string
  fontSize: number
  order: SectionKey[]
}

export interface Resume {
  basics: Basics
  summary: string
  experience: Experience[]
  education: Education[]
  skills: SkillGroup[]
  projects: Project[]
  certifications: Certification[]
  /** one per line */
  achievements: string
  settings: Settings
}

export const SECTION_TITLES: Record<SectionKey, string> = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  projects: 'Projects',
  skills: 'Skills',
  education: 'Education',
  certifications: 'Certifications',
  achievements: 'Achievements',
}

export const DEFAULT_ORDER: SectionKey[] = [
  'summary',
  'skills',
  'experience',
  'projects',
  'education',
  'certifications',
  'achievements',
]
