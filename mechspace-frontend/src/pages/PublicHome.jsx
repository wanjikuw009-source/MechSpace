import { Link } from 'react-router-dom';
import {
  EngineeringPhoto,
  ServiceIcon,
} from '../components/public/PublicPrimitives';

const services = [
  {
    icon: 'calculator',
    title: 'Engineering Calculators',
    description:
      'Work through practical mechanical engineering calculations with focused, purpose-built tools.',
    link: '/calculators',
    linkText: 'Explore calculators',
  },
  {
    icon: 'workspace',
    title: 'Mechanical Design Workspace',
    description:
      'Bring design parameters, working notes and engineering decisions into one organized workspace.',
    link: '/workspace',
    linkText: 'Explore the workspace',
  },
  {
    icon: 'projects',
    title: 'Engineering Project Management',
    description:
      'Keep project details, calculations, files and design work together from first idea to final review.',
    link: '/login',
    linkText: 'Manage a project',
  },
  {
    icon: 'collaboration',
    title: 'Project Collaboration and Sharing',
    description:
      'Share project context with collaborators while keeping ownership and access permissions clear.',
    link: '/login',
    linkText: 'See how sharing works',
  },
];

const projectExamples = [
  {
    category: 'Machine Design',
    title: 'Compact transmission study',
    description:
      'An example design theme exploring gear selection, shaft loading and packaging constraints.',
    variant: 'transmission',
    image: '/images/engineering/hands-adjusting-workshop-machinery.jpg',
    imageAlt: 'Hands carefully adjusting machinery in an industrial workshop.',
  },
  {
    category: 'Structural Systems',
    title: 'Lightweight frame concept',
    description:
      'A sample structural study focused on load paths, material choices and practical fabrication.',
    variant: 'structure',
    image: '/images/engineering/engineers-automotive-workshop.jpg',
    imageAlt: 'Engineers collaborating around equipment in a workshop.',
  },
  {
    category: 'Thermal Engineering',
    title: 'Heat exchanger exploration',
    description:
      'An illustrative thermal-design topic for organizing assumptions, calculations and iterations.',
    variant: 'thermal',
    image: '/images/engineering/engineers-prototyping-workshop.jpg',
    imageAlt: 'Two engineers discussing a prototype at a workshop workbench.',
  },
];

const resources = [
  {
    number: '01',
    title: 'Technical guides',
    description:
      'Step-by-step material for approaching common mechanical engineering problems.',
  },
  {
    number: '02',
    title: 'Engineering references',
    description:
      'Useful equations, principles and reference material for design and analysis.',
  },
  {
    number: '03',
    title: 'Learning resources',
    description:
      'Structured learning content for students, early-career engineers and practitioners.',
  },
];

