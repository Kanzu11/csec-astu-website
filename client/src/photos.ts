// Real club photographs, material scans, verified record, and 12-year timeline.
//
// Photos are the club's own, compressed to WebP and served directly from this
// repository (never hotlinked).

import groupLg from "./assets/photo-group.webp";
import groupSm from "./assets/photo-group-sm.webp";
import etcpcLg from "./assets/photo-etcpc.webp";
import etcpcSm from "./assets/photo-etcpc-sm.webp";
import sessionLg from "./assets/photo-session.webp";
import sessionSm from "./assets/photo-session-sm.webp";
import collageLg from "./assets/photo-collage.webp";
import collageSm from "./assets/photo-collage-sm.webp";
import hackfestLg from "./assets/photo-hackfest.webp";
import hackfestSm from "./assets/photo-hackfest-sm.webp";
import mukeremLg from "./assets/photo-mukerem.webp";
import mukeremSm from "./assets/photo-mukerem-sm.webp";
import texOak from "./assets/tex-oak.webp";
import texFabric from "./assets/tex-fabric.webp";
import texAbs from "./assets/tex-abs.webp";

export interface ClubPhoto {
  id: string;
  src: string;
  srcSm: string;
  alt: string;
  caption: string;
  detail: string;
  sourceLabel: string;
  sourceUrl: string;
  focusY?: number;
}

export const CLUB_PHOTOS: ClubPhoto[] = [
  {
    id: "group",
    src: groupLg,
    srcSm: groupSm,
    alt: "CSEC ASTU members posing together for a group photo with balloons",
    caption: "The club, together",
    detail: "140+ active members in our 12th year at Adama Science and Technology University.",
    sourceLabel: "CSEC ASTU archive",
    sourceUrl: "https://csec-astu.netlify.app/img3.jpg",
  },
  {
    id: "etcpc",
    src: etcpcLg,
    srcSm: etcpcSm,
    alt: "ETCPC contest hall at ASTU with teams at computers, balloons and a trophy",
    caption: "ETCPC, hosted at ASTU",
    detail: "Ethiopia's ICPC pathway contest, presented and hosted by CSEC ASTU in Adama.",
    sourceLabel: "ASTU university site",
    sourceUrl:
      "https://www.astu.edu.et/Colleges/CoANS/images/sampledata/fruitshop/icpc.jpg",
  },
  {
    id: "session",
    src: sessionLg,
    srcSm: sessionSm,
    alt: "A member presenting to a seated circle of club members during a session",
    caption: "Peer-led engineering sessions",
    detail: "Weekly division sessions and talks where seniors train the next cohort.",
    sourceLabel: "CSEC ASTU archive",
    sourceUrl: "https://csec-astu.netlify.app/fun3.jpg",
  },
  {
    id: "collage",
    src: collageLg,
    srcSm: collageSm,
    alt: "Collage of club community events and group sessions",
    caption: "Workshops, talks & game nights",
    detail: "Events that keep 140+ students collaborating across four years.",
    sourceLabel: "CSEC ASTU archive",
    sourceUrl: "https://csec-astu.netlify.app/fun1.jpg",
  },
  {
    id: "hackfest",
    src: hackfestLg,
    srcSm: hackfestSm,
    alt: "HackFest award moment in front of a CSEC ASTU and Chapa banner",
    caption: "HackFest × Chapa",
    detail: "Award moment at HackFest alongside Chapa.",
    sourceLabel: "CSEC ASTU archive",
    sourceUrl: "https://csec-astu.netlify.app/img1.jpg",
  },
  {
    id: "mukerem",
    src: mukeremLg,
    srcSm: mukeremSm,
    alt: "Portrait of Mukerem Ali in a blue suit",
    caption: "Mukerem Ali · ICPC World Finalist",
    detail:
      "Team Andalus, Dhaka 2021 — first Ethiopian team at the ICPC World Finals. AI/ML Engineer at Turing.",
    sourceLabel: "Seleda team page",
    sourceUrl: "https://seleda.et/static/teams/mukerem.jpg",
    focusY: 0.16,
  },
];

/** Material scans for the 3D desk: oak wood, woven desk-mat fabric, matte ABS. */
export const MATERIAL_TEXTURES = { oak: texOak, fabric: texFabric, abs: texAbs };

/** Which club photo the monitor and primary desk print display per chapter. */
export const CHAPTER_PHOTO = [0, 1, 2, 3, 4]; // CSEC, ETCPC, BUILD, EVENTS, ASTU
/** Secondary desk print trailing one chapter behind. */
export const CHAPTER_PHOTO_B = [4, 5, 4, 0, 5];

export const ETCPC_GALLERY_URL = "https://photos.app.goo.gl/bDRBtLDqAEuCgYvT8";

export interface TimelineEntry {
  year: string;
  tag: string;
  title: string;
  summary: string;
  metric: string;
}

