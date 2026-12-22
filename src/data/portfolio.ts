export type ProjectCategory =
  | 'All'
  | 'UNAM Academic'
  | 'Engineering & AI'
  | 'Namibian Software'
  | 'Community & Web';

export interface CourseModule {
  id: string;
  code: string;
  title: string;
  level: string;
  semester: string;
  summary: string;
  focusAreas: string[];
  tools: string[];
  linkedResource?: {
    label: string;
    url: string;
    note: string;
  };
}

export interface PortfolioProject {
  id: string;
  repoName: string;
  title: string;
  category: Exclude<ProjectCategory, 'All'>;
  year: string;
  language: string;
  featured: boolean;
  summary: string;
  challenge: string;
  architecture: string;
  impact: string;
  image?: string;
  imageAlt?: string;
  accentGlyph?: string;
  tags: string[];
  githubUrl: string;
  liveUrl?: string;
}

export interface AcademicMilestone {
  id: string;
  period: string;
  role: string;
  institution: string;
  location: string;
  summary: string;
  highlights: string[];
  skills: string[];
  relatedProjectId?: string;
}

export interface ResearchArea {
  id: string;
  index: string;
  title: string;
  summary: string;
  keywords: string[];
}

export interface SkillGroup {
  group: string;
  description: string;
  items: string[];
}

export const UNAM_BRAND = {
  university: 'University of Namibia',
  acronym: 'UNAM',
  academicYear: '2027 Academic Year',
  faculty: 'Faculty of Agriculture, Engineering and Natural Sciences',
  school: 'School of Engineering and the Built Environment',
  campus: 'Eng. José Eduardo dos Santos Campus',
  city: 'Ongwediva, Namibia',
  logoVertical: '/src/assets/brand/unam-logo-vertical.png',
  symbol: '/src/assets/brand/unam-symbol.png',
  campusHeroImage: '/src/assets/images/unam_engineering_campus_1797960796728.jpg',
};

export const PROFILE = {
  name: 'Mathew Abisai',
  fullName: 'Mathew Abisai Andreki',
  credential: 'M.Eng.',
  title: 'Lecturer in Computing & Computer Programming',
  headline: 'Teaching the foundations of computing and building open engineering tools for Namibia.',
  bio: 'Lecturer at the University of Namibia in the School of Engineering and the Built Environment (Faculty of Agriculture, Engineering and Natural Sciences). Responsible for Digital Literacy, Computing Fundamentals, Computer Programming I, and Computer Programming II — pairing rigorous engineering pedagogy with browser-native compilers, open LaTeX publishing, and applied Namibian software systems.',
  email: 'fmsAbisai@gmail.com',
  githubHandle: 'fmsabisai',
  links: {
    github: 'https://github.com/fmsabisai',
    youtube: 'https://www.youtube.com/@fmsabisai',
    kaggle: 'https://www.kaggle.com/mathewabisai',
    researchgate: 'https://www.researchgate.net/search/researcher?q=Mathew+Abisai',
    unam: 'https://www.unam.edu.na',
  },
  metrics: [
    { value: '2027', label: 'Academic Year', detail: '04 Core Modules · Digital Literacy, Computing, Programming I & II' },
    { value: '14', label: 'GitHub Repositories', detail: 'Open-source primers, LaTeX & Namibian apps' },
    { value: 'M.Eng.', label: 'Academic Qualification', detail: 'Engineering, Systems & Parallel Computing' },
    { value: 'JEDS', label: 'Engineering Campus', detail: 'Ongwediva · School of Engineering & Built Env.' },
  ],
};

