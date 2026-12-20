import { ArrowUpRight, CodeXml, Layers2 } from "lucide-react";
import teamPhoto from "../../public/photos/indus-team.webp";
import recruitment from "../../public/photos/ntl-recruitment.webp";
import pillars from "../../public/photos/ntl-pillars.webp";
import Image from "next/image";
import { FaGithub } from "react-icons/fa6";
import {
  featured,
  otherProjects,
  jobs,
  roles,
  sites,
  type Project,
} from "@/data/portfolio";
import { DesignGallery } from "./design-gallery";
import { Photo } from "./memories";
import { SiteLink } from "./preview";
import { MarginSketch } from "./margin-sketch";

export function Experience() {
  return (
    <section id="experience" className="column block">
      <h2>Experience</h2>
      {jobs.map((job) => (
        <article className="position" key={job.name}>
          <header>
            <span className="emblem">
              {job.logo ? (
                <Image src={job.logo} width={40} height={40} alt="" />
              ) : job.name === "JTPL" ? (
                <Layers2 size={22} color="#2e6593" />
              ) : (
                <CodeXml size={22} />
              )}
            </span>
            <h3>
              {job.site ? (
                <SiteLink site={job.site}>
                  {job.name} <ArrowUpRight size={15} />
                </SiteLink>
              ) : (
                job.name
              )}
            </h3>
            <span className="role">{job.role}</span>
            <span className="dates">{job.dates}</span>
          </header>
          <ul>
            {job.points.map(({ lead, site, rest }) => (
              <li key={lead}>
                {lead}
                {site && (
                  <SiteLink site={site}>
                    {site.title}
                    <ArrowUpRight className="inline-arrow" size={13} />
                  </SiteLink>
                )}
                {rest}
              </li>
            ))}
          </ul>
          {job.site === sites.indus && (
            <Photo
              src={teamPhoto}
              alt="Four of us outside at the end of my IndusLabs AI internship"
              caption="Six months at IndusLabs"
            />
          )}
        </article>
      ))}
    </section>
  );
}

export function Volunteering() {
  return (
    <section id="volunteering" className="column block">
      <h2>Volunteering</h2>
      <div className="lab">
        <Image src="/logos/ntl.png" alt="" width={33} height={33} />
        <div>
          <h3>
            <SiteLink site={sites.lab}>
              Next Tech Lab, AP <ArrowUpRight size={16} />
            </SiteLink>
          </h3>
          <p>
            I help run this student-led lab at SRM University-AP, including
            recruiting new members. The lab received the 2018 QS Reimagine
            Education Award for its student-led innovation model.
          </p>
          <ol>
            {roles.map(([role, dates]) => (
              <li key={role}>
                {role}
                <span className="dates">{dates}</span>
              </li>
            ))}
          </ol>
          <div className="lab-photos">
            <Photo
              src={recruitment}
              alt="The Next Tech Lab AP recruitment website with the 2026 application dates"
              caption="Recruitment 2026"
            />
            <Photo
              src={pillars}
              alt="The lab’s black-and-white Pillars poster with five portraits"
              caption="Pillars of the lab"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function ProjectLinks({ project }: { project: Project }) {
  const site = sites[project.id];
  const repo = site.href.startsWith("https://github.com/");
  const source = repo ? site.href : project.source;
  return (
    <span className="links">
      {!repo && (
        <a
          href={site.href}
          aria-label={`Visit ${site.title}`}
          title="Visit site"
        >
          <ArrowUpRight size={18} /> Visit site
        </a>
      )}
      {source && (
        <a
          href={source}
          aria-label={`${site.title} on GitHub`}
          title="Source code"
        >
          <FaGithub size={16} /> GitHub
        </a>
      )}
    </span>
  );
}

export function Projects({ archive = false }: { archive?: boolean }) {
  return (
    <section id="projects" className="block">
      <div className="column">
        {archive ? <h1>Projects</h1> : <h2>Selected projects</h2>}
      </div>
      <div className="showcase">
        {featured.map((project, i) => {
          const site = sites[project.id];
          return (
            <article id={project.id} key={project.id}>
              <a
                className="project-shot"
                href={site.href}
                aria-label={`Open ${site.title}`}
              >
                <MarginSketch id={project.id} />
                <Image
                  src={site.src}
                  loading={archive && i < 2 ? "eager" : "lazy"}
                  sizes="(max-width: 700px) 90vw, 430px"
                  alt={
                    project.id === "ari"
                      ? "Ari, AI voice interviewer, with an illustrated microphone"
                      : `${site.title} home page`
                  }
                />
              </a>
              <div>
                <h3>
                  <SiteLink site={site} />
                </h3>
                <p>{project.description}</p>
                <ProjectLinks project={project} />
              </div>
            </article>
          );
        })}
      </div>
      <div className="column secondary">
        <h3>More projects</h3>
        {otherProjects.map((project) => (
          <article id={project.id} key={project.id}>
            <h4>
              <SiteLink site={sites[project.id]} />
            </h4>
            <p>{project.description}</p>
            <ProjectLinks project={project} />
          </article>
        ))}
      </div>
      <DesignGallery />
    </section>
  );
}