export const CLUB_TIMELINE: TimelineEntry[] = [
  {
    year: "2015",
    tag: "Origin",
    title: "CSEC ASTU founded in Adama",
    summary:
      "Established under the Department of Computer Science & Engineering at ASTU to build hands-on engineering habits beyond lecture halls.",
    metric: "Year 01",
  },
  {
    year: "2019",
    tag: "Structure",
    title: "Multi-division training model established",
    summary:
      "Organized into dedicated tracks for Competitive Programming, Development, Cybersecurity, Data Science, and Social Media with weekly peer mentorship.",
    metric: "5 divisions + Web3",
  },
  {
    year: "2021",
    tag: "Global Stage",
    title: "First Ethiopian team at ICPC World Finals",
    summary:
      "Team Andalus (Mukerem Ali, Amir Kheiru, and Mustefa Kamil) reached the ICPC World Finals in Dhaka alongside two ECPC gold medals.",
    metric: "Dhaka 2021",
  },
  {
    year: "2024",
    tag: "Production",
    title: "ASTU Colleges Portal shipped to campus",
    summary:
      "Development Division engineers built and launched colleges.astu.edu.et — unifying academic colleges, programs, news, and staff workflows.",
    metric: "colleges.astu.edu.et",
  },
  {
    year: "2026",
    tag: "National Record",
    title: "11th ETCPC host & 3rd place Ethio telecom CTF",
    summary:
      "Hosted the 11th Ethiopian Collegiate Programming Contest (ASTU P-Solvers first to solve J & K) and took 3rd nationally at Ethio telecom CTF.",
    metric: "400,000 ETB CTF prize",
  },
  {
    year: "2027",
    tag: "Today",
    title: "12th year · 140+ active engineers",
    summary:
      "Over 500 engineers trained across 12 years, partnering with Ethiopian and global technology teams on internships, hackathons, and bootcamps.",
    metric: "500+ alumni pipeline",
  },
];

export interface RecordEntry {
  title: string;
  meta: string;
  body: string;
  source: string;
}

export const VERIFIED_RECORD: RecordEntry[] = [
  {
    title: "3rd place, Ethio telecom CTF",
    meta: "Cyber Security Awareness Month 2026 · 400,000 ETB",
    body: "Ammar Sabit, Lina R, and Sirajudin Seid placed third nationally in the Ethio telecom CTF Hacking Competition, winning a 400,000 ETB prize.",
    source: "CSEC ASTU LinkedIn",
  },
  {
    title: "Host of ETCPC",
    meta: "Ethiopia's ICPC pathway · 11th edition, ASTU 2026",
    body: "CSEC ASTU presents and hosts the Ethiopian Collegiate Programming Contest. At the 11th ETCPC, ASTU's team P-Solvers were first to solve problems J and K.",
    source: "ETCPC Telegram",
  },
  {
    title: "CPD Cup 2017 E.C. winners",
    meta: "Internal competitive programming cup",
    body: "deQemers, Null_pointers, and Magi topped the CPD Cup 2017 E.C. scoreboard across semester-long problem sets.",
    source: "CSEC ASTU Telegram",
  },
  {
    title: "Bootcamp & portal winners",
    meta: "Data Science · Frontend · Portal Project",
    body: "Data Science and Frontend bootcamp cohorts plus Thanatos-Coders winning the Portal Project — training that concludes in deployed software.",
    source: "CSEC ASTU Telegram",
  },
];

export interface GithubProject {
  name: string;
  body: string;
}

export const GITHUB_PROJECTS: GithubProject[] = [
  { name: "Meri_AI", body: "Campus navigation assistant for ASTU." },
  { name: "CampusFix", body: "Reporting and tracking campus facility issues." },
  { name: "Qesem AI", body: "AI study assistant built by club members." },
  { name: "HackScore-AI", body: "AI-assisted hackathon scoring workflow." },
  { name: "CTFD-ASTU", body: "Capture-the-flag platform for ASTU competitions." },
  { name: "csecportal", body: "The club's internal management portal." },
];

export const GITHUB_ORG_URL = "https://github.com/CSEC-ASTU";

export const ALUMNI_SPOTLIGHT = {
  name: "Mukerem Ali",
  role: "ICPC World Finalist · Team Andalus (Dhaka 2021) · AI/ML Engineer, Turing",
  body: "CSEC ASTU alumnus and mentor. With Team Andalus he reached the ICPC World Finals in Dhaka in 2021 — the first Ethiopian team to do so — and is a two-time ECPC gold medalist. He co-founded Toptech IT, authored ethiocalendar, and researches Geez digit recognition.",
  teammates:
    "Teammates Amir Kheiru and Mustefa Kamil also competed as 2021 ICPC World Finalists.",
  photoIndex: 5,
};
