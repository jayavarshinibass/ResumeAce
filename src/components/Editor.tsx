import type { ReactNode } from 'react'
import { uid } from '../lib/sample'
import type { Resume } from '../lib/types'
import { Area, BulletCoach, Field, ItemCard, moveIn, VERB_IDEAS } from './fields'
import { Icon, type IconName } from './icons'

type Update = (fn: (r: Resume) => void) => void

function Section(props: { title: string; icon: IconName; hint?: string; count?: number; open?: boolean; children: ReactNode }) {
  return (
    <details className="section" open={props.open}>
      <summary>
        <span className="sec-icon"><Icon name={props.icon} /></span>
        <span className="sec-title">
          {props.title}
          {props.hint && <small>{props.hint}</small>}
        </span>
        {props.count !== undefined && <span className="count">{props.count}</span>}
        <Icon name="chevron" className="i chev" />
      </summary>
      <div className="section-body">{props.children}</div>
    </details>
  )
}

/** Which parts of the resume are filled in, shown as a progress card above the editor. */
function Strength({ r }: { r: Resume }) {
  const b = r.basics
  const checks: [string, boolean][] = [
    ['Contact details', !!(b.name.trim() && b.email.trim() && b.phone.trim())],
    ['Summary', r.summary.trim().split(/\s+/).length >= 25],
    ['Experience', r.experience.some((e) => e.bullets.trim())],
    ['Projects', r.projects.length > 0],
    ['Skills', r.skills.some((s) => s.items.trim())],
    ['Education', r.education.length > 0],
    ['Certifications', r.certifications.length > 0],
    ['Achievements', !!r.achievements.trim()],
  ]
  const done = checks.filter(([, ok]) => ok).length
  const next = checks.find(([, ok]) => !ok)?.[0]
  const pct = done / checks.length
  return (
    <div className={`strength ${done === checks.length ? 'full' : ''}`}>
      <div className="strength-head">
        <strong>Resume strength</strong>
        <span className="strength-num"><b>{done}</b>/{checks.length} sections</span>
      </div>
      <div className="strength-bar"><i style={{ ['--p' as string]: pct }} /></div>
      <p className="small muted" key={next ?? 'done'}>
        {next ? <>Next up: <b>{next}</b></> : <><Icon name="check" size={14} /> Every section is filled. Nice work!</>}
      </p>
    </div>
  )
}

