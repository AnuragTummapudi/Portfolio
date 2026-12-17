import Image from "next/image";
import { ForestSpring } from "./forest-spring";
import { Preview, SiteLink } from "./preview";
import { FileText, Mail } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa6";
import {
  email,
  github,
  linkedin,
  users,
  placements,
  sites,
} from "@/data/portfolio";
import codefusion from "../../public/photos/codefusion.webp";
import avatar from "../../anurag-anime.png";
import portrait from "../../Anurag Tummapudi.jpeg";

export function Socials() {
  return (
    <div className="socials">
      <a href={github}>
        <FaGithub />
        GitHub
      </a>
      <a href={linkedin}>
        <FaLinkedin />
        LinkedIn
      </a>
      <a href={`mailto:${email}`}>
        <Mail />
        Email
      </a>
      <a
        href={`mailto:${email}?subject=Resume%20request`}
        title="Request a résumé by email"
      >
        <FileText />
        Request résumé
      </a>
    </div>
  );
}

function Bat() {
  return (
    <svg className="mini" viewBox="0 0 24 24" aria-hidden="true">
      <g transform="rotate(38 12 12)" stroke="#844823" strokeLinejoin="round">
        <path d="M11 2h2v9h-2z" fill="#3968a2" />
        <path d="M9 9l3-2 3 2v13H9z" fill="#f7ca84" />
        <path d="M12 8v7" />
      </g>
      <circle cx="18.7" cy="18.6" r="3.5" fill="#bf3626" />
      <path d="M17 16q4 2 4 4" fill="none" stroke="#fff8ce" />
    </svg>
  );
}

function Trophy() {
  return (
    <svg
      className="mini"
      viewBox="0 0 24 24"
      fill="#ffca50"
      stroke="#9d581a"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 6H2q.2 6 7 7m8-7h5q0 6-7 7" strokeWidth="1.6" fill="none" />
      <path d="M6 3h12q0 10-5 12v3l4 2H7l4-2v-3Q6 13 6 3Z" />
      <path d="M9 5q0 5 2 7" stroke="white" strokeWidth="1.4" fill="none" />
      <path d="M7 20h10v2H7z" fill="#6c4121" />
    </svg>
  );
}

export function Hero() {
  return (
    <header className="intro column">
      <ForestSpring />
      <h1>
        Hey, I’m{" "}
        <Preview src={portrait} caption="Anurag Tummapudi" square>
          <Image
            className="avatar"
            src={avatar}
            width={52}
            height={52}
            sizes="110px"
            alt=""
          />
          <span className="name">
            Anurag
            <svg viewBox="0 0 152 12" aria-hidden="true">
              <path d="M2 9Q65 -1 149 5M32 10Q97 5 129 8" />
            </svg>
          </span>
        </Preview>
        .
      </h1>
      <p>
        I’m a 19-year-old AI engineer from India. I build real-time{" "}
        <Preview caption="Speech → understanding → speech">
          <span className="wave" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          voice agents
        </Preview>{" "}
        and apps like{" "}
        <SiteLink site={sites.localflow}>
          <Image
            className="local-icon"
            src="/logos/localflow.png"
            width={32}
            height={32}
            unoptimized
            alt=""
          />
          LocalFlow
        </SiteLink>
        , a dictation tool for Mac.
      </p>
      <p>
        I built{" "}
        <SiteLink site={sites.ipl}>
          <Bat />
          IPLAuction.fun
        </SiteLink>
        , now used by {users} people. I’ve won or placed at{" "}
        <Preview
          src={codefusion}
          href="#hackathons"
          caption="Hackathon memories"
        >
          <Trophy />
          {placements} hackathons
        </Preview>{" "}
        and serve on the board at{" "}
        <SiteLink site={sites.lab}>
          <Image
            className="mini"
            src="/logos/ntl.png"
            width={22}
            height={22}
            alt=""
          />
          Next Tech Lab
        </SiteLink>
        .
      </p>
      <Socials />
    </header>
  );
}
