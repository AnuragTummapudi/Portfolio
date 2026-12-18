import type { StaticImageData } from "next/image";
import oetImg from "../../public/projects/oet.webp";
import ptescoreImg from "../../public/projects/ptescore.webp";
import indusImg from "../../public/projects/indus.webp";
import marqueeImg from "../../public/projects/marquee.webp";
import labImg from "../../public/projects/lab.webp";
import localflowImg from "../../public/projects/localflow.webp";
import iplauctionImg from "../../public/projects/iplauction.webp";
import nmmsAcademyImg from "../../public/projects/nmms-academy.webp";
import ariImg from "../../public/projects/ari.webp";
import kinImg from "../../public/projects/kin.webp";
import quietImg from "../../public/projects/quiet.webp";
import commoncreditImg from "../../public/projects/commoncredit.webp";
import aisleImg from "../../public/projects/aisle.webp";
import enswapImg from "../../public/projects/enswap.webp";
import rescu3Img from "../../public/projects/rescu3.webp";
import hacksrmImg from "../../public/photos/hacksrm.webp";
import iiscImg from "../../public/photos/iisc.webp";
import ethMumbaiImg from "../../public/photos/eth-mumbai.webp";
import codefusionImg from "../../public/photos/codefusion.webp";
import blueprintImg from "../../public/photos/blueprint.webp";
import zeroJamImg from "../../public/photos/zero-jam.webp";
import ethDelhiImg from "../../public/photos/eth-delhi.webp";
import omnitrixImg from "../../public/photos/omnitrix.webp";
import pushToProdImg from "../../public/photos/push-to-prod.webp";
import induslabsImg from "../../public/logos/induslabs.png";

export const githubUsername = "AnuragTummapudi";
export const email = "anuragtummapudi@gmail.com";
export const github = `https://github.com/${githubUsername}`;
export const linkedin = "https://linkedin.com/in/anuragtummapudi";
export const users = "42K+";
export const placements = 7;

export type Site = {
  title: string;
  href: string;
  src: StaticImageData;
};

export const sites = {
  oet: {
    title: "OET Pulse",
    href: "https://app.oetpulse.com/",
    src: oetImg,
  },
  pte: {
    title: "PTEScore Max",
    href: "https://ptescoremax.com/",
    src: ptescoreImg,
  },
  indus: {
    title: "IndusLabs AI",
    href: "https://induslabs.io/",
    src: indusImg,
  },
  marquee: {
    title: "Marquee Placements",
    href: "https://www.marqueeplacements.com/",
    src: marqueeImg,
  },
  lab: {
    title: "Next Tech Lab",
    href: "https://www.srmap.edu.in/next-tech-lab/",
    src: labImg,
  },
  localflow: {
    title: "LocalFlow",
    href: "https://www.localflow.in/",
    src: localflowImg,
  },
  ipl: {
    title: "IPLAuction.fun",
    href: "https://www.iplauction.fun/",
    src: iplauctionImg,
  },
  nmms: {
    title: "NMMS Academy",
    href: "https://www.nmmsacademy.in/",
    src: nmmsAcademyImg,
  },
  ari: {
    title: "Ari",
    href: `${github}/Ari`,
    src: ariImg,
  },
  kin: {
    title: "Kin",
    href: "https://kin.asrithtanniru.dev/",
    src: kinImg,
  },
  quiet: {
    title: "Quiet Protocol",
    href: `${github}/Quite-Protocol`,
    src: quietImg,
  },
  commoncredit: {
    title: "Common",
    href: "https://commoncredit.vercel.app/",
    src: commoncreditImg,
  },
  aisle: {
    title: "Aisle",
    href: `${github}/Aisle`,
    src: aisleImg,
  },
  enswap: {
    title: "ENSwap",
    href: `${github}/ENSwap-Identity`,
    src: enswapImg,
  },
  rescu3: {
    title: "Rescu3",
    href: `${github}/Rescu3`,
    src: rescu3Img,
  },
} satisfies Record<string, Site>;

type Job = {
  name: string;
  role: string;
  dates: string;
  logo?: StaticImageData;
  site?: Site;
  points: { lead: string; site?: Site; rest?: string }[];
};

export const jobs: Job[] = [
  {
    name: "Freelance",
    role: "Full-Stack & AI Developer",
    dates: "Jun 2026 – Present",
    points: [
      {
        lead: "Built IELTS Top’s scoring service with Python and FastAPI. It grades writing and speaking in parallel and retries only failed sections.",
      },
      {
        lead: "Used RAG to ground LLM feedback in rubrics and sample answers. Tuned prompts by comparing predicted scores with reference bands.",
      },
      {
        lead: "Designed a voice simulator for ",
        site: sites.oet,
        rest: ". When the AI patient fails to reply, the simulator retries with the saved transcript so learners can continue without repeating the turn.",
      },
      {
        lead: "Added a MongoDB grading queue to ",
        site: sites.pte,
        rest: ". Workers reject out-of-range AI scores, skip duplicate jobs and keep a version history for each report.",
      },
    ],
  },
  {
    name: "IndusLabs AI",
    role: "AI Engineering Intern",
    dates: "Jul – Dec 2025",
    logo: induslabsImg,
    site: sites.indus,
    points: [
      {
        lead: "Cut voice response latency from 600 ms to 200 ms by tuning how the agent streamed speech and split replies for synthesis.",
      },
      {
        lead: "Connected streaming speech recognition, LLM tool calls and speech synthesis in LiveKit, keeping context across turns.",
      },
      {
        lead: "Built a React dashboard with Node.js and MongoDB to trace agent tool calls back to the conversation turns that triggered them.",
      },
    ],
  },
  {
    name: "JTPL",
    role: "Founding Associate Engineer",
    dates: "Jun – Nov 2025",
    points: [
      {
        lead: "Designed MongoDB data models and built REST APIs with Node.js and Express for HarSewa’s directory of government schemes.",
      },
      {
        lead: "Implemented search across scheme descriptions so people could find programs without knowing their official names.",
      },
      {
        lead: "Built an AI workflow that parses documents and generates summaries for review.",
      },
      {
        lead: "Developed React pages for HarSewa and contributed to the ",
        site: sites.marquee,
        rest: " website.",
      },
    ],
  },
];