export const COURSES: CourseModule[] = [
  {
    id: 'digital-literacy',
    code: 'DL-101',
    title: 'Digital Literacy',
    level: 'Undergraduate Foundation',
    semester: '2027 Academic Year · Year 1 Core',
    summary:
      'Equips incoming engineering and science students with practical fluency in modern academic computing, structured document preparation, data literacy, cloud collaboration, and responsible use of AI tools.',
    focusAreas: [
      'Academic productivity, structured technical writing, and citation workflows',
      'Spreadsheet modeling, quantitative analysis, and visual data presentation',
      'Information security, digital citizenship, and ethical AI-assisted study',
      'Collaborative cloud workspaces and institutional learning management systems',
    ],
    tools: ['LaTeX / TeXForge', 'Spreadsheets', 'Cloud Workspaces', 'AI Literacy'],
    linkedResource: {
      label: 'UNAM TeXForge Studio',
      url: 'https://texforge-studio.web.app',
      note: 'Open browser-based LaTeX authoring workspace for student lab reports and theses.',
    },
  },
  {
    id: 'computing-fundamentals',
    code: 'CF-102',
    title: 'Computing Fundamentals',
    level: 'Undergraduate Core',
    semester: '2027 Academic Year · Engineering Core',
    summary:
      'Builds a rigorous hardware-to-software mental model of modern computing systems — covering Von Neumann architecture, binary logic, operating systems, computer networks, and structured problem decomposition.',
    focusAreas: [
      'Computer architecture, Von Neumann execution cycle, and memory hierarchy',
      'Number systems, binary arithmetic, Boolean algebra, and logic representation',
      'Operating systems, file systems, shell fundamentals, and process execution',
      'Networking concepts, protocols, and algorithmic flowcharting before code',
    ],
    tools: ['Computer Architecture', 'Linux CLI', 'Binary & Logic', 'Networking'],
    linkedResource: {
      label: 'UNAM Academic & Conference Tutorials',
      url: 'https://www.youtube.com/@fmsabisai',
      note: 'Instructional walkthroughs and UNAM academic guidance videos.',
    },
  },
  {
    id: 'computer-programming-1',
    code: 'CP-1',
    title: 'Computer Programming I',
    level: 'Engineering Core',
    semester: '2027 Academic Year · Programming I',
    summary:
      'Introduces imperative systems programming in C11 with zero setup friction. Students progress from control flow and modular functions to arrays, pointers, dynamic memory allocation, and structured data types.',
    focusAreas: [
      'C11 syntax, strict compiler diagnostics (-Wall -Wextra -pedantic), and debugging',
      'Control structures, iteration, modular decomposition, and pass-by-value semantics',
      'Pointers, memory addresses, arrays, strings, and heap management with malloc/free',
      'Structs, file I/O, and 18 automated self-checking laboratory exercises',
    ],
    tools: ['C11', 'Clang WebAssembly', 'Pointers & Memory', 'Unit Testing'],
    linkedResource: {
      label: 'C Primer Playground · UNAM 2027',
      url: 'https://fmsabisai.github.io/c-primer-playground/',
      note: 'Browser-native Clang 22 WebAssembly compiler with 18 self-checking exercises and offline support.',
    },
  },
  {
    id: 'computer-programming-2',
    code: 'CP-2',
    title: 'Computer Programming II',
    level: 'Engineering Core',
    semester: '2027 Academic Year · Programming II',
    summary:
      'Advances students into expressive algorithmic design, data structures, object-oriented architecture, and automated testing in Python — tailored for modern engineering workflows and AI-assisted development.',
    focusAreas: [
      'Pythonic data structures, functions, modules, and clean problem abstraction',
      'Object-oriented engineering design, automated test suites, and code verification',
      'Interactive notebook-driven scientific computing and engineering scripting',
      'Software engineering discipline, Git version control, and real-world project delivery',
    ],
    tools: ['Python', 'JupyterLite', 'Git & Testing', 'Brython / Web'],
    linkedResource: {
      label: 'Python Primer · UNAM 2027',
      url: 'https://fmsabisai.github.io/python-primer-unam/',
      note: 'Interactive browser Jupyter notebooks with runnable examples, self-checking exercises, and full PDF coursebooks.',
    },
  },
];

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'All',
  'UNAM Academic',
  'Engineering & AI',
  'Namibian Software',
  'Community & Web',
];

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'texforge',
    repoName: 'texforge',
    title: 'UNAM TeXForge — Open LaTeX Studio',
    category: 'UNAM Academic',
    year: '2026',
    language: 'TeX / TypeScript',
    featured: true,
    summary:
      'Unlimited, open-source Overleaf-style LaTeX studio built in UNAM Academic Press branding, running TeX Live 2026 directly in the browser via WebAssembly with Firebase sync and native Windows x64/ARM64 desktop apps.',
    challenge:
      'Engineering students and researchers regularly hit compilation timeouts, project caps, and costly subscriptions on hosted LaTeX platforms — especially on constrained campus bandwidth.',
    architecture:
      'Bundles a client-side WebAssembly build of TeX Live 2026 inside a three-pane resizable editor (file tree, code editor, live PDF preview) paired with Firebase project sync and Tauri desktop packaging.',
    impact:
      'Eliminates server queues, timeouts, and subscription fees while compiling theses, engineering reports, and research papers locally on student machines under an MIT license.',
    image: '/src/assets/images/project_texforge_studio_1797960798347.jpg',
    imageAlt: 'Workstation displaying a split-screen LaTeX technical manuscript and typeset engineering PDF',
    tags: ['TeX Live 2026', 'WebAssembly', 'React & TypeScript', 'Firebase'],
    githubUrl: 'https://github.com/fmsabisai/texforge',
    liveUrl: 'https://texforge-studio.web.app',
  },
  {
    id: 'c-primer-playground',
    repoName: 'c-primer-playground',
    title: 'C Primer Playground — UNAM 2027',
    category: 'UNAM Academic',
    year: '2027',
    language: 'JavaScript / C11',
    featured: true,
    summary:
      'Zero-install browser C compiler powered by Clang 22 in WebAssembly with strict academic flags (-std=c11 -Wall -Wextra -pedantic), 18 self-checking beginner exercises, and full offline PWA execution.',
    challenge:
      'First-year engineering students often lose the opening weeks of Computer Programming I troubleshooting local GCC/Clang toolchains across diverse personal laptops and lab machines.',
    architecture:
      'Compiles and executes C11 code entirely inside the student browser with sandboxed infinite-loop protection, automated test verification from Hello World through pointers and malloc, and one-time 27 MB offline caching.',
    impact:
      'Enables every UNAM student to compile real C code privately on day one — even without an active internet connection after the first load.',
    image: '/src/assets/images/project_programming_primers_1797960799552.jpg',
    imageAlt: 'Lecturer desk with laptop showing C and Python programming code next to a printed engineering course workbook',
    tags: ['C11', 'Clang WebAssembly', 'Offline PWA', 'Computer Programming I'],
    githubUrl: 'https://github.com/fmsabisai/c-primer-playground',
    liveUrl: 'https://fmsabisai.github.io/c-primer-playground/',
  },
  {
    id: 'unam-road-mapping-system',
    repoName: 'unam-road-mapping-system',
    title: 'UNAM National Road Condition Mapping System',
    category: 'Engineering & AI',
    year: '2026',
    language: 'Python',
    featured: true,
    summary:
      'End-to-end computer vision and embedded Raspberry Pi system for mapping Namibia’s national road network, detecting pavement anomalies, and publishing searchable GIS condition records.',
    challenge:
      'Manual road-surface inspections across Namibia’s vast highway network are slow and expensive, creating delays in preventative civil engineering maintenance.',
    architecture:
      'Structured across three modular engineering phases: Raspberry Pi field capture, workstation computer-vision road & anomaly detection, relational database ingestion, REST API, and interactive map UI.',
    impact:
      'Demonstrates low-cost embedded AI instrumentation for national infrastructure monitoring within the School of Engineering and the Built Environment.',
    image: '/src/assets/images/project_road_mapping_1797960797894.jpg',
    imageAlt: 'Raspberry Pi 4 computer vision camera module mounted on an engineering rig beside a Namibian GIS road network map',
    tags: ['Python', 'Computer Vision', 'Raspberry Pi', 'GIS & Mapping'],
    githubUrl: 'https://github.com/fmsabisai/unam-road-mapping-system',
  },
  {
    id: 'enongo-pos',
    repoName: 'enongo-pos',
    title: 'Enongo POS — Retail Till for Namibian Shops',
    category: 'Namibian Software',
    year: '2026',
    language: 'HTML / JavaScript',
    featured: true,
    summary:
      'Full-featured point-of-sale platform built for Namibian retail businesses — supporting barcode scanning, cash, card, eWallet, and EFT payments, live stock control, daily summaries, and Windows installers.',
    challenge:
      'Small and medium Namibian retailers need dependable checkout and inventory software that understands local payment flows (eWallet, EFT) and works reliably across web and Windows desktops.',
    architecture:
      'Combines an instant browser demo and cloud-synced Firebase datastore with a dedicated Windows desktop installer, role-based Admin/Cashier PIN login, and end-to-end automated test coverage.',
    impact:
      'Bridges university software engineering with tangible Namibian commerce, complete with sample shop onboarding and practical operator guides.',
    image: '/src/assets/images/project_enongo_pos_1797960799264.jpg',
    imageAlt: 'Modern tablet point-of-sale terminal with handheld barcode scanner and receipt printer on a wooden shop counter',
    tags: ['Firebase', 'Point of Sale', 'Windows Desktop', 'Namibian Commerce'],
    githubUrl: 'https://github.com/fmsabisai/enongo-pos',
    liveUrl: 'https://enongo-pos.web.app',
  },
  {
    id: 'python-primer-unam',
    repoName: 'python-primer-unam',
    title: 'Python Primer — UNAM 2027 Interactive Course',
    category: 'UNAM Academic',
    year: '2027',
    language: 'Jupyter Notebook / Python',
    featured: false,
    accentGlyph: 'PY',
    summary:
      'Complete introductory Python curriculum designed for a world with AI assistants — delivered as interactive browser JupyterLite notebooks alongside compiled full-course PDF textbooks and exercise workbooks.',
    challenge:
      'Beginner programming courses need interactive execution paired with readable reference material that teaches conceptual mastery rather than rote copying.',
    architecture:
      'Uses JupyterLite in-browser Python kernels with chapter-by-chapter self-checking notebooks plus an automated PDF publishing pipeline for offline study.',
    impact:
      'Serves UNAM Computer Programming II students and Namibian self-learners with zero software installation required.',
    tags: ['Python', 'JupyterLite', 'Curriculum Design', 'Computer Programming II'],
    githubUrl: 'https://github.com/fmsabisai/python-primer-unam',
    liveUrl: 'https://fmsabisai.github.io/python-primer-unam/',
  },
  {
    id: 'tetris-game',
    repoName: 'tetris-game',
    title: 'UNAM Tetris (Python in Browser via Brython)',
    category: 'UNAM Academic',
    year: '2026',
    language: 'Python',
    featured: false,
    accentGlyph: 'UI',
    summary:
      'Offline-installable Tetris-style puzzle game styled strictly to the UNAM Brand Style Guide (2023) in UNAM Red and Gold, written in Python via Brython with keyboard, touch, and USB gamepad support.',
    challenge:
      'Showing introductory Python students that clean architectural separation (game rules vs. rendering) can produce responsive, installable cross-device software.',
    architecture:
      'Separates pure game logic (rules.py) from browser rendering, audio, and Web Gamepad API handling (tetris.py) with service-worker offline caching.',
    impact:
      'Engages programming cohorts with a playable UNAM-branded demonstration of clean Python state machines and PWA packaging.',
    tags: ['Python', 'Brython', 'UNAM Brand Guide', 'Offline PWA'],
    githubUrl: 'https://github.com/fmsabisai/tetris-game',
    liveUrl: 'https://fmsabisai.github.io/tetris-game/',
  },
  {
    id: 'pinky-the-seller-pos',
    repoName: 'pinky-the-seller-pos',
    title: 'Pinky the Seller — Stock, Sales & Credit App',
    category: 'Namibian Software',
    year: '2026',
    language: 'JavaScript',
    featured: false,
    accentGlyph: 'PS',
    summary:
      'Lightweight mobile-first stock, sales, and customer credit ledger engineered for everyday Namibian micro-traders across phones, tablets, and Windows.',
    challenge:
      'Informal and small-scale sellers frequently track inventory and customer credit tabs on paper, leading to stock shrinkage and reconciliation errors.',
    architecture:
      'Responsive single-page web application hosted on GitHub Pages with touch-friendly ledger workflows and instant offline-friendly responsiveness.',
    impact:
      'Gives independent vendors clear daily visibility into sales, remaining inventory, and outstanding customer balances.',
    tags: ['JavaScript', 'Mobile Web', 'Retail Systems', 'Namibian Commerce'],
    githubUrl: 'https://github.com/fmsabisai/pinky-the-seller-pos',
    liveUrl: 'https://fmsabisai.github.io/pinky-the-seller-pos/',
  },
  {
    id: 'jeds-software-engineering',
    repoName: 'jeds-software-emgineering-25',
    title: 'JEDS Campus Software Engineering & Test Labs',
    category: 'UNAM Academic',
    year: '2025–2026',
    language: 'Python / HTML',
    featured: false,
    accentGlyph: 'SE',
    summary:
      'Coursework, automated testing exercises (booking.py & unit tests), and interactive web test-lab utilities supporting engineering cohorts at UNAM’s Eng. José Eduardo dos Santos Campus.',
    challenge:
      'Reinforcing test-driven engineering habits and practical software verification within undergraduate engineering labs.',
    architecture:
      'Combines clean Python unit-tested classroom repositories with lightweight browser-hosted JEDS test-lab web modules.',
    impact:
      'Establishes repeatable laboratory practices for JEDS Campus engineering students.',
    tags: ['Python', 'Unit Testing', 'Software Engineering', 'JEDS Campus'],
    githubUrl: 'https://github.com/fmsabisai/jeds-software-emgineering-25',
  },
  {
    id: 'community-heritage-apps',
    repoName: 'okalyashanu-family-tree',
    title: 'Okalyashanu & Aatundu Family Networks (PWA + Android)',
    category: 'Community & Web',
    year: '2026',
    language: 'Python / Firebase',
    featured: false,
    accentGlyph: 'FT',
    summary:
      'Interactive Namibian family genealogy networks built as Firebase-backed Progressive Web Apps and Android packages, alongside Oshakati ELCIN Online and Ideal Prime Automotive.',
    challenge:
      'Preserving extended family histories and serving regional northern Namibian community organizations with accessible mobile-first digital platforms.',
    architecture:
      'Firebase real-time graph persistence, installable PWA shells, and streamlined Android distribution builds for low-bandwidth devices.',
    impact:
      'Brings durable genealogy archiving and local community web utilities directly to families and congregations in northern Namibia.',
    tags: ['Firebase', 'PWA & Android', 'Python', 'Community Tech'],
    githubUrl: 'https://github.com/fmsabisai/okalyashanu-family-tree',
    liveUrl: 'https://okalyashanu-family-tree.web.app',
  },
];

