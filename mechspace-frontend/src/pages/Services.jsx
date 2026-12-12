import { Link } from 'react-router-dom';
import {
  PageCallout,
  PageHero,
  EngineeringPhoto,
  ServiceIcon,
} from '../components/public/PublicPrimitives';

const services = [
  {
    key: 'calculators',
    number: '01',
    icon: 'calculator',
    title: 'Engineering Calculators',
    intro:
      'Use focused calculators for common mechanical engineering topics, then keep supported calculation inputs and results with a project.',
    capabilities: [
      'Mechanical calculations for force, torque and work.',
      'Vibration tools for natural frequency, damping and response.',
      'Fluid and machine-design calculation categories.',
      'Project-linked saving for supported calculator results.',
    ],
    action: 'Open calculators',
    to: '/calculators',
    aside: 'Calculate with context',
    image: '/images/engineering/engineering-scheme-pliers-workshop.jpg',
    imageAlt: 'Pliers resting on an engineering schematic in a workshop.',
  },
  {
    key: 'design',
    number: '02',
    icon: 'workspace',
    title: 'Mechanical Design Workspace',
    intro:
      'Keep design descriptions, technical parameters, calculations and notes connected to the project they support.',
    capabilities: [
      'Organize project overview and design context.',
      'Record design parameters and project notes.',
      'Keep engineering files alongside project work.',
      'Review work through the project workspace tabs.',
    ],
    action: 'Explore the workspace',
    to: '/workspace',
    aside: 'Organize design work',
    image: '/images/engineering/hands-adjusting-workshop-machinery.jpg',
    imageAlt: 'Hands adjusting machinery during detailed workshop work.',
  },
  {
    key: 'management',
    number: '03',
    icon: 'projects',
    title: 'Engineering Project Management',
    intro:
      'Give engineering work a home with project details and status, keeping related calculations and supporting material in reach.',
    capabilities: [
      'Create and update engineering project records.',
      'Track project status through the workspace.',
      'Open calculations, design parameters, files and notes from a project.',
      'Search and review projects from the private project list.',
    ],
    action: 'View my projects',
    to: '/projects',
    aside: 'Keep projects in view',
    image: '/images/engineering/engineers-prototyping-workshop.jpg',
    imageAlt: 'Engineers reviewing work together at a workshop bench.',
  },
  {
    key: 'collaboration',
    number: '04',
    icon: 'collaboration',
    title: 'Project Collaboration and Sharing',
    intro:
      'Share selected project context with collaborators while keeping project ownership and access permissions explicit.',
    capabilities: [
      'Invite viewers to a project as its owner.',
      'Keep viewer access read-only.',
      'Control whether a viewer can download project files.',
      'Manage collaborators and permissions from the project.',
    ],
    action: 'Sign in to manage sharing',
    to: '/login',
    aside: 'Share with clear access',
    image: '/images/engineering/engineers-automotive-workshop.jpg',
    imageAlt: 'A team collaborating on a vehicle project in a workshop.',
  },
];

function Services() {
  return (
    <main className="public-interior-page" id="main-content">
      <PageHero
        actions={(
          <>
            <Link className="public-button public-button-primary" to="/register">
              Get started
              <span aria-hidden="true">↗</span>
            </Link>
            <Link className="public-button public-button-outline" to="/about">
              About MechSpace
              <span aria-hidden="true">→</span>
            </Link>
          </>
        )}
        description="A connected set of tools for mechanical engineering calculations, project organization and controlled collaboration."
        eyebrow="MechSpace services"
        title={<>Practical tools for every stage of engineering work.</>}
        variant="services"
      />

      <section className="public-content-section public-services-overview">
        <div className="public-container">
          <div className="public-service-intro">
            <p className="public-eyebrow">A connected workspace</p>
            <h2>From the first calculation to the shared project record.</h2>
            <p>
              MechSpace groups practical tools around the work engineers
              already do. The services below link to the current workspace
              features; sign-in is required for private project tools.
            </p>
          </div>

          <div className="public-service-detail-list">
            {services.map((service) => (
              <article className="public-service-detail" id={service.key} key={service.key}>
                <div className="public-service-detail-visual">
                  <EngineeringPhoto
                    alt={service.imageAlt}
                    className="public-service-detail-photo"
                    src={service.image}
                  />
                  <span className="public-service-detail-number">{service.number}</span>
                  <span className="public-service-detail-icon">
                    <ServiceIcon name={service.icon} />
                  </span>
                  <span className="public-service-detail-aside">{service.aside}</span>
                  <span className="public-photo-credit public-photo-credit-top">
                    Illustrative photo · Pexels
                  </span>
                </div>
                <div className="public-service-detail-copy">
                  <p className="public-eyebrow">Service {service.number}</p>
                  <h2>{service.title}</h2>
                  <p className="public-service-detail-intro">{service.intro}</p>
                  <ul>
                    {service.capabilities.map((capability) => (
                      <li key={capability}>
                        <span aria-hidden="true">+</span>
                        {capability}
                      </li>
                    ))}
                  </ul>
                  <Link className="public-button public-button-outline" to={service.to}>
                    {service.action}
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="public-service-note-section">
        <div className="public-container public-service-note">
          <span className="public-service-note-mark" aria-hidden="true">i</span>
          <p>
            Engineering tools support analysis and organization; they do not
            replace independent verification, professional judgment or
            applicable codes and standards.
          </p>
        </div>
      </section>

      <PageCallout
        description="Create an account to organize projects, use private workspace tools and share project access with collaborators."
        eyebrow="Build your engineering workspace"
        linkText="Sign Up"
        linkTo="/register"
        title="A clear place for the work behind every design."
      />
    </main>
  );
}

export default Services;
