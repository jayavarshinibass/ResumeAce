import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extractKeywords, scoreResume, containsTerm, normalize } from '../src/lib/ats.ts'
import { sampleResume, emptyResume, SAMPLE_JD } from '../src/lib/sample.ts'

test('extracts skills and avoids double counting', () => {
  const k = extractKeywords('React Native developer. Also React and Node.js, nodejs, RESTful APIs. Rest of team.').map((x) => x.term)
  assert.ok(k.includes('react native'))
  assert.ok(k.includes('react'))
  assert.ok(k.includes('node.js'))
  assert.ok(k.includes('rest apis'))
  assert.ok(!k.includes('rest'))
})

test('term matching: word boundaries, aliases, plurals', () => {
  const t = normalize('Built apps in ReactJS and Next.js; did code reviews; C++ and Java')
  assert.ok(containsTerm(t, 'react'))
  assert.ok(containsTerm(t, 'next.js'))
  assert.ok(containsTerm(t, 'code review'))
  assert.ok(containsTerm(t, 'c++'))
  assert.ok(containsTerm(t, 'java'))
  assert.ok(!containsTerm(normalize('javascript only'), 'java'))
})

test('sample resume scores high against sample JD', () => {
  const r = scoreResume(sampleResume(), SAMPLE_JD)
  console.log('sample score', r.score, r.categories.map((c) => `${c.id}:${c.score}/${c.max}`).join(' '), 'missing:', r.missing.join(','))
  assert.ok(r.hasJd)
  assert.ok(r.score >= 80, `score ${r.score}`)
})

test('empty resume scores low with useful tips', () => {
  const r = scoreResume(emptyResume())
  assert.ok(r.score < 20, `score ${r.score}`)
  assert.equal(r.hasJd, false)
  assert.ok(r.categories.every((c) => c.tips.length > 0))
})

test('weak bullets are flagged', () => {
  const res = sampleResume()
  res.experience[0].bullets = 'Responsible for frontend work\nWorked on various tasks etc'
  const r = scoreResume(res)
  const impact = r.categories.find((c) => c.id === 'impact')!
  assert.ok(impact.score < 20)
  assert.ok(impact.tips.some((t) => t.text.includes('Responsible for')))
  const lang = r.categories.find((c) => c.id === 'language')!
  assert.ok(lang.score < 5)
})

test('pdf builds for every template and handles odd characters', async () => {
  const { buildPdf, plainText, TEMPLATES } = await import('../src/lib/pdf.ts')
  const fs = await import('node:fs')
  const ids = Object.keys(TEMPLATES) as (keyof typeof TEMPLATES)[]
  assert.ok(ids.length >= 12)
  for (const t of ids) {
    const r = sampleResume()
    r.settings.template = t
    r.summary += ' Saved ₹2 lakh. வணக்கம் 🚀 “quotes” – dash'
    const { bytes, pages } = await buildPdf(r)
    assert.ok(bytes.length > 1000)
    assert.ok(pages >= 1)
    fs.mkdirSync('/tmp/ra', { recursive: true })
    fs.writeFileSync(`/tmp/ra/${t}.pdf`, bytes)
  }
  assert.ok(plainText(sampleResume()).includes('WORK EXPERIENCE'))
})

test('action verbs: past and present tense, irregulars', async () => {
  const { isActionVerb } = await import('../src/lib/ats.ts')
  for (const w of ['Built', 'Build', 'Builds', 'Develop', 'Develops', 'Design', 'Own', 'Collaborate', 'Improve', 'Implement', 'Lead', 'Led', 'Optimize', 'Plan', 'Simplify'])
    assert.ok(isActionVerb(w), w)
  for (const w of ['The', 'Responsible', 'Worked', 'Was', ''])
    assert.ok(!isActionVerb(w), w)
})

test('[X] placeholders are flagged and do not count as numbers', () => {
  const r = sampleResume()
  r.experience[0].bullets = 'Improved page speed by [X]% using lazy loading and code splitting across the app'
  const rep = scoreResume(r)
  const tips = rep.categories.flatMap((c) => c.tips.map((t) => t.text)).join('\n')
  assert.match(tips, /\[X\] placeholders/)
})
