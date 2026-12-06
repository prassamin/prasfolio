import { CREATOR_LINK } from "@/config";
import { db } from "@/lib/db";
import { getProjects } from "@/lib/get-projects";
import { getSiteLinks } from "@/lib/get-site-links";
import { getOwnerCached, toPublicOwner } from "@/lib/github";
import { metatag } from "@/lib/metatag";
import { getOrigin } from "@/lib/url";
import { ResumeMdx } from "./components/resume-mdx";

export const dynamic = "force-dynamic";

export const generateMetadata = () => {
  return metatag({
    title: "Resume",
    description:
      "Resume of PRAS Samin — Full-Stack Software Engineer, open-source developer, experience, technical projects, and education.",
    robots: "index, follow",
  });
};

function formatDateRange(start: Date, end: Date | null): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  return `${fmt(start)} – ${end ? fmt(end) : "Present"}`;
}

const sectionHeadingStyle: React.CSSProperties = {
  fontSize: "16px",
  textTransform: "uppercase",
  borderBottom: "1px solid #000",
  margin: "20px 0 10px 0",
  paddingBottom: "2px",
  fontWeight: "bold",
};

export default async function ResumePage() {
  const [
    siteLinks,
    ownerResult,
    origin,
    experiences,
    educations,
    projectsResult,
  ] = await Promise.all([
    getSiteLinks("GLOBAL"),
    getOwnerCached(),
    getOrigin(),
    db.experience.findMany({ orderBy: [{ start: "desc" }] }).catch(() => []),
    db.education.findMany({ orderBy: [{ start: "desc" }] }).catch(() => []),
    getProjects({ limit: 4, sortBy: "views", order: "desc" }),
  ]);

  const owner = toPublicOwner(ownerResult.owner);
  const fullName = owner?.name || "PRAS Samin";
  const websiteUrl = origin || CREATOR_LINK;
  const websiteLabel = websiteUrl.replace(/^https?:\/\//, "");

  const github = siteLinks.find((info) =>
    info.targetUrl.startsWith("https://github.com/"),
  );
  const linkedin = siteLinks.find((info) =>
    info.targetUrl.startsWith("https://linkedin.com/"),
  );
  const mailto = siteLinks.find((info) => info.targetUrl.startsWith("mailto:"));

  return (
    <main className="w-full min-h-screen bg-white text-black">
      <div
        style={{
          maxWidth: "850px",
          margin: "0 auto",
          padding: "40px 20px",
          lineHeight: 1.4,
        }}
      >
        <header style={{ textAlign: "center", marginBottom: "30px" }}>
          <h1
            style={{
              fontSize: "32px",
              margin: "0 0 5px 0",
              fontWeight: "normal",
              textTransform: "uppercase",
            }}
          >
            {fullName}
          </h1>
          <div style={{ fontSize: "14px" }}>
            {mailto && (
              <>
                <a
                  href={mailto.targetUrl}
                  style={{ color: "#000", textDecoration: "none" }}
                >
                  {mailto.targetUrl.replace(/^mailto:/, "")}
                </a>{" "}
                |{" "}
              </>
            )}
            <a
              href={websiteUrl}
              style={{ color: "#000", textDecoration: "none" }}
            >
              {websiteLabel}
            </a>
            {github && (
              <>
                {" "}
                |{" "}
                <a
                  href={github.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#000", textDecoration: "none" }}
                >
                  {github.targetUrl.replace(/^https?:\/\//, "")}
                </a>
              </>
            )}
            {linkedin && (
              <>
                {" "}
                |{" "}
                <a
                  href={linkedin.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#000", textDecoration: "none" }}
                >
                  {linkedin.targetUrl.replace(/^https?:\/\//, "")}
                </a>
              </>
            )}
          </div>
        </header>

        <section style={{ marginBottom: "20px" }}>
          <h2 style={sectionHeadingStyle}>Technical Skills</h2>
          <div style={{ fontSize: "14px" }}>
            <div style={{ marginBottom: "4px" }}>
              <span style={{ fontWeight: "bold" }}>Languages:</span> Go
              (Golang), TypeScript, JavaScript, Python, SQL, HTML/CSS
            </div>
            <div style={{ marginBottom: "4px" }}>
              <span style={{ fontWeight: "bold" }}>Frontend:</span> React 19,
              Next.js 16 (App Router), Tailwind CSS v4, Framer Motion, GSAP
            </div>
            <div style={{ marginBottom: "4px" }}>
              <span style={{ fontWeight: "bold" }}>Backend &amp; Cloud:</span>{" "}
              Node.js, Prisma, PostgreSQL, MinIO (S3), Supabase, Redis, Vercel
            </div>
            <div style={{ marginBottom: "4px" }}>
              <span style={{ fontWeight: "bold" }}>Tools &amp; Systems:</span>{" "}
              Git, Docker, Bun, Linux/KDE Plasmoids, WebCrypto API
            </div>
          </div>
        </section>

        {experiences.length > 0 && (
          <section style={{ marginBottom: "20px" }}>
            <h2 style={sectionHeadingStyle}>Experience</h2>
            {experiences.map((exp) => (
              <div key={exp.id} style={{ marginBottom: "15px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                  }}
                >
                  <span style={{ fontWeight: "bold", fontSize: "15px" }}>
                    {exp.role}{" "}
                    <span
                      style={{
                        fontStyle: "italic",
                        fontSize: "14px",
                        fontWeight: "normal",
                      }}
                    >
                      | {exp.company}
                      {exp.location ? ` (${exp.location})` : ""}
                    </span>
                  </span>
                  <span style={{ fontSize: "14px" }}>
                    {formatDateRange(exp.start, exp.end)}
                  </span>
                </div>
                {exp.description?.trim() && (
                  <ResumeMdx source={exp.description} />
                )}
              </div>
            ))}
          </section>
        )}

        {projectsResult.projects.length > 0 && (
          <section style={{ marginBottom: "20px" }}>
            <h2 style={sectionHeadingStyle}>Technical Projects</h2>
            {projectsResult.projects.map((project) => (
              <div key={project.slug} style={{ marginBottom: "15px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: "12px",
                  }}
                >
                  <span style={{ fontWeight: "bold", fontSize: "15px" }}>
                    {project.title}{" "}
                    {Array.isArray(project.tools) && project.tools.length > 0 && (
                      <span
                        style={{
                          fontStyle: "italic",
                          fontSize: "14px",
                          fontWeight: "normal",
                        }}
                      >
                        | {project.tools.join(", ")}
                      </span>
                    )}
                    {(project.github || project.live) && (
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: "normal",
                        }}
                      >
                        {" "}
                        |{" "}
                        {project.github && (
                          <a
                            href={project.github}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: "#000", textDecoration: "underline" }}
                          >
                            GitHub
                          </a>
                        )}
                        {project.github && project.live && " / "}
                        {project.live && (
                          <a
                            href={project.live}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: "#000", textDecoration: "underline" }}
                          >
                            Live
                          </a>
                        )}
                      </span>
                    )}
                  </span>
                </div>
                {project.description && (
                  <ul style={{ margin: "5px 0 0 0", paddingLeft: "20px" }}>
                    <li style={{ fontSize: "14px", marginBottom: "4px" }}>
                      {project.description}
                    </li>
                  </ul>
                )}
              </div>
            ))}
          </section>
        )}

        {educations.length > 0 && (
          <section style={{ marginBottom: "20px" }}>
            <h2 style={sectionHeadingStyle}>Education</h2>
            {educations.map((edu) => (
              <div key={edu.id} style={{ marginBottom: "15px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                  }}
                >
                  <span style={{ fontWeight: "bold", fontSize: "15px" }}>
                    {edu.school}{" "}
                    <span
                      style={{
                        fontStyle: "italic",
                        fontSize: "14px",
                        fontWeight: "normal",
                      }}
                    >
                      | {edu.degree}, {edu.field}
                    </span>
                  </span>
                  <span style={{ fontSize: "14px" }}>
                    {formatDateRange(edu.start, edu.end)}
                  </span>
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