export const ALL_GITHUB_REPOS_INDEX = [
  { name: 'ideal-prime-automotive', desc: 'Car advertising platform for Namibia', lang: 'JavaScript', year: '2026', url: 'https://github.com/fmsabisai/ideal-prime-automotive' },
  { name: 'enongo-pos', desc: 'Point-of-sale till & desktop app for Namibian shops', lang: 'HTML', year: '2026', url: 'https://github.com/fmsabisai/enongo-pos', live: 'https://enongo-pos.web.app' },
  { name: 'texforge', desc: 'UNAM unlimited open Overleaf-style LaTeX studio (TeX Live 2026)', lang: 'TeX', year: '2026', url: 'https://github.com/fmsabisai/texforge', live: 'https://texforge-studio.web.app' },
  { name: 'oshakati-elcin-app', desc: 'Android distribution hub for Oshakati ELCIN Online', lang: 'Android', year: '2026', url: 'https://github.com/fmsabisai/oshakati-elcin-app' },
  { name: 'aatundu-family-tree', desc: 'Aatundu zebra family tree and network (PWA + Android)', lang: 'Python', year: '2026', url: 'https://github.com/fmsabisai/aatundu-family-tree' },
  { name: 'okalyashanu-family-tree', desc: 'Interactive Okalyashanu family tree — Firebase + PWA', lang: 'Python', year: '2026', url: 'https://github.com/fmsabisai/okalyashanu-family-tree', live: 'https://okalyashanu-family-tree.web.app' },
  { name: 'python-primer-unam', desc: 'Python Primer UNAM 2027 browser JupyterLite course', lang: 'Jupyter', year: '2026', url: 'https://github.com/fmsabisai/python-primer-unam', live: 'https://fmsabisai.github.io/python-primer-unam/' },
  { name: 'c-primer-playground', desc: 'Browser C11 compiler (Clang 22 WASM) with 18 exercises', lang: 'JavaScript', year: '2026', url: 'https://github.com/fmsabisai/c-primer-playground', live: 'https://fmsabisai.github.io/c-primer-playground/' },
  { name: 'tetris-game', desc: 'UNAM-branded Tetris written in Python (Brython PWA)', lang: 'Python', year: '2026', url: 'https://github.com/fmsabisai/tetris-game', live: 'https://fmsabisai.github.io/tetris-game/' },
  { name: 'pinky-the-seller-pos', desc: 'Stock, sales, and credit app for phones, tablets & Windows', lang: 'JavaScript', year: '2026', url: 'https://github.com/fmsabisai/pinky-the-seller-pos', live: 'https://fmsabisai.github.io/pinky-the-seller-pos/' },
  { name: 'snake-game', desc: 'Classic Python Snake educational programming exercise', lang: 'Python', year: '2026', url: 'https://github.com/fmsabisai/snake-game' },
  { name: 'jedstestlabs', desc: 'Web laboratory utilities for JEDS Engineering Campus', lang: 'HTML', year: '2026', url: 'https://github.com/fmsabisai/jedstestlabs' },
  { name: 'unam-road-mapping-system', desc: 'National road condition mapping with CV on Raspberry Pi', lang: 'Python', year: '2026', url: 'https://github.com/fmsabisai/unam-road-mapping-system' },
  { name: 'jeds-software-emgineering-25', desc: 'Software Engineering coursework & unit tests at JEDS Campus', lang: 'Python', year: '2025', url: 'https://github.com/fmsabisai/jeds-software-emgineering-25' },
];

