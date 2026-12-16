import { test } from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import { parseResumeText } from '../src/lib/parseResume.ts'
import { docxToText, docxXmlToText, pdfItemsToLines } from '../src/lib/extract.ts'
import { plainText } from '../src/lib/pdf.ts'
import { sampleResume } from '../src/lib/sample.ts'

const strip = (o: unknown) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'id' || k === 'settings' ? undefined : v)))

test('round-trips the app’s own plain-text export', () => {
  const want = sampleResume()
  const { resume, found } = parseResumeText(plainText(want))
  assert.deepEqual(found, ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'achievements'])
  want.education[0].location = '' // the plain-text export leaves education location out
  assert.deepEqual(strip(resume), strip(want))
})

test('parses a typical fresher resume', () => {
  const { resume: r } = parseResumeText(`KARTHIK S
Email: karthik.s@gmail.com | Mobile: 9876543210
LinkedIn: https://www.linkedin.com/in/karthik-s/
CAREER OBJECTIVE
To secure a challenging position in a reputed organization where I can
expand my learning and skills.
EDUCATIONAL QUALIFICATION
B.Tech Information Technology\t2020 - 2024
PSG College of Technology, Coimbatore\tCGPA: 8.1
HSC\t2020
Sri Vidya Mandir Matric Hr Sec School\t92%
TECHNICAL SKILLS
• Programming Languages: Java, Python, C
• Database: MySQL, MongoDB
INTERNSHIP
Web Development Intern\tJune 2023 – July 2023
Zoho Corporation, Chennai
• Developed a dashboard using React and REST APIs for internal tools used by
the support team
PROJECTS
1. Smart Attendance System
Technologies Used: Python, OpenCV, Flask
• Built a face recognition attendance system with 95% accuracy
CERTIFICATIONS
• AWS Cloud Practitioner – Amazon Web Services (2023)
HOBBIES
Reading books, Cricket`)
  assert.equal(r.basics.name, 'Karthik S')
  assert.equal(r.basics.email, 'karthik.s@gmail.com')
  assert.equal(r.basics.phone, '9876543210')
  assert.equal(r.basics.linkedin, 'linkedin.com/in/karthik-s')
  assert.match(r.summary, /^To secure .* skills\.$/)
  assert.deepEqual(
    r.education.map((e) => [e.degree, e.school, e.end, e.score]),
    [
      ['B.Tech Information Technology', 'PSG College of Technology', '2024', 'CGPA: 8.1'],
      ['HSC', 'Sri Vidya Mandir Matric Hr Sec School', '2020', '92%'],
    ],
  )
  assert.deepEqual(r.skills.map((s) => s.category), ['Programming Languages', 'Database'])
  const e = r.experience[0]
  assert.deepEqual([e.role, e.company, e.location, e.start, e.end], ['Web Development Intern', 'Zoho Corporation', 'Chennai', 'June 2023', 'July 2023'])
  assert.equal(e.bullets, 'Developed a dashboard using React and REST APIs for internal tools used by the support team')
  assert.deepEqual([r.projects[0].name, r.projects[0].tech], ['Smart Attendance System', 'Python, OpenCV, Flask'])
  assert.deepEqual(strip(r.certifications), [{ name: 'AWS Cloud Practitioner', issuer: 'Amazon Web Services', year: '2023' }])
  assert.ok(!JSON.stringify(r).includes('Cricket'), 'hobbies are skipped')
})

test('parses a resume without bullet markers', () => {
  const { resume: r } = parseResumeText(`Anitha Rajendran
Senior Data Analyst
Bengaluru, India • +91-99887-76655 • anitha.r@outlook.com • github.com/anithar
Experience
Acme Analytics Pvt Ltd — Senior Data Analyst
Mar 2021 – Present | Bengaluru
Led a team of 4 analysts building Power BI dashboards for 30+ clients
Reduced report turnaround from 5 days to 1 day by automating SQL pipelines
Infosys Limited — Data Analyst
Jul 2018 – Feb 2021 | Mysuru
Analyzed sales data for a retail client
Education
MBA (Business Analytics), Christ University, 2018`)
  assert.deepEqual([r.basics.location, r.basics.website], ['Bengaluru, India', 'github.com/anithar'])
  assert.deepEqual(
    r.experience.map((e) => [e.role, e.company, e.location, e.start, e.end, e.bullets.split('\n').length]),
    [
      ['Senior Data Analyst', 'Acme Analytics Pvt Ltd', 'Bengaluru', 'Mar 2021', 'Present', 2],
      ['Data Analyst', 'Infosys Limited', 'Mysuru', 'Jul 2018', 'Feb 2021', 1],
    ],
  )
  assert.deepEqual([r.education[0].degree, r.education[0].school, r.education[0].end], ['MBA (Business Analytics)', 'Christ University', '2018'])
  assert.deepEqual(r.settings.order.slice(0, 2), ['experience', 'education'])
})

test('reads Word (.docx) paragraphs, tabs, bullets and entities', () => {
  const p = (inner: string, list = false) => `<w:p><w:pPr>${list ? '<w:numPr><w:ilvl w:val="0"/></w:numPr>' : ''}</w:pPr>${inner}</w:p>`
  const r = (t: string) => `<w:r><w:t xml:space="preserve">${t}</w:t></w:r>`
  const xml = `<?xml version="1.0"?><w:document><w:body>
    ${p(r('Priya ') + r('Raman'))}
    ${p(r('Skills'))}
    ${p(r('React &amp; Node') + '<w:r><w:tab/></w:r>' + r('Jan 2024'), true)}
    <mc:AlternateContent><mc:Choice>${p(r('Box'))}</mc:Choice><mc:Fallback>${p(r('Box'))}</mc:Fallback></mc:AlternateContent>
  </w:body></w:document>`
  assert.equal(docxXmlToText(xml), 'Priya Raman\nSkills\n• React & Node\tJan 2024\nBox')
  const bytes = zipSync({ '[Content_Types].xml': strToU8('<Types/>'), 'word/document.xml': strToU8(xml) })
  assert.match(docxToText(bytes), /^Priya Raman\n/)
  assert.throws(() => docxToText(new Uint8Array([1, 2, 3])))
})

test('rebuilds PDF lines and marks wide gaps with a tab', () => {
  const lines = pdfItemsToLines([
    { str: 'Present', x: 520, y: 700.4, w: 40, h: 10 },
    { str: 'Software Engineer', x: 50, y: 700, w: 90, h: 10 },
    { str: 'Jan 2024 -', x: 470, y: 700, w: 45, h: 10 },
    { str: 'Built', x: 60, y: 686, w: 22, h: 10 },
    { str: 'things', x: 84.5, y: 686, w: 30, h: 10 },
  ])
  assert.deepEqual(lines, ['Software Engineer\tJan 2024 - Present', 'Built things'])
})
