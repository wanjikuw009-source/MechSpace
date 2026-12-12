import { useMemo, useState } from 'react';
import {
  EngineeringPhoto,
  PageCallout,
  PageHero,
} from '../components/public/PublicPrimitives';

const categories = [
  'All categories',
  'Mechanical Design',
  'Machine Design',
  'Mechanical Vibrations',
  'Fluid Mechanics',
  'Thermodynamics',
];

const demonstrationProjects = [
  {
    id: 'modular-equipment-frame',
    category: 'Mechanical Design',
    title: 'Modular equipment frame',
    description:
      'A demonstration concept for organizing a mechanical layout, design requirements and supporting notes.',
    scope:
      'Example scope: capture a design brief, record assumptions and group related project material. No dimensions, load ratings or verified results are provided.',
    visual: 'demo-mechanical',
    image: '/images/engineering/engineers-prototyping-workshop.jpg',
    imageAlt: 'Engineers discussing a prototype in a workshop.',
  },
  {
    id: 'compact-drive-layout',
    category: 'Machine Design',
    title: 'Compact drive layout',
    description:
      'An illustrative machine-design theme covering component arrangement and project documentation.',
    scope:
      'Example scope: outline components and document design questions for later analysis. This is not a validated machine design.',
    visual: 'demo-machine',
    image: '/images/engineering/hands-adjusting-workshop-machinery.jpg',
    imageAlt: 'Hands carefully adjusting industrial workshop machinery.',
  },
  {
    id: 'vibration-study',
    category: 'Mechanical Vibrations',
    title: 'Vibration study outline',
    description:
      'A sample project structure for recording system parameters and vibration calculation results.',
    scope:
      'Example scope: organize mass, stiffness and damping inputs with calculated results. No test data or engineering conclusions are included.',
    visual: 'demo-vibration',
    image: '/images/engineering/engineers-automotive-workshop.jpg',
    imageAlt: 'Engineers collaborating around equipment in an automotive workshop.',
  },
  {
    id: 'flow-path-review',
    category: 'Fluid Mechanics',
    title: 'Flow-path review',
    description:
      'A demonstration topic for keeping flow-related assumptions, calculations and notes together.',
    scope:
      'Example scope: document a flow-analysis question and related parameters. No fluid properties or validated performance values are supplied.',
    visual: 'demo-fluid',
    image: '/images/engineering/hands-adjusting-workshop-machinery.jpg',
    imageAlt: 'Hands working carefully with machinery in an industrial workshop.',
  },
  {
    id: 'thermal-system-study',
    category: 'Thermodynamics',
    title: 'Thermal system study',
    description:
      'An illustrative project outline for collecting thermal-system questions and reference material.',
    scope:
      'Example scope: create a structured record for future analysis. No operating conditions, cycle results or design advice are asserted.',
    visual: 'demo-thermal',
    image: '/images/engineering/engineering-scheme-pliers-workshop.jpg',
    imageAlt: 'Workshop tools placed on a printed engineering schematic.',
  },
];

function EngineeringProjects() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All categories');

  const filteredProjects = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();

    return demonstrationProjects.filter((project) => {
      const matchesCategory =
        category === 'All categories' || project.category === category;
      const matchesSearch =
        !searchTerm ||
        `${project.title} ${project.category} ${project.description}`
          .toLowerCase()
          .includes(searchTerm);

      return matchesCategory && matchesSearch;
    });
  }, [category, query]);

  const clearFilters = () => {
    setQuery('');
    setCategory('All categories');
  };

  return (
    <main className="public-interior-page" id="main-content">
      <PageHero
        actions={(
          <a className="public-button public-button-primary" href="#project-gallery">
            Browse demonstrations
            <span aria-hidden="true">↓</span>
          </a>
        )}
        aside={(
          <div className="public-gallery-hero-note">
            <span className="public-gallery-hero-number">PUBLIC GALLERY</span>
            <strong>Demonstration projects only</strong>
            <p>
              These examples are editorial placeholders—not user projects,
              published case studies or engineering recommendations.
            </p>
          </div>
        )}
        description="Explore sample project structures across mechanical engineering disciplines. Each entry is clearly marked as a demonstration and contains no private project data."
        eyebrow="Engineering projects"
        title={<>Explore ideas across engineering disciplines.</>}
        variant="projects"
      />

      <section className="public-content-section public-gallery-section" id="project-gallery">
        <div className="public-container">
          <div className="public-gallery-heading">
            <div>
              <p className="public-eyebrow">Demonstration gallery</p>
              <h2>Project themes, not private records.</h2>
              <p>
                Use search and categories to explore the example content.
                MechSpace does not display private user projects here.
              </p>
            </div>
            <span className="public-gallery-badge">
              {demonstrationProjects.length} sample entries
            </span>
          </div>

          <div className="public-gallery-controls">
            <div className="public-gallery-search">
              <label htmlFor="project-search">Search demonstrations</label>
              <input
                autoComplete="off"
                id="project-search"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search title, category or topic"
                type="search"
                value={query}
              />
            </div>
            <div className="public-gallery-filter">
              <label htmlFor="project-category">Category</label>
              <select
                id="project-category"
                onChange={(event) => setCategory(event.target.value)}
                value={category}
              >
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            {(query || category !== 'All categories') && (
              <button
                className="public-gallery-clear"
                onClick={clearFilters}
                type="button"
              >
                Clear filters
              </button>
            )}
          </div>

          <p aria-live="polite" className="public-gallery-count">
            Showing {filteredProjects.length} of {demonstrationProjects.length} demonstration projects
          </p>

          {filteredProjects.length > 0 ? (
            <div className="public-gallery-grid">
              {filteredProjects.map((project, index) => (
                <article className="public-gallery-card" key={project.id}>
                  <div className="public-photo-frame">
                    <EngineeringPhoto
                      alt={project.imageAlt}
                      className={`public-gallery-visual ${project.visual}`}
                      src={project.image}
                    />
                    <span className="public-photo-credit">Illustrative photo · Pexels</span>
                  </div>
                  <div className="public-gallery-card-body">
                    <div className="public-gallery-card-meta">
                      <span>{project.category}</span>
                      <span>DEMO / {String(index + 1).padStart(2, '0')}</span>
                    </div>
                    <h3>{project.title}</h3>
                    <p>{project.description}</p>
                    <details className="public-project-details">
                      <summary>Demonstration scope</summary>
                      <p>{project.scope}</p>
                      <span>
                        No owner information or private user content is shown.
                      </span>
                    </details>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="public-empty-state" role="status">
              <span className="public-empty-state-mark" aria-hidden="true">⌕</span>
              <h3>No matching demonstrations</h3>
              <p>Try a different search term or choose another category.</p>
              <button className="public-button public-button-outline" onClick={clearFilters} type="button">
                Clear search and filters
              </button>
            </div>
          )}
        </div>
      </section>

      <PageCallout
        description="Create a private project workspace for your own calculations, files, notes and design parameters."
        eyebrow="Your work stays yours"
        linkText="Go to MechSpace"
        linkTo="/register"
        title="Ready to organize a project of your own?"
      />
    </main>
  );
}

export default EngineeringProjects;