function PublicHome() {
  return (
    <div className="public-home">
      <main id="main-content">
        <section className="public-hero">
          <div className="public-container public-hero-grid">
            <div className="public-hero-copy">
              <p className="public-eyebrow">
                <span aria-hidden="true" />
                Engineering beyond boundaries
              </p>
              <h1>
                Engineering Ideas{' '}
                <span>Into Reality.</span>
              </h1>
              <p className="public-hero-description">
                MechSpace brings the tools, project structure and collaboration
                space engineers need to move from a first calculation to a
                well-organized design.
              </p>
              <div className="public-hero-actions">
                <a className="public-button public-button-primary" href="#about">
                  Explore MechSpace
                  <span aria-hidden="true">↓</span>
                </a>
                <Link className="public-button public-button-outline" to="/register">
                  Get Started
                  <span aria-hidden="true">↗</span>
                </Link>
              </div>
              <p className="public-hero-note">
                <span aria-hidden="true" />
                A clearer workspace for better engineering work.
              </p>
            </div>

            <figure className="public-hero-visual">
              <EngineeringPhoto
                alt="Engineers collaborating on a vehicle project in a modern workshop."
                className="public-hero-photo"
                fetchPriority="high"
                loading="eager"
                src="/images/engineering/engineers-automotive-workshop.jpg"
              />
              <figcaption className="public-hero-visual-caption">
                <span>Engineering in practice</span>
                <small>Illustrative workshop photograph · Pexels</small>
              </figcaption>
              <div className="public-visual-index" aria-hidden="true">
                <span>ILLUSTRATIVE PHOTO</span>
                <span>PEXELS</span>
              </div>
            </figure>
          </div>
          <div className="public-hero-bottom-rule" aria-hidden="true" />
        </section>

        <section className="public-about-section public-section" id="about">
          <div className="public-container">
            <div className="public-about-grid">
              <div className="public-section-intro">
                <p className="public-eyebrow">A workspace for engineering</p>
                <h2>Make room for the work that moves ideas forward.</h2>
              </div>
              <div className="public-about-copy">
                <p>
                  Mechanical engineering work brings together calculations,
                  design decisions, files and people. MechSpace gives that work
                  a connected home—so the thinking behind a project stays
                  accessible as it develops.
                </p>
                <Link className="public-text-link" to="/about">
                  Discover MechSpace
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>

            <div className="public-purpose-grid">
              <article className="public-purpose-card">
                <span className="public-purpose-index">01 / MISSION</span>
                <h3>Equip engineers to do their best work.</h3>
                <p>
                  Make practical engineering tools and organized project
                  workflows easier to access, use and share.
                </p>
              </article>
              <article className="public-purpose-card public-purpose-card-accent">
                <span className="public-purpose-index">02 / VISION</span>
                <h3>Engineering progress without boundaries.</h3>
                <p>
                  Build a connected engineering community where good ideas can
                  be developed with clarity and confidence.
                </p>
              </article>
              <div className="public-purpose-aside">
                <span className="public-aside-mark" aria-hidden="true">M.</span>
                <p>Think clearly.<br />Design thoughtfully.<br />Build what matters.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="public-services-section public-section" id="services">
          <div className="public-container">
            <div className="public-section-heading">
              <div>
                <p className="public-eyebrow">What you can do</p>
                <h2>Engineering work, connected.</h2>
              </div>
              <p>
                Purpose-built capabilities for the different parts of an
                engineering project.
              </p>
            </div>

            <div className="public-services-grid">
              {services.map((service, index) => (
                <article className="public-service-card" key={service.title}>
                  <div className="public-service-card-top">
                    <span className="public-service-number">
                      0{index + 1}
                    </span>
                    <span className="public-service-icon-wrap">
                      <ServiceIcon name={service.icon} />
                    </span>
                  </div>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                  <Link className="public-card-link" to={service.link}>
                    {service.linkText}
                    <span aria-hidden="true">→</span>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="public-projects-section public-section" id="projects">
          <div className="public-container">
            <div className="public-section-heading">
              <div>
                <p className="public-eyebrow">Ideas in practice</p>
                <h2>Explore engineering project themes.</h2>
              </div>
              <Link className="public-text-link" to="/engineering-projects">
                View project showcase
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            <p className="public-projects-note">
              Illustrative themes only. No private user projects are shown.
            </p>

            <div className="public-project-grid">
              {projectExamples.map((project) => (
                <article className="public-project-card" key={project.title}>
                  <div className="public-photo-frame">
                    <EngineeringPhoto
                      alt={project.imageAlt}
                      className={`public-home-project-photo public-project-visual-${project.variant}`}
                      src={project.image}
                    />
                    <span className="public-photo-credit">Illustrative photo · Pexels</span>
                  </div>
                  <div className="public-project-content">
                    <span className="public-project-category">
                      {project.category}
                    </span>
                    <h3>{project.title}</h3>
                    <p>{project.description}</p>
                    <span className="public-project-status">
                      Example project theme
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="public-resources-section public-section" id="resources">
          <div className="public-container public-resources-grid">
            <div className="public-resources-intro">
              <p className="public-eyebrow">Learn and reference</p>
              <h2>Useful knowledge for the next engineering question.</h2>
              <p>
                A growing collection of material to support thoughtful
                engineering practice, from quick references to deeper learning.
              </p>
              <Link className="public-button public-button-outline" to="/resources">
                Explore resources
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div className="public-resource-list">
              {resources.map((resource) => (
                <Link
                  aria-label={`${resource.title}: explore resources`}
                  className="public-resource-item"
                  key={resource.number}
                  to="/resources"
                >
                  <span className="public-resource-number">{resource.number}</span>
                  <span className="public-resource-copy">
                    <strong>{resource.title}</strong>
                    <span>{resource.description}</span>
                  </span>
                  <span className="public-resource-arrow" aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="public-news-section public-section" id="news">
          <div className="public-container public-news-panel">
            <div className="public-news-heading">
              <div>
                <p className="public-eyebrow">From MechSpace</p>
                <h2>News and announcements</h2>
                <p>
                  Official platform updates and community announcements will
                  appear here as they are published.
                </p>
              </div>
              <Link className="public-text-link" to="/news">
                Visit news
                <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="public-news-placeholder">
              <span className="public-news-indicator" aria-hidden="true" />
              <div>
                <strong>Updates are on the way</strong>
                <p>
                  We are preparing this space for product news, learning events
                  and engineering community stories.
                </p>
              </div>
              <span className="public-news-label">News feed coming soon</span>
            </div>
          </div>
        </section>

        <section className="public-cta-section">
          <div className="public-container public-cta-content">
            <div>
              <p className="public-eyebrow">Your next idea starts here</p>
              <h2>Make your engineering work easier to move forward.</h2>
              <p>
                Create a MechSpace account and bring your calculations,
                projects and design thinking together.
              </p>
            </div>
            <Link className="public-button public-button-light" to="/register">
              Sign Up
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <span className="public-cta-decoration" aria-hidden="true">M.</span>
        </section>
      </main>
    </div>
  );
}

export default PublicHome;