export const RESEARCH_AREAS: ResearchArea[] = [
  {
    id: 'parallel-ai',
    index: '01',
    title: 'Parallel Computing & OpenMP-Trained AI Models',
    summary:
      'Exploring shared-memory parallelization with OpenMP and computationally efficient machine learning models for engineering classification and detection workloads.',
    keywords: ['Parallel Computing', 'OpenMP', 'Machine Learning', 'Systems Performance'],
  },
  {
    id: 'computer-vision-infra',
    index: '02',
    title: 'Embedded Computer Vision for Infrastructure',
    summary:
      'Designing low-cost Raspberry Pi edge-vision rigs and GIS retrieval pipelines to automate national road condition assessment across Namibia.',
    keywords: ['Computer Vision', 'Raspberry Pi', 'GIS Mapping', 'Anomaly Detection'],
  },
  {
    id: 'sdn-architecture',
    index: '03',
    title: 'Software-Defined Networks & Computer Architecture',
    summary:
      'Investigating programmable network control planes (SDN / OpenFlow) alongside foundational Von Neumann computer architecture pedagogy.',
    keywords: ['Software-Defined Networks', 'OpenFlow', 'Von Neumann Architecture', 'Networks'],
  },
  {
    id: 'open-edtech',
    index: '04',
    title: 'Browser-Native Engineering Education Tooling',
    summary:
      'Building offline-capable WebAssembly compilers (Clang 22, TeX Live 2026) and JupyterLite workbooks so every university student can code and publish without infrastructure barriers.',
    keywords: ['WebAssembly', 'TeX Live', 'JupyterLite', 'Engineering Pedagogy'],
  },
];