export default function Editor({ r, update, onImport }: { r: Resume; update: Update; onImport: () => void }) {
  const b = r.basics
  const setB = (k: keyof Resume['basics']) => (v: string) => update((d) => void (d.basics[k] = v))

  return (
    <div className="editor">
      <button className="import-card" onClick={onImport}>
        <span className="sec-icon"><Icon name="upload" /></span>
        <span className="import-text">
          <b>Already have a resume?</b>
          <small>Import your PDF or Word (.docx) file to edit it and check its ATS score</small>
        </span>
        <Icon name="chevron" className="i import-chev" />
      </button>
      <Strength r={r} />
      <Section title="Personal details" icon="user" hint="Name, contact and links" open>
        <div className="grid">
          <Field label="Full name" value={b.name} onChange={setB('name')} placeholder="Priya Raman" />
          <Field label="Job title" value={b.title} onChange={setB('title')} placeholder="Frontend Developer" />
          <Field label="Email" type="email" value={b.email} onChange={setB('email')} placeholder="name@gmail.com" />
          <Field label="Phone" type="tel" value={b.phone} onChange={setB('phone')} placeholder="+91 98765 43210" />
          <Field label="City" value={b.location} onChange={setB('location')} placeholder="Chennai, India" />
          <Field label="LinkedIn" value={b.linkedin} onChange={setB('linkedin')} placeholder="linkedin.com/in/your-name" />
          <Field label="Website / GitHub" value={b.website} onChange={setB('website')} placeholder="github.com/your-name" wide />
        </div>
      </Section>

      <Section title="Professional summary" icon="text" hint="Your pitch in 2–4 lines">
        <Area
          label="2–4 lines: role, years of experience, top skills, one big result"
          value={r.summary}
          rows={4}
          onChange={(v) => update((d) => void (d.summary = v))}
          placeholder="Frontend Developer with 2 years of experience in React and TypeScript…"
          hint={<p className="coach muted">{r.summary.trim().split(/\s+/).filter(Boolean).length} words · aim for 40–80</p>}
        />
      </Section>

      <Section title="Work experience" icon="briefcase" hint="Roles, impact and results" count={r.experience.length}>
        {r.experience.map((e, i) => (
          <ItemCard
            key={e.id}
            title={e.role || e.company || `Job ${i + 1}`}
            index={i}
            count={r.experience.length}
            onMove={(dir) => update((d) => moveIn(d.experience, i, dir))}
            onRemove={() => update((d) => void d.experience.splice(i, 1))}
          >
            <Field label="Job title" value={e.role} onChange={(v) => update((d) => void (d.experience[i].role = v))} />
            <Field label="Company" value={e.company} onChange={(v) => update((d) => void (d.experience[i].company = v))} />
            <Field label="Start" value={e.start} placeholder="Jan 2024" onChange={(v) => update((d) => void (d.experience[i].start = v))} />
            <Field label="End" value={e.end} placeholder="Present" onChange={(v) => update((d) => void (d.experience[i].end = v))} />
            <Field label="Location" value={e.location} wide onChange={(v) => update((d) => void (d.experience[i].location = v))} />
            <Area
              label="Achievements (one per line)"
              rows={5}
              value={e.bullets}
              onChange={(v) => update((d) => void (d.experience[i].bullets = v))}
              placeholder={'Developed 15+ React components, cutting UI build time by 30%\nIntegrated REST APIs for 50,000 monthly users'}
              hint={<BulletCoach text={e.bullets} />}
            />
          </ItemCard>
        ))}
        <p className="verbs"><span className="muted">Verb ideas</span>{VERB_IDEAS.map((v) => <span key={v} className="verb">{v}</span>)}</p>
        <button
          className="btn add"
          onClick={() => update((d) => void d.experience.push({ id: uid(), role: '', company: '', location: '', start: '', end: '', bullets: '' }))}
        >
          <Icon name="plus" size={16} />Add experience
        </button>
      </Section>

      <Section title="Projects" icon="code" hint="What you built" count={r.projects.length}>
        {r.projects.map((p, i) => (
          <ItemCard
            key={p.id}
            title={p.name || `Project ${i + 1}`}
            index={i}
            count={r.projects.length}
            onMove={(dir) => update((d) => moveIn(d.projects, i, dir))}
            onRemove={() => update((d) => void d.projects.splice(i, 1))}
          >
            <Field label="Project name" value={p.name} onChange={(v) => update((d) => void (d.projects[i].name = v))} />
            <Field label="Tech used" value={p.tech} placeholder="React, Node.js" onChange={(v) => update((d) => void (d.projects[i].tech = v))} />
            <Field label="Link" value={p.link} wide placeholder="github.com/you/project" onChange={(v) => update((d) => void (d.projects[i].link = v))} />
            <Area label="What you built and the result (one per line)" rows={3} value={p.bullets} onChange={(v) => update((d) => void (d.projects[i].bullets = v))} hint={<BulletCoach text={p.bullets} />} />
          </ItemCard>
        ))}
        <button className="btn add" onClick={() => update((d) => void d.projects.push({ id: uid(), name: '', tech: '', link: '', bullets: '' }))}>
          <Icon name="plus" size={16} />Add project
        </button>
      </Section>

      <Section title="Skills" icon="bolt" hint="Grouped by category" count={r.skills.length}>
        {r.skills.map((s, i) => (
          <ItemCard
            key={s.id}
            title={s.category || `Group ${i + 1}`}
            index={i}
            count={r.skills.length}
            onMove={(dir) => update((d) => moveIn(d.skills, i, dir))}
            onRemove={() => update((d) => void d.skills.splice(i, 1))}
          >
            <Field label="Category" value={s.category} placeholder="Languages" onChange={(v) => update((d) => void (d.skills[i].category = v))} />
            <Field label="Skills (comma separated)" value={s.items} placeholder="JavaScript, TypeScript, SQL" onChange={(v) => update((d) => void (d.skills[i].items = v))} />
          </ItemCard>
        ))}
        <button className="btn add" onClick={() => update((d) => void d.skills.push({ id: uid(), category: '', items: '' }))}>
          <Icon name="plus" size={16} />Add skill group
        </button>
      </Section>

      <Section title="Education" icon="cap" hint="Degrees and scores" count={r.education.length}>
        {r.education.map((e, i) => (
          <ItemCard
            key={e.id}
            title={e.degree || `Education ${i + 1}`}
            index={i}
            count={r.education.length}
            onMove={(dir) => update((d) => moveIn(d.education, i, dir))}
            onRemove={() => update((d) => void d.education.splice(i, 1))}
          >
            <Field label="Degree" value={e.degree} placeholder="B.E. Computer Science" onChange={(v) => update((d) => void (d.education[i].degree = v))} />
            <Field label="College / School" value={e.school} onChange={(v) => update((d) => void (d.education[i].school = v))} />
            <Field label="Start" value={e.start} placeholder="2019" onChange={(v) => update((d) => void (d.education[i].start = v))} />
            <Field label="End" value={e.end} placeholder="2023" onChange={(v) => update((d) => void (d.education[i].end = v))} />
            <Field label="Location" value={e.location} onChange={(v) => update((d) => void (d.education[i].location = v))} />
            <Field label="CGPA / %" value={e.score} placeholder="CGPA 8.4/10" onChange={(v) => update((d) => void (d.education[i].score = v))} />
          </ItemCard>
        ))}
        <button className="btn add" onClick={() => update((d) => void d.education.push({ id: uid(), degree: '', school: '', location: '', start: '', end: '', score: '' }))}>
          <Icon name="plus" size={16} />Add education
        </button>
      </Section>

      <Section title="Certifications" icon="badge" hint="Courses and credentials" count={r.certifications.length}>
        {r.certifications.map((c, i) => (
          <ItemCard
            key={c.id}
            title={c.name || `Certification ${i + 1}`}
            index={i}
            count={r.certifications.length}
            onMove={(dir) => update((d) => moveIn(d.certifications, i, dir))}
            onRemove={() => update((d) => void d.certifications.splice(i, 1))}
          >
            <Field label="Name" value={c.name} wide onChange={(v) => update((d) => void (d.certifications[i].name = v))} />
            <Field label="Issued by" value={c.issuer} onChange={(v) => update((d) => void (d.certifications[i].issuer = v))} />
            <Field label="Year" value={c.year} onChange={(v) => update((d) => void (d.certifications[i].year = v))} />
          </ItemCard>
        ))}
        <button className="btn add" onClick={() => update((d) => void d.certifications.push({ id: uid(), name: '', issuer: '', year: '' }))}>
          <Icon name="plus" size={16} />Add certification
        </button>
      </Section>

      <Section title="Achievements" icon="trophy" hint="Awards, ranks, hackathons">
        <Area
          label="Awards, rankings, hackathons (one per line)"
          rows={3}
          value={r.achievements}
          onChange={(v) => update((d) => void (d.achievements = v))}
        />
      </Section>
    </div>
  )
}
