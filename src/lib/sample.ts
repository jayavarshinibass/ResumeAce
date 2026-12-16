import { DEFAULT_ORDER, type Resume } from './types.ts'

export const uid = () => Math.random().toString(36).slice(2, 10)

export function emptyResume(): Resume {
  return {
    basics: { name: '', title: '', email: '', phone: '', location: '', linkedin: '', website: '' },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    achievements: '',
    settings: { template: 'classic', accent: '#1f4e8c', fontSize: 10.5, order: [...DEFAULT_ORDER] },
  }
}

/** Example content so the app opens mid-use. All names and companies are made up. */
export function sampleResume(): Resume {
  return {
    basics: {
      name: 'Priya Raman',
      title: 'Frontend Developer',
      email: 'priya.raman@example.com',
      phone: '+91 98765 43210',
      location: 'Chennai, India',
      linkedin: 'linkedin.com/in/priya-raman',
      website: 'github.com/priyaraman',
    },
    summary:
      'Frontend Developer with 2 years of experience building responsive web applications using React, TypeScript and REST APIs. Improved page load time by 40% and shipped 15+ features used by 50,000 monthly users. Comfortable with Agile teams, code reviews and unit testing.',
    experience: [
      {
        id: uid(),
        role: 'Software Engineer',
        company: 'Nimbus Tech Solutions',
        location: 'Chennai',
        start: 'Jan 2024',
        end: 'Present',
        bullets: [
          'Developed 15+ reusable React components with TypeScript, cutting UI development time by 30%',
          'Optimized bundle size and lazy loading, improving Lighthouse performance score from 62 to 91',
          'Integrated REST APIs and JWT authentication for a customer portal serving 50,000 monthly users',
          'Wrote unit tests with Jest and React Testing Library, raising coverage from 35% to 80%',
        ].join('\n'),
      },
      {
        id: uid(),
        role: 'Junior Web Developer (Intern)',
        company: 'BrightPath Digital',
        location: 'Madurai',
        start: 'Jun 2023',
        end: 'Dec 2023',
        bullets: [
          'Built 6 responsive landing pages with HTML, CSS and JavaScript for client marketing campaigns',
          'Fixed 40+ cross-browser bugs and improved mobile usability scores across the company website',
        ].join('\n'),
      },
    ],
    education: [
      {
        id: uid(),
        degree: 'B.E. Computer Science and Engineering',
        school: 'Anna University affiliated college',
        location: 'Madurai',
        start: '2019',
        end: '2023',
        score: 'CGPA 8.4/10',
      },
    ],
    skills: [
      { id: uid(), category: 'Languages', items: 'JavaScript, TypeScript, HTML, CSS, SQL' },
      { id: uid(), category: 'Frameworks', items: 'React, Redux, Next.js, Node.js, Express' },
      { id: uid(), category: 'Tools', items: 'Git, GitHub Actions, Jest, Figma, Postman, Jira' },
    ],
    projects: [
      {
        id: uid(),
        name: 'PDFMate - Offline PDF Toolkit',
        tech: 'React, TypeScript, pdf-lib, Capacitor',
        link: 'github.com/priyaraman/pdfmate',
        bullets:
          'Built an Android and web app to merge, split, sign and compress PDFs fully offline\nPublished on Google Play after a 14-day closed test with 15 testers',
      },
    ],
    certifications: [{ id: uid(), name: 'Meta Front-End Developer Certificate', issuer: 'Coursera', year: '2023' }],
    achievements: 'Received "Star Performer" award for Q3 2024 delivery\nWinner, college hackathon (2022) among 60 teams',
    settings: { template: 'classic', accent: '#1f4e8c', fontSize: 10.5, order: [...DEFAULT_ORDER] },
  }
}

export const SAMPLE_JD = `We are looking for a Frontend Developer with 2+ years of experience in React and TypeScript.
Responsibilities: build responsive web applications, integrate REST APIs, write unit tests, collaborate in an Agile team, participate in code reviews.
Requirements: strong JavaScript, React, TypeScript, HTML, CSS. Experience with Redux or state management, Git, CI/CD, Jest.
Nice to have: Next.js, GraphQL, AWS, Docker, accessibility (WCAG), performance optimization.`
