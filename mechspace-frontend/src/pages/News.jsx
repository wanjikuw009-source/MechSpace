import {
  PageCallout,
  PageHero,
  SectionHeading,
} from '../components/public/PublicPrimitives';

const sampleUpdates = [
  {
    category: 'Platform',
    title: 'A more connected home for engineering work',
    description:
      'Sample copy showing how a product update may be presented. This is not a real release announcement.',
    date: 'Publication date not set',
    tag: 'Sample update',
  },
  {
    category: 'Learning',
    title: 'Learning resources and technical guides',
    description:
      'Sample copy for a future learning update. No course, guide or publication is being announced here.',
    date: 'Publication date not set',
    tag: 'Sample update',
  },
  {
    category: 'Community',
    title: 'Engineering ideas, shared thoughtfully',
    description:
      'Sample copy previewing a community story format. No people, event or project are represented.',
    date: 'Publication date not set',
    tag: 'Sample update',
  },
];

function News() {
  return (
    <main className="public-interior-page" id="main-content">
      <PageHero
        actions={(
          <a className="public-button public-button-primary" href="#news-list">
            Browse updates
            <span aria-hidden="true">↓</span>
          </a>
        )}
        aside={(
          <div className="public-news-hero-card">
            <span className="public-news-hero-rule" aria-hidden="true" />
            <span>EDITORIAL STATUS</span>
            <strong>Sample content only</strong>
            <p>No official announcements or publication dates are available yet.</p>
          </div>
        )}
        description="Follow product updates, learning announcements and community news from MechSpace. Until verified news is available, all entries below are explicitly marked as samples."
        eyebrow="News and announcements"
        title={<>Updates from the MechSpace community.</>}
        variant="news"
      />

      <section className="public-content-section public-news-list-section" id="news-list">
        <div className="public-container">
          <div className="public-news-disclaimer" role="note">
            <span aria-hidden="true">i</span>
            <p>
              <strong>Editorial note:</strong> The items on this page are
              demonstration copy only. They do not describe real releases,
              events or community activity.
            </p>
          </div>

          <SectionHeading
            description="No real announcements or publication dates have been supplied. Sample entries below show the planned editorial structure."
            eyebrow="From MechSpace"
            title="News, updates and announcements."
          />

          <article className="public-featured-news">
            <div className="public-featured-news-visual" aria-hidden="true">
              <span className="public-featured-news-grid" />
              <span className="public-featured-news-mark">M.</span>
              <span className="public-featured-news-index">NEWS / SAMPLE</span>
            </div>
            <div className="public-featured-news-copy">
              <div className="public-news-card-meta">
                <span>Featured sample</span>
                <span>Platform</span>
              </div>
              <h2>A new public home for MechSpace</h2>
              <p>
                Sample announcement copy for the featured story area. This
                entry is a design preview only; no release or company
                announcement is being made.
              </p>
              <span className="public-news-date">Publication date not set</span>
            </div>
          </article>

          <div className="public-news-card-grid">
            {sampleUpdates.map((item) => (
              <article className="public-news-card" key={item.category}>
                <div className="public-news-card-top">
                  <span className="public-news-category">{item.category}</span>
                  <span aria-hidden="true">↗</span>
                </div>
                <div className="public-news-card-meta">
                  <span>{item.tag}</span>
                  <span>{item.date}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <PageCallout
        description="Explore the tools already available in MechSpace or create an account to start organizing your engineering work."
        eyebrow="Stay connected"
        linkText="Explore MechSpace"
        linkTo="/services"
        title="Engineering beyond boundaries."
      />
    </main>
  );
}

export default News;
