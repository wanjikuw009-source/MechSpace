import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PageCallout,
  PageHero,
  EngineeringPhoto,
  SectionHeading,
} from '../components/public/PublicPrimitives';

const resourceCategories = [
  'All topics',
  'Engineering guides',
  'Technical references',
  'Learning materials',
  'Formula topics',
];

const resourceItems = [
  {
    id: 'natural-frequency',
    category: 'Formula topics',
    discipline: 'Mechanical Vibrations',
    title: 'Natural frequency of an ideal spring-mass system',
    description:
      'Demonstration reference for the existing natural-frequency calculator and its idealized model.',
    formula: 'ωₙ = √(k / m)   ·   fₙ = ωₙ / (2π)',
    note:
      'The calculator describes an ideal, linear, undamped spring-mass system. Confirm assumptions and units for the specific engineering problem.',
    type: 'Calculator reference',
  },
  {
    id: 'damping-ratio',
    category: 'Formula topics',
    discipline: 'Mechanical Vibrations',
    title: 'Critical damping and damping ratio',
    description:
      'Demonstration reference for the damping-ratio calculator and its input quantities.',
    formula: 'cᶜ = 2√(km)   ·   ζ = c / cᶜ',
    note:
      'Check unit consistency and model assumptions before applying the relationship to a real system.',
    type: 'Calculator reference',
  },
  {
    id: 'log-decrement',
    category: 'Formula topics',
    discipline: 'Mechanical Vibrations',
    title: 'Logarithmic decrement',
    description:
      'Demonstration reference for estimating decrement from amplitudes separated by a known cycle count.',
    formula: 'δ = (1 / n) ln(x₁ / xₙ₊₁)',
    note:
      'Use amplitudes expressed in the same units. Confirm that the measured peaks and cycle count suit the analysis assumptions.',
    type: 'Calculator reference',
  },
  {
    id: 'machine-design-guide',
    category: 'Engineering guides',
    discipline: 'Machine Design',
    title: 'Structuring a machine-design calculation',
    description:
      'A sample guide outline for recording the design question, inputs, assumptions and review points.',
    formula: '',
    note:
      'Demonstration outline only. It does not specify a design method or replace applicable standards and engineering review.',
    type: 'Guide outline',
  },
  {
    id: 'mechanics-reference',
    category: 'Technical references',
    discipline: 'Engineering fundamentals',
    title: 'Units, symbols and calculation records',
    description:
      'A sample reference checklist for documenting symbols, units and sources in engineering work.',
    formula: '',
    note:
      'No official symbol convention or standard is asserted. Use the convention required by your course, organization or governing standard.',
    type: 'Reference outline',
  },
  {
    id: 'fluid-mechanics-learning',
    category: 'Learning materials',
    discipline: 'Fluid Mechanics',
    title: 'A learning path for fluid-mechanics problems',
    description:
      'A demonstration learning sequence covering problem definition, property selection and calculation review.',
    formula: '',
    note:
      'This sample contains no property tables or validated flow recommendations.',
    type: 'Learning outline',
  },
  {
    id: 'thermodynamics-learning',
    category: 'Learning materials',
    discipline: 'Thermodynamics',
    title: 'Organizing a thermodynamics study',
    description:
      'A sample outline for stating system boundaries, conditions and questions before analysis.',
    formula: '',
    note:
      'Demonstration content only. Verify data, equations and assumptions using approved learning material.',
    type: 'Learning outline',
  },
  {
    id: 'mechanical-design-reference',
    category: 'Technical references',
    discipline: 'Mechanical Design',
    title: 'Design review questions',
    description:
      'Example prompts for tracking constraints, interfaces, maintainability and design decisions.',
    formula: '',
    note:
      'A prompt list is not a compliance checklist. Use the requirements and review process applicable to your work.',
    type: 'Reference outline',
  },
];

