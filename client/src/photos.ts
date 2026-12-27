// Real club photographs + verified record.
//
// Photos are the club's own, taken from its previous public site
// (csec-astu.netlify.app) and the ASTU university site, compressed to
// WebP and owned by this artifact (never hotlinked). The club should
// confirm permission from the people pictured before go-live, per the
// challenge brief's rights rule. Achievements/projects below are the
// verified set from the club's LinkedIn / Telegram / GitHub, nothing
// embellished, sources named beside each entry.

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
  /** Vertical focal point 0..1 for cover crops (portraits keep faces). */
  focusY?: number;
}

export const CLUB_PHOTOS: ClubPhoto[] = [
  {
    id: "group",
    src: groupLg,
    srcSm: groupSm,
    alt: "CSEC ASTU members posing together for a group photo with balloons",
    caption: "The club, together",
    detail: "140+ active members, one community, a CSEC ASTU shirt in the front row.",
    sourceLabel: "Club's previous site",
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
    caption: "Sessions that teach",
    detail: "Members teach what they are learning, weekly division sessions and talks.",
    sourceLabel: "Club's previous site",
    sourceUrl: "https://csec-astu.netlify.app/fun3.jpg",
  },
  {
    id: "collage",
    src: collageLg,
    srcSm: collageSm,
    alt: "Collage of club community events and group sessions",
    caption: "Community is infrastructure",
    detail: "Game nights, seminars and circles, the reason people stay for four years.",
    sourceLabel: "Club's previous site",
    sourceUrl: "https://csec-astu.netlify.app/fun1.jpg",
  },
  {
    id: "hackfest",
    src: hackfestLg,
    srcSm: hackfestSm,
    alt: "HackFest award moment in front of a CSEC ASTU and Chapa banner",
    caption: "HackFest with Chapa",
    detail: "An award moment at HackFest, in front of the CSEC ASTU × Chapa banner.",
    sourceLabel: "Club's previous site",
    sourceUrl: "https://csec-astu.netlify.app/img1.jpg",
  },
  {
    id: "mukerem",
    src: mukeremLg,
    srcSm: mukeremSm,
    alt: "Portrait of Mukerem Ali in a blue suit",
    caption: "Mukerem Ali, ICPC World Finalist",
    detail:
      "Team Andalus, Dhaka 2021, the first Ethiopian team at the ICPC World Finals. AI/ML Engineer at Turing.",
    sourceLabel: "Seleda team page",
    sourceUrl: "https://seleda.et/static/teams/mukerem.jpg",
    focusY: 0.16,
  },
];

/** The room is now modelled in the 3D scene itself, so there are no
 *  flat photographic plates behind the desk. Kept as an empty list so
 *  older call sites stay valid. */
export const ROOM_PLATES: Array<{ src: string; srcSm: string; label: string }> = [];

/** Photographic material scans for the desk foreground: oak wood,
 *  woven desk-mat fabric, matte ABS plastic. Original generated
 *  scans, compressed and owned by the artifact, used as PBR colour
 *  and bump maps so the foreground reads photographed, not painted. */
export const MATERIAL_TEXTURES = { oak: texOak, fabric: texFabric, abs: texAbs };

/** Which photo the desk + monitor show in each scroll chapter. */
export const CHAPTER_PHOTO = [0, 1, 2, 3, 4]; // CSEC, ETCPC, BUILD, EVENTS, ASTU
/** The second desk print trails one chapter behind, a small archive. */
export const CHAPTER_PHOTO_B = [4, 5, 4, 0, 5]; // Mukerem portrait print in ETCPC + ASTU chapters

export const ETCPC_GALLERY_URL = "https://photos.app.goo.gl/bDRBtLDqAEuCgYvT8";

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
    body: "Ammar Sabit, Lina R and Sirajudin Seid took third place in the Ethio telecom CTF Hacking Competition, winning a 400,000 ETB prize.",
    source: "CSEC ASTU on LinkedIn",
  },
  {
    title: "Hosts of ETCPC",
    meta: "Ethiopia's ICPC pathway · 11th edition, ASTU 2026",
    body: "CSEC ASTU presents and hosts the Ethiopian Collegiate Programming Contest. At the 11th ETCPC, ASTU's team P-Solvers were first to solve problems J and K.",
    source: "ETCPC on Telegram",
  },
  {
    title: "CPD Cup 2017 E.C. winners",
    meta: "Internal competitive programming cup",
    body: "deQemers, Null_pointers and Magi took the CPD Cup 2017 E.C., the club's own scoreboard, season after season.",
    source: "CSEC ASTU on Telegram",
  },
  {
    title: "Bootcamp & portal winners",
    meta: "Data Science · Frontend · Portal Project",
    body: "Data Science and Frontend bootcamp winners, and Thanatos-Coders winning the Portal Project, training that ends in shipped work.",
    source: "CSEC ASTU on Telegram",
  },
];

export interface GithubProject {
  name: string;
  body: string;
}

export const GITHUB_PROJECTS: GithubProject[] = [
  { name: "Meri_AI", body: "Campus navigation assistant for ASTU." },
  { name: "CampusFix", body: "Reporting and fixing campus issues." },
  { name: "Qesem AI", body: "AI study assistant built by club members." },
  { name: "HackScore-AI", body: "AI-assisted hackathon scoring." },
  { name: "CTFD-ASTU", body: "Capture-the-flag platform for ASTU competitions." },
  { name: "csecportal", body: "The club's own portal project." },
];

export const GITHUB_ORG_URL = "https://github.com/CSEC-ASTU";

/** Alumni spotlight, verified via Seleda team page + ETCPC Telegram.
 *  PERMISSION: the brief requires alumni permission before go-live;
 *  confirm with Mukerem, and remove this card + desk print if he
 *  declines (one-line: delete the spotlight section in Pages.tsx and
 *  set CHAPTER_PHOTO_B entries 5 -> 1). */
export const ALUMNI_SPOTLIGHT = {
  name: "Mukerem Ali",
  role: "ICPC World Finalist, Team Andalus (Dhaka) \u00b7 AI/ML Engineer, Turing",
  body: "CSEC ASTU alumnus and mentor. With Team Andalus he reached the ICPC World Finals in Dhaka in 2021, the first Ethiopian team to do so, and is a two-time ECPC gold medalist. He co-founded Toptech IT, authored ethiocalendar, and researches Geez digit recognition.",
  teammates:
    "Teammates Amir Kheiru and Mustefa Kamil are also ICPC World Finalists 2021 (Seleda team page).",
  photoIndex: 5,
};
