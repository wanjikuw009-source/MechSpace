import { Link } from 'react-router-dom';
import {
  PageCallout,
  PageHero,
  EngineeringPhoto,
  SectionHeading,
  ServiceIcon,
} from '../components/public/PublicPrimitives';

const audiences = [
  {
    number: '01',
    title: 'Engineering students',
    description:
      'Keep coursework calculations, design notes and project work easier to revisit as ideas develop.',
    icon: 'calculator',
  },
  {
    number: '02',
    title: 'Practicing engineers',
    description:
      'Bring practical mechanical engineering tools and project context into a focused digital workspace.',
    icon: 'workspace',
  },
  {
    number: '03',
    title: 'Project teams',
    description:
      'Share project context with collaborators while keeping access and ownership clear.',
    icon: 'collaboration',
  },
];

const reasons = [
  {
    title: 'Keep engineering context together',
    text: 'Connect project descriptions, calculations, design parameters, notes and files.',
  },
  {
    title: 'Move from calculation to project',
    text: 'Save supported calculator inputs and results alongside an engineering project.',
  },
  {
    title: 'Share with deliberate access',
    text: 'Give collaborators viewer access and keep project permission management with the owner.',
  },
  {
    title: 'Work with focused tools',
    text: 'Use a growing set of mechanical, vibration, fluid and machine-design calculators.',
  },
];

function About() {
  return (
    <main className="public-interior-page" id="main-content">
      <PageHero
        actions={(
          <>
            <Link className="public-button public-button-primary" to="/services">
              Explore our services
              <span aria-hidden="true">→</span>
            </Link>
            <Link className="public-button public-button-outline" to="/register">
              Get started
              <span aria-hidden="true">↗</span>
            </Link>
          </>
        )}
        aside={(
          <div className="public-approach-panel">
            <EngineeringPhoto
              alt="Two engineers discussing a prototype at a workshop workbench."
              className="public-approach-photo"
              src="/images/engineering/engineers-prototyping-workshop.jpg"
            />
            <span className="public-panel-kicker">The MechSpace approach</span>
            <div className="public-approach-steps">
              <div><span>01</span><strong>Calculate</strong></div>
              <div><span>02</span><strong>Organize</strong></div>
              <div><span>03</span><strong>Collaborate</strong></div>
            </div>
            <p>One connected workflow. Clear project ownership.</p>
            <span className="public-photo-credit public-photo-credit-top">
              Illustrative photo · Pexels
            </span>
          </div>
        )}
        description="MechSpace is an engineering workspace for bringing mechanical calculations, design context and project collaboration into one more organized place."
        eyebrow="About MechSpace"
        title={<>Engineering work deserves a connected home.</>}
        variant="about"
      />

      <section className="public-content-section public-about-overview">
        <div className="public-container public-about-overview-grid">
          <div>
            <p className="public-eyebrow">What MechSpace is</p>
            <h2>Tools and project context, built around practical engineering work.</h2>
          </div>
          <div className="public-about-overview-copy">
            <p>
              Mechanical engineering projects create a trail of calculations,
              design choices, files and notes. MechSpace gives that work a
              shared structure: use focused calculators, organize work within
              projects, and share project context with the people who need it.
            </p>
            <p>
              The platform is designed to support the process around
              engineering decisions. It does not replace professional
              judgment, independent verification or applicable standards.
            </p>
          </div>
        </div>
      </section>

      <section className="public-content-section public-problem-section">
        <div className="public-container">
          <SectionHeading
            description="MechSpace is designed to reduce friction in the everyday organization of engineering work—not to make technical decisions on your behalf."
            eyebrow="The challenge"
            title="Good engineering thinking can get scattered."
          />
          <div className="public-problem-grid">
            <article>
              <span>01 / CONTEXT</span>
              <h3>Work spread across tools</h3>
              <p>
                Project details, calculations and notes can end up in separate
                places, making it harder to follow how work fits together.
              </p>
            </article>
            <article>
              <span>02 / CONTINUITY</span>
              <h3>Decisions are harder to revisit</h3>
              <p>
                Without an organized project record, assumptions and results
                may be difficult to review as a design changes.
              </p>
            </article>
            <article>
              <span>03 / COLLABORATION</span>
              <h3>Sharing needs clear boundaries</h3>
              <p>
                Teams need to share useful context without losing clarity about
                who owns a project and what access collaborators have.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="public-content-section public-purpose-section">
        <div className="public-container">
          <SectionHeading
            eyebrow="Why we are here"
            title="A clear purpose. A long-term ambition."
          />
          <div className="public-purpose-detail-grid">
            <article className="public-purpose-detail">
              <span className="public-purpose-detail-index">01</span>
              <div>
                <p className="public-eyebrow">Our mission</p>
                <h3>Equip engineers to do their best work.</h3>
                <p>
                  Make practical engineering tools and organized project
                  workflows easier to access, use and share.
                </p>
              </div>
            </article>
            <article className="public-purpose-detail public-purpose-detail-vision">
              <span className="public-purpose-detail-index">02</span>
              <div>
                <p className="public-eyebrow">Our vision</p>
                <h3>Engineering progress without boundaries.</h3>
                <p>
                  Build a connected engineering community where good ideas can
                  be developed with clarity and confidence.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="public-content-section public-audience-section">
        <div className="public-container">
          <SectionHeading
            description="Whether you are learning, designing or coordinating project work, MechSpace is built to help keep the engineering process legible."
            eyebrow="Who MechSpace serves"
            title="For people who turn engineering ideas into work."
          />
          <div className="public-audience-grid">
            {audiences.map((audience) => (
              <article className="public-audience-card" key={audience.number}>
                <div className="public-audience-top">
                  <span>{audience.number}</span>
                  <ServiceIcon name={audience.icon} />
                </div>
                <h3>{audience.title}</h3>
                <p>{audience.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="public-content-section public-reasons-section">
        <div className="public-container public-reasons-grid">
          <div className="public-reasons-intro">
            <p className="public-eyebrow">Why use MechSpace</p>
            <h2>Make the work easier to follow, refine and share.</h2>
            <p>
              A project is more than a final answer. MechSpace helps keep the
              supporting work close to the project it belongs to.
            </p>
            <Link className="public-text-link" to="/engineering-projects">
              See demonstration projects
              <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="public-reasons-list">
            {reasons.map((reason, index) => (
              <article key={reason.title}>
                <span>0{index + 1}</span>
                <div>
                  <h3>{reason.title}</h3>
                  <p>{reason.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <PageCallout
        description="Start with a project, explore the calculators, or learn more about the tools available in MechSpace."
        eyebrow="Make space for your next idea"
        linkText="Create an account"
        linkTo="/register"
        title="Bring your engineering work together."
      />
    </main>
  );
}

export default About;