function Resources() {
  const [category, setCategory] = useState('All topics');
  const [query, setQuery] = useState('');

  const visibleResources = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();

    return resourceItems.filter((resource) => {
      const matchesCategory =
        category === 'All topics' || resource.category === category;
      const matchesSearch =
        !searchTerm ||
        `${resource.title} ${resource.discipline} ${resource.description}`
          .toLowerCase()
          .includes(searchTerm);

      return matchesCategory && matchesSearch;
    });
  }, [category, query]);

  const clearFilters = () => {
    setCategory('All topics');
    setQuery('');
  };

  return (
    <main className="public-interior-page" id="main-content">
      <PageHero
        actions={(
          <a className="public-button public-button-primary" href="#resource-library">
            Browse the library
            <span aria-hidden="true">↓</span>
          </a>
        )}
        aside={(
          <div className="public-resource-hero-card">
            <EngineeringPhoto
              alt="Pliers resting on a printed engineering schematic."
              className="public-resource-hero-photo"
              src="/images/engineering/engineering-scheme-pliers-workshop.jpg"
            />
            <span className="public-photo-credit public-photo-credit-top">
              Illustrative photo · Pexels
            </span>
            <span className="public-resource-hero-overline">Knowledge centre</span>
            <strong>Learn with context.<br />Verify before application.</strong>
            <span className="public-resource-hero-mark" aria-hidden="true">R / 01</span>
          </div>
        )}
        description="A growing home for engineering guides, technical reference outlines, learning material and formula topics—clearly distinguished from verified standards and authoritative publications."
        eyebrow="Engineering resources"
        title={<>Knowledge for the questions engineers ask.</>}
        variant="resources"
      />

      <section className="public-content-section public-resource-library" id="resource-library">
        <div className="public-container">
          <SectionHeading
            description="The entries below are demonstration content. They are not certified references, design instructions or a substitute for trusted technical sources."
            eyebrow="Browse the knowledge centre"
            title="Explore topics by format and discipline."
          />

          <div className="public-resource-controls">
            <div>
              <label htmlFor="resource-search">Search resources</label>
              <input
                autoComplete="off"
                id="resource-search"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search a topic or discipline"
                type="search"
                value={query}
              />
            </div>
            <div>
              <label htmlFor="resource-category">Resource category</label>
              <select
                id="resource-category"
                onChange={(event) => setCategory(event.target.value)}
                value={category}
              >
                {resourceCategories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            {(query || category !== 'All topics') && (
              <button className="public-gallery-clear" onClick={clearFilters} type="button">
                Clear filters
              </button>
            )}
          </div>

          <p aria-live="polite" className="public-gallery-count">
            Showing {visibleResources.length} of {resourceItems.length} sample resources
          </p>

          {visibleResources.length ? (
            <div className="public-resource-cards">
              {visibleResources.map((resource, index) => (
                <article className="public-resource-card" key={resource.id}>
                  <div className="public-resource-card-top">
                    <span className="public-resource-card-index">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="public-resource-card-type">{resource.type}</span>
                  </div>
                  <p className="public-resource-card-discipline">
                    {resource.discipline}
                  </p>
                  <h3>{resource.title}</h3>
                  <p className="public-resource-card-description">
                    {resource.description}
                  </p>
                  {resource.formula && (
                    <div className="public-formula-preview">
                      <span>Formula topic · demonstration</span>
                      <code>{resource.formula}</code>
                    </div>
                  )}
                  <details className="public-resource-disclaimer">
                    <summary>Content status and use</summary>
                    <p>{resource.note}</p>
                  </details>
                  <span className="public-demo-label">Demonstration content</span>
                </article>
              ))}
            </div>
          ) : (
            <div className="public-empty-state" role="status">
              <span className="public-empty-state-mark" aria-hidden="true">⌕</span>
              <h3>No matching resources</h3>
              <p>Try a different search or select another category.</p>
              <button className="public-button public-button-outline" onClick={clearFilters} type="button">
                Clear search and filters
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="public-resource-safety">
        <div className="public-container">
          <span aria-hidden="true">!</span>
          <div>
            <h2>Check every source before applying technical information.</h2>
            <p>
              Demonstration entries are intended to preview the resource
              library structure. For engineering decisions, use approved
              standards, course materials, manufacturer data and qualified
              professional review as appropriate.
            </p>
          </div>
          <Link className="public-text-link" to="/calculators">
            Explore calculators
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <PageCallout
        description="Keep calculations and supporting project notes together in your private MechSpace workspace."
        eyebrow="Put knowledge into practice"
        linkText="Create an account"
        linkTo="/register"
        title="Organize the engineering work behind your next idea."
      />
    </main>
  );
}

export default Resources;
