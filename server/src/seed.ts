export type ContentKind = "division" | "project" | "event" | "alumni" | "achievement";
export type ContentStatus = "draft" | "published";

export interface ContentItem {
  id: number;
  kind: ContentKind;
  title: string;
  subtitle: string;
  body: string;
  meta: string;
  location: string;
  linkUrl: string;
  imageUrl: string | null;
  status: ContentStatus;
  visible: boolean;
  sample: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface PartnerInquiry {
  id: number;
  name: string;
  company: string;
  email: string;
  interest: string;
  message: string;
  createdAt: string;
}

export type SeedItem = Omit<ContentItem, "id" | "imageUrl" | "sortOrder" | "updatedAt"> & {
  imageKey?: string | null;
};

/**
 * Verified CSEC ASTU seed content sourced from the club's public channels
 * (LinkedIn, Telegram, GitHub, ASTU site). Zero invented alumni names:
 * alumni cards stay explicitly marked `sample: true` until real permissioned
 * profiles are added from the Officer Admin.
 */
export const VERIFIED_SEED: SeedItem[] = [
  {
    kind: "division",
    title: "Competitive Programming",
    subtitle: "Algorithms and contest engineering",
    body: "Prepares teams for ETCPC, Ethiopia's ICPC pathway contest hosted at ASTU, and onward to ACPC and the ICPC World Finals. Weekly problem-solving drills turn first-year students into contest finalists.",
    meta: "ETCPC -> ACPC -> ICPC",
    location: "ASTU, Adama",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "division",
    title: "Development",
    subtitle: "Full-stack web, mobile, and systems",
    body: "Runs hands-on engineering bootcamps, code reviews, and production builds for real users on campus, including the centralized ASTU Colleges Portal.",
    meta: "Web · Mobile · Systems",
    location: "ASTU, Adama",
    linkUrl: "https://colleges.astu.edu.et/",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "division",
    title: "Cybersecurity",
    subtitle: "Defensive engineering and CTFs",
    body: "Covers web security, binary analysis, reconnaissance, and incident response in controlled lab environments, competing nationally in Capture-The-Flag tournaments.",
    meta: "CTF · Red / Blue",
    location: "ASTU, Adama",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "division",
    title: "Data Science",
    subtitle: "Machine learning and applied AI",
    body: "Teaches statistics, SQL, model evaluation, and applied deep learning through peer-led sessions and project sprints.",
    meta: "ML · Applied AI",
    location: "ASTU, Adama",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "division",
    title: "Social Media",
    subtitle: "Design, editorial, and video",
    body: "Documents the club's engineering work, Sunday Tech Talks, and national contests for students and tech companies across Ethiopia.",
    meta: "Content · Design · Video",
    location: "ASTU, Adama",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "division",
    title: "Blockchain Team",
    subtitle: "Distributed systems and Web3",
    body: "A focused track exploring consensus, smart contracts, and practical decentralized applications through study circles and demos.",
    meta: "Web3 · Smart Contracts",
    location: "ASTU, Adama",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "project",
    title: "ASTU Colleges Portal",
    subtitle: "colleges.astu.edu.et",
    body: "Centralized university portal uniting ASTU academic colleges, departments, programs, announcements, and staff workflows into one gateway — engineered by CSEC ASTU members and live in production.",
    meta: "Live in production",
    location: "Adama Science and Technology University",
    linkUrl: "https://colleges.astu.edu.et/",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "project",
    title: "CTFD-ASTU & Competition Tooling",
    subtitle: "github.com/CSEC-ASTU",
    body: "Open-source capture-the-flag infrastructure, contest scoring tools (HackScore-AI), and the club's internal portal codebase maintained openly on GitHub.",
    meta: "Open source",
    location: "GitHub",
    linkUrl: "https://github.com/CSEC-ASTU",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "project",
    title: "Meri_AI, CampusFix & Qesem AI",
    subtitle: "Student-built campus utilities",
    body: "Practical tools built inside club divisions: campus navigation (Meri_AI), facility issue reporting (CampusFix), and an AI study assistant (Qesem AI).",
    meta: "Open source",
    location: "ASTU, Adama",
    linkUrl: "https://github.com/CSEC-ASTU",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "achievement",
    title: "Host of ETCPC",
    subtitle: "Ethiopia's ICPC pathway contest",
    body: "CSEC ASTU hosts the Ethiopian Collegiate Programming Contest in Adama. In the 11th edition, ASTU's team P-Solvers recorded first-to-solve honors on problems J and K.",
    meta: "11th edition · Oct 2026",
    location: "ASTU, Adama",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "achievement",
    title: "3rd Place, Ethio telecom CTF",
    subtitle: "Cyber Security Awareness Month 2026",
    body: "Ammar Sabit, Lina R, and Sirajudin Seid placed third nationally in the Ethio telecom CTF Hacking Competition, earning a 400,000 ETB award.",
    meta: "400,000 ETB prize",
    location: "Ethiopia",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "achievement",
    title: "ICPC World Finals & ACPC Pipeline",
    subtitle: "Verified competitive record",
    body: "Club teams have advanced through ETCPC and ACPC to the ICPC World Finals — Team Andalus represented Ethiopia for the first time in Dhaka 2021 alongside two ECPC gold medals.",
    meta: "Dhaka 2021 · First in Ethiopia",
    location: "International",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "achievement",
    title: "12 Years, 500+ Engineers",
    subtitle: "Sustained engineering pipeline",
    body: "With 140+ active members in its 12th year and more than 500 alumni trained since founding, senior cohorts mentor incoming classes every academic year.",
    meta: "140+ active · 500+ alumni",
    location: "Adama, Ethiopia",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "event",
    title: "Sunday Tech Talks",
    subtitle: "Weekly division-led technical sessions",
    body: "Open campus sessions covering systems engineering, AI, cybersecurity, and web architecture where members present real projects and lessons learned.",
    meta: "Weekly · Ongoing",
    location: "ASTU campus",
    linkUrl: "https://t.me/CSEC_ASTU",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "event",
    title: "Freshman Seminars & Division Bootcamps",
    subtitle: "Structured onboarding track",
    body: "Semester-long hands-on training in Frontend, Backend, Data Science, Competitive Programming, and Security culminating in live demo days and project reviews.",
    meta: "Seasonal · Upcoming",
    location: "ASTU labs",
    linkUrl: "https://t.me/CSEC_ASTU",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "event",
    title: "11th ETCPC 2026",
    subtitle: "Ethiopian Collegiate Programming Contest",
    body: "National ICPC pathway contest hosted by CSEC ASTU at Adama Science and Technology University, welcoming university teams of three from across Ethiopia.",
    meta: "Oct 8-9, 2026 · Past",
    location: "ASTU, Adama",
    linkUrl: "https://photos.app.goo.gl/bDRBtLDqAEuCgYvT8",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "event",
    title: "CSEC HackFest × Chapa",
    subtitle: "Industry-sponsored hackathon",
    body: "Multi-day build sprint hosted with Chapa where student teams shipped working fintech and campus prototypes under real judging criteria.",
    meta: "Hackathon · Past",
    location: "ASTU, Adama",
    linkUrl: "https://t.me/CSEC_ASTU",
    status: "published",
    visible: true,
    sample: false,
  },
  {
    kind: "alumni",
    title: "Alumni slot — Software Engineer",
    subtitle: "Role · Company (with consent)",
    body: "Sample entry. Real alumni profiles are published here directly from the Officer Admin once each graduate approves their photo and details.",
    meta: "Sample",
    location: "",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: true,
  },
  {
    kind: "alumni",
    title: "Alumni slot — Security / ML Engineer",
    subtitle: "Role · Company (with consent)",
    body: "Sample entry. Officers can add a portrait, career summary, graduation cohort, and LinkedIn URL in under a minute.",
    meta: "Sample",
    location: "",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: true,
  },
  {
    kind: "alumni",
    title: "Alumni slot — Founder / Tech Lead",
    subtitle: "Role · Company (with consent)",
    body: "Sample entry. Representing 500+ graduates across Ethiopia's engineering ecosystem without publishing unapproved personal data.",
    meta: "Sample",
    location: "",
    linkUrl: "",
    status: "published",
    visible: true,
    sample: true,
  },
];
