import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getApiErrorMessage,
  getQuestions,
} from '../../api/axios';
import { PageHero } from '../../components/public/PublicPrimitives';
import { formatQuestionDate, questionCategories } from './questionCategories';
import './Questions.css';

function Questions({ currentUser }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');

      try {
        const data = await getQuestions(
          { search, category, sort, page },
          controller.signal
        );
        setResult(data);
      } catch (requestError) {
        if (requestError.name !== 'CanceledError') {
          setError(getApiErrorMessage(requestError, 'Could not load questions.'));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search, category, sort, page]);

  const questions = result?.results || [];
  const totalPages = result ? Math.ceil(result.count / 20) : 0;

  return (
    <main className="community-page" id="main-content">
      <PageHero
        aside={(
          <div className="community-hero-note">
            <span className="community-overline">Engineering knowledge, shared</span>
            <strong>Good questions move good engineering forward.</strong>
            <p>Browse practical discussions or add your perspective to the community.</p>
          </div>
        )}
        description="A place for engineers and students to ask focused questions, exchange thoughtful answers and learn across mechanical engineering disciplines."
        eyebrow="MechSpace Community"
        title="Engineering Community"
      />

      <section className="community-content public-container" aria-labelledby="questions-heading">
        <div className="community-heading-row">
          <div>
            <p className="community-eyebrow">Knowledge exchange</p>
            <h2 id="questions-heading">Questions from the community</h2>
            <p>Search a topic, follow a discipline, or share a challenge you are working through.</p>
          </div>
          <Link className="public-button public-button-primary" to="/questions/ask">
            Ask a Question <span aria-hidden="true">→</span>
          </Link>
        </div>

        <form className="community-filters" role="search" onSubmit={(event) => event.preventDefault()}>
          <label className="community-search-field">
            <span className="community-visually-hidden">Search questions and engineers</span>
            <span aria-hidden="true" className="community-search-icon">⌕</span>
            <input
              maxLength={100}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search questions, descriptions or engineers"
              type="search"
              value={search}
            />
          </label>
          <label>
            <span className="community-visually-hidden">Filter by engineering category</span>
            <select
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              value={category}
            >
              <option value="">All categories</option>
              {questionCategories.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="community-visually-hidden">Sort questions</span>
            <select
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
              value={sort}
            >
              <option value="newest">Newest</option>
              <option value="most_answered">Most answered</option>
              <option value="unanswered">Unanswered</option>
            </select>
          </label>
        </form>

        {loading && (
          <div className="community-state" aria-live="polite">
            <span className="community-loader" aria-hidden="true" />
            Loading engineering questions…
          </div>
        )}
        {!loading && error && (
          <div className="community-state community-state-error" role="alert">
            <strong>Questions could not be loaded.</strong>
            <span>{error}</span>
          </div>
        )}
        {!loading && !error && questions.length === 0 && (
          <div className="community-state community-state-empty">
            <span className="community-empty-mark" aria-hidden="true">?</span>
            <h3>No questions match this view</h3>
            <p>Try a different search or category, or start a new engineering discussion.</p>
            <Link className="public-button public-button-outline" to="/questions/ask">
              Ask the first question
            </Link>
          </div>
        )}

        {!loading && !error && questions.length > 0 && (
          <>
            <div className="community-list-meta" aria-live="polite">
              <span>{result.count} {result.count === 1 ? 'question' : 'questions'}</span>
              {currentUser?.username && <span>Signed in as {currentUser.username}</span>}
            </div>
            <div className="community-question-list">
              {questions.map((question) => (
                <article className="community-question-card" key={question.id}>
                  <div className="community-question-stats" aria-label={`${question.answer_count} answers and ${question.view_count} views`}>
                    <strong>{question.answer_count}</strong>
                    <span>{question.answer_count === 1 ? 'answer' : 'answers'}</span>
                    <small>{question.view_count} views</small>
                  </div>
                  <div className="community-question-copy">
                    <div className="community-card-topline">
                      <span className="community-category">{question.category_label}</span>
                      {question.answer_count === 0 && <span className="community-unanswered">Awaiting an answer</span>}
                    </div>
                    <h3>
                      <Link to={`/questions/${question.id}`}>{question.title}</Link>
                    </h3>
                    <p className="community-question-excerpt">{question.description}</p>
                    {question.tags.length > 0 && (
                      <ul className="community-tags" aria-label="Question tags">
                        {question.tags.map((tag) => <li key={tag}>{tag}</li>)}
                      </ul>
                    )}
                    <div className="community-question-byline">
                      <span>Asked by </span>
                      <Link to={`/engineers/${encodeURIComponent(question.author_username)}`}>
                        {question.author_display_name}
                      </Link>
                      <span className="community-byline-separator" aria-hidden="true">·</span>
                      <time dateTime={question.created_at}>{formatQuestionDate(question.created_at)}</time>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {totalPages > 1 && (
              <nav className="community-pagination" aria-label="Question pages">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  type="button"
                >
                  Previous
                </button>
                <span>Page {page} of {totalPages}</span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  type="button"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </main>
  );
}

export default Questions;
