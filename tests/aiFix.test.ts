import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyAiFix, promptPayload } from '../src/lib/aiFix.ts'
import { scoreResume } from '../src/lib/ats.ts'
import { sampleResume, SAMPLE_JD } from '../src/lib/sample.ts'

let n = 0
const uid = () => `new${n++}`

test('applies rewritten text but never touches names, companies or dates', () => {
  const r = sampleResume()
  const e = r.experience[0]
  const { resume, changes } = applyAiFix(r, {
    summary: 'Frontend developer with 3 years building fast React apps.',
    experience: [{ id: e.id, bullets: ['Built a dashboard used by 2,000 users', '- Cut load time by 40%'], company: 'Fake Corp', start: '1990' }],
    projects: [{ id: 'unknown-id', bullets: ['Ignored'] }],
    skills: [{ category: 'Frontend', items: ['React', 'React', 'TypeScript'] }],
    changes: ['Rewrote the summary'],
  }, uid)
  assert.equal(resume.summary, 'Frontend developer with 3 years building fast React apps.')
  assert.equal(resume.experience[0].bullets, 'Built a dashboard used by 2,000 users\nCut load time by 40%')
  assert.equal(resume.experience[0].company, e.company)
  assert.equal(resume.experience[0].start, e.start)
  assert.deepEqual(resume.projects, r.projects)
  assert.equal(resume.skills.length, 1)
  assert.equal(resume.skills[0].items, 'React, TypeScript')
  assert.deepEqual(resume.basics, r.basics)
  assert.deepEqual(resume.education, r.education)
  assert.deepEqual(changes, ['Rewrote the summary'])
  assert.notEqual(r.summary, resume.summary, 'original is not mutated')
})

test('ignores garbage answers', () => {
  const r = sampleResume()
  const { resume, changes } = applyAiFix(r, { summary: 42, experience: 'nope', skills: [{ items: [] }], changes: null }, uid)
  assert.deepEqual(resume, r)
  assert.deepEqual(changes, [])
})

test('prompt has the resume, job description and ATS problems but no contact details', () => {
  const r = sampleResume()
  const p = promptPayload(r, SAMPLE_JD, scoreResume(r, SAMPLE_JD))
  assert.ok(p.includes(r.experience[0].id))
  assert.ok(p.includes('JOB DESCRIPTION'))
  assert.ok(p.includes('ATS PROBLEMS'))
  assert.ok(!p.includes(r.basics.email))
  assert.ok(!p.includes(r.basics.phone))
})