export const ACADEMIC_TIMELINE: AcademicMilestone[] = [
  {
    id: 'unam-lecturer',
    period: '2027 Academic Year',
    role: 'Lecturer — Computing & Computer Programming',
    institution: 'University of Namibia (UNAM)',
    location: 'School of Engineering & the Built Environment · JEDS Campus, Ongwediva',
    summary:
      'Lecturing undergraduate engineering cohorts within the Faculty of Agriculture, Engineering and Natural Sciences across Digital Literacy, Computing Fundamentals, Computer Programming I, and Computer Programming II.',
    highlights: [
      'Authored the open UNAM 2027 C Primer (Clang WebAssembly) and Python Primer (JupyterLite) curricula for zero-setup laboratory learning.',
      'Built UNAM TeXForge to give students and faculty unlimited browser-native LaTeX typesetting for engineering reports and theses.',
      'Guides student engineering projects in software engineering, automated testing, and embedded Raspberry Pi road-condition monitoring.',
    ],
    skills: ['C11', 'Python', 'WebAssembly', 'TeX Live 2026', 'Computer Architecture'],
    relatedProjectId: 'texforge',
  },
  {
    id: 'unam-research-engineering',
    period: 'Academic & Research',
    role: 'Engineering Researcher & Systems Educator',
    institution: 'University of Namibia — Engineering & Computing',
    location: 'Namibia',
    summary:
      'Conducted engineering research and academic instruction bridging computer architecture, parallel computing, software-defined networking, and applied machine learning.',
    highlights: [
      'Earned Master of Engineering (M.Eng.), focusing on computational engineering systems and applied computing.',
      'Published instructional resources on Von Neumann computer architecture and UNAM academic conference submission workflows.',
      'Contributes applied engineering software for Namibian commerce, transport infrastructure, and northern Namibian communities.',
    ],
    skills: ['Parallel Computing', 'OpenMP', 'Software-Defined Networks', 'Computer Vision', 'Firebase'],
    relatedProjectId: 'unam-road-mapping-system',
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    group: 'Programming & Compilers',
    description: 'Core languages and toolchains taught and engineered across UNAM modules.',
    items: ['C11', 'Python', 'JavaScript', 'TypeScript', 'Clang WebAssembly', 'JupyterLite'],
  },
  {
    group: 'Systems, AI & Engineering',
    description: 'Research and infrastructure domains across hardware, networks, and vision.',
    items: ['Computer Architecture', 'Parallel Computing', 'OpenMP', 'Computer Vision', 'Raspberry Pi', 'Software-Defined Networks'],
  },
  {
    group: 'Academic Publishing & Web',
    description: 'Production software platforms for university cohorts and Namibian businesses.',
    items: ['TeX Live 2026', 'Firebase', 'Offline PWA', 'React & TypeScript', 'Git & Testing', 'Brython'],
  },
];