export const roles = [
  ["Syndicate (Board Member)", "Jul 2026 — Present"],
  ["Interim Board Member", "Jan — Jul 2026"],
  ["Associate Member", "Apr 2025 — Jan 2026"],
];

export type Project = {
  id: keyof typeof sites;
  description: string;
  source?: string;
};

export const featured = [
  {
    id: "localflow",
    description:
      "Hold a hotkey, speak, then release to type in any Mac app. I built LocalFlow in Swift with app-aware formatting and on-device recognition by default.",
    source: `${github}/Localflow`,
  },
  {
    id: "ipl",
    description: `I built and launched this multiplayer auction game on my own. ${users} people have used it to bid on players and manage team budgets. WebSockets carry bids and Redis stores room state.`,
  },
  {
    id: "nmms",
    description:
      "I built this Android scholarship prep app in Kotlin. It has 5,491 questions, timed 180-question exams and around 1,000 direct APK downloads. Finished attempts stay on the device until they sync.",
  },
  {
    id: "ari",
    description:
      "A LiveKit voice interviewer that retrieves résumé details with pgvector. Reviewers can follow each finding in the report back to the exact point in the transcript.",
  },
] satisfies Project[];

export const otherProjects: Project[] = [
  {
    id: "quiet",
    description:
      "Our HackSRM 7.0 winner lets characters remember past conversations and verifies game actions on-chain.",
  },
  {
    id: "kin",
    description:
      "Pay family bills in stablecoins with verified payees and spending limits.",
    source: "https://github.com/asrithtanniru/ETHGlobal",
  },
  {
    id: "commoncredit",
    description:
      "A testnet prototype for verifying and auditing credit transactions between AI agents.",
    source: `${github}/common`,
  },
  {
    id: "aisle",
    description:
      "A LightGBM model that predicts which groceries a shopper will reorder from their Instacart history.",
  },
  {
    id: "enswap",
    description:
      "ENS identities and token swaps on Hedera, built for ETHGlobal New Delhi.",
  },
  {
    id: "rescu3",
    description: "Ethereum wallet recovery with a commit-reveal protocol.",
  },
];

export type Memory = {
  name: string;
  caption: string;
  photo: StaticImageData;
  alt: string;
  note?: string;
  link?: string;
};

export const memories: Memory[] = [
  {
    name: "HackSRM 7.0",
    caption: "1st overall · Quiet Protocol",
    photo: hacksrmImg,
    alt: "Anurag holding two prize cheques at HackSRM",
    note: "Our team won first overall, tied for first in Game Dev, took first in ElevenLabs and second in Quai.",
    link: "#quiet",
  },
  {
    name: "SysML 2.0, IISc",
    caption: "Runner-up · Bengaluru",
    photo: iiscImg,
    alt: "Our team outside the Supercomputer Education and Research Centre at IISc Bengaluru",
    note: "We worked on federated learning for edge devices, training a shared model while keeping data on each device.",
  },
  {
    name: "ETHGlobal Mumbai",
    caption: "Demo day",
    photo: ethMumbaiImg,
    alt: "Three teammates in front of the ETHGlobal Mumbai demo wall",
  },
  {
    name: "CodeFusion",
    caption: "2nd place · Vaaradhi AI",
    photo: codefusionImg,
    alt: "The Vaaradhi AI team receiving a cheque on stage at CodeFusion",
    note: "We built a healthcare management prototype that combines trend analysis with voice interaction.",
  },
  {
    name: "Blueprint, IIT Delhi",
    caption: "Finalist · Loom",
    photo: blueprintImg,
    alt: "The finalists and judges beside the Blueprint banner at IIT Delhi",
    note: "Loom made it to the finale at IIT Delhi.",
  },
  {
    name: "Zero Jam",
    caption: "2nd place · PassCipher",
    photo: zeroJamImg,
    alt: "The PassCipher team with the Zero Jam trophy",
  },
  {
    name: "ETHGlobal New Delhi",
    caption: "Building ENSwap",
    photo: ethDelhiImg,
    alt: "The crowd gathered in front of the ETHGlobal New Delhi stage",
    link: "#enswap",
  },
  {
    name: "Omnitrix",
    caption: "Runner-up",
    photo: omnitrixImg,
    alt: "Our team receiving certificates on stage at Omnitrix",
  },
  {
    name: "Push to Prod",
    caption: "Claude hackathon",
    photo: pushToProdImg,
    alt: "A selfie of the three of us at Push to Prod",
  },
];
