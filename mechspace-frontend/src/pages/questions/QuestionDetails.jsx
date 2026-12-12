import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  acceptQuestionAnswer,
  createAnswer,
  deleteAnswer,
  deleteQuestion,
  getApiErrorMessage,
  getQuestion,
  updateAnswer,
  updateQuestion,
} from '../../api/axios';
import { PageHero } from '../../components/public/PublicPrimitives';
import { formatQuestionDate, questionCategories } from './questionCategories';
import ReportContentForm from './ReportContentForm';
import './Questions.css';

function QuestionDetails({ currentUser, checkingAuth }) {
  const { questionId } = useParams();
  const navigate = useNavigate();
  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [mutationError, setMutationError] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [answerError, setAnswerError] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(false);
  const [questionDraft, setQuestionDraft] = useState(null);
  const [editingAnswerId, setEditingAnswerId] = useState(null);
  const [answerDraft, setAnswerDraft] = useState('');
  const [reportTarget, setReportTarget] = useState(null);

  const loadQuestion = useCallback(async (signal) => {
    try {
      const data = await getQuestion(questionId, signal);
      setQuestion(data);
      setLoadError('');
    } catch (requestError) {
      if (requestError.name !== 'CanceledError') {
        setLoadError(getApiErrorMessage(requestError, 'Could not load this question.'));
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [questionId]);

  useEffect(() => {
    const controller = new AbortController();
    getQuestion(questionId, controller.signal)
      .then((data) => {
        setQuestion(data);
        setLoadError('');
      })
      .catch((requestError) => {
        if (requestError.name !== 'CanceledError') {
          setLoadError(getApiErrorMessage(requestError, 'Could not load this question.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [questionId]);

  const isQuestionOwner = Boolean(
    currentUser?.username && currentUser.username === question?.author_username
  );
  const sortedAnswers = useMemo(() => (
    [...(question?.answers || [])].sort(
      (left, right) => Number(right.is_accepted) - Number(left.is_accepted)
    )
  ), [question?.answers]);

  const updateQuestionDraft = (event) => {
    setQuestionDraft((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const saveQuestion = async (event) => {
    event.preventDefault();
    setMutationError('');
    const tags = questionDraft.tags.split(',').map((tag) => tag.trim()).filter(Boolean);
    try {
      await updateQuestion(question.id, {
        title: questionDraft.title.trim(),
        description: questionDraft.description.trim(),
        category: questionDraft.category,
        tags,
      });
      setEditingQuestion(false);
      await loadQuestion();
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'The question could not be updated.'));
    }
  };

  const removeQuestion = async () => {
    if (!window.confirm('Delete this question and its answers? This cannot be undone.')) {
      return;
    }
    setMutationError('');
    try {
      await deleteQuestion(question.id);
      navigate('/questions');
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'The question could not be deleted.'));
    }
  };

  const submitAnswer = async (event) => {
    event.preventDefault();
    if (answerText.trim().length < 2) {
      setAnswerError('Write at least 2 characters for your answer.');
      return;
    }
    setSubmittingAnswer(true);
    setAnswerError('');
    try {
      await createAnswer({ question: question.id, body: answerText.trim() });
      setAnswerText('');
      await loadQuestion();
    } catch (requestError) {
      setAnswerError(getApiErrorMessage(requestError, 'Your answer could not be posted.'));
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const saveAnswer = async (event, answerId) => {
    event.preventDefault();
    setMutationError('');
    try {
      await updateAnswer(answerId, { body: answerDraft.trim() });
      setEditingAnswerId(null);
      await loadQuestion();
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'The answer could not be updated.'));
    }
  };

  const removeAnswer = async (answerId) => {
    if (!window.confirm('Delete this answer? This cannot be undone.')) {
      return;
    }
    setMutationError('');
    try {
      await deleteAnswer(answerId);
      await loadQuestion();
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'The answer could not be deleted.'));
    }
  };

  const acceptAnswer = async (answerId) => {
    setMutationError('');
    try {
      const data = await acceptQuestionAnswer(question.id, answerId);
      setQuestion(data);
    } catch (requestError) {
      setMutationError(getApiErrorMessage(requestError, 'The answer could not be accepted.'));
    }
  };

  if (loading) {
    return (
      <main className="community-page" id="main-content">
        <div className="community-state" aria-live="polite">Loading question…</div>
      </main>
    );
  }

  if (loadError || !question) {
    return (
      <main className="community-page" id="main-content">
        <div className="community-state community-state-error" role="alert">
          <strong>Question unavailable</strong>
          <span>{loadError || 'This question could not be found.'}</span>
          <Link className="public-button public-button-outline" to="/questions">Back to questions</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="community-page" id="main-content">
      <PageHero
        description="Read the full discussion and add a thoughtful, practical contribution."
        eyebrow={question.category_label}
        title="Engineering question"
      />
      <section className="community-content public-container community-detail-layout">
        <div className="community-detail-main">
          {mutationError && <p className="community-form-error" role="alert">{mutationError}</p>}
          {editingQuestion ? (
            <form className="community-form community-edit-form" onSubmit={saveQuestion}>
              <div className="community-form-field">
                <label htmlFor="edit-question-title">Question title</label>
                <input
                  id="edit-question-title"
                  maxLength={180}
                  name="title"
                  onChange={updateQuestionDraft}
                  required
                  value={questionDraft.title}
                />
              </div>
              <div className="community-form-field">
                <label htmlFor="edit-question-description">Description</label>
                <textarea
                  id="edit-question-description"
                  maxLength={10000}
                  name="description"
                  onChange={updateQuestionDraft}
                  required
                  rows={8}
                  value={questionDraft.description}
                />
              </div>
              <div className="community-form-grid">
                <div className="community-form-field">
                  <label htmlFor="edit-question-category">Category</label>
                  <select
                    id="edit-question-category"
                    name="category"
                    onChange={updateQuestionDraft}
                    value={questionDraft.category}
                  >
                    {questionCategories.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="community-form-field">
                  <label htmlFor="edit-question-tags">Tags</label>
                  <input
                    id="edit-question-tags"
                    maxLength={320}
                    name="tags"
                    onChange={updateQuestionDraft}
                    value={questionDraft.tags}
                  />
                </div>
              </div>
              <div className="community-form-actions">
                <button
                  className="public-button public-button-outline"
                  onClick={() => setEditingQuestion(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button className="public-button public-button-primary" type="submit">Save changes</button>
              </div>
            </form>
          ) : (
            <article className="community-question-detail">
              <div className="community-card-topline">
                <span className="community-category">{question.category_label}</span>
                <span className="community-detail-date">
                  Asked <time dateTime={question.created_at}>{formatQuestionDate(question.created_at)}</time>
                </span>
              </div>
              <h2>{question.title}</h2>
              <p className="community-prose">{question.description}</p>
              {question.tags.length > 0 && (
                <ul className="community-tags" aria-label="Question tags">
                  {question.tags.map((tag) => <li key={tag}>{tag}</li>)}
                </ul>
              )}
              <div className="community-detail-byline">
                <span>Asked by</span>
                <Link to={`/engineers/${encodeURIComponent(question.author_username)}`}>
                  {question.author_display_name}
                </Link>
                <span className="community-detail-dot" aria-hidden="true">·</span>
                <span>{question.view_count} views</span>
              </div>
              <div className="community-contribution-actions">
                {isQuestionOwner && (
                  <>
                    <button
                      className="community-text-button"
                      onClick={() => {
                        setQuestionDraft({
                          title: question.title,
                          description: question.description,
                          category: question.category,
                          tags: question.tags.join(', '),
                        });
                        setEditingQuestion(true);
                      }}
                      type="button"
                    >
                      Edit question
                    </button>
                    <button className="community-text-button community-danger-link" onClick={removeQuestion} type="button">
                      Delete question
                    </button>
                  </>
                )}
                {currentUser && currentUser.username !== question.author_username && (
                  <button
                    className="community-text-button"
                    onClick={() => setReportTarget((target) => (
                      target?.type === 'question' ? null : { type: 'question', id: question.id }
                    ))}
                    type="button"
                  >
                    Report
                  </button>
                )}
                {!currentUser && !checkingAuth && <Link className="community-text-button" to="/login">Sign in to report</Link>}
              </div>
              {reportTarget?.type === 'question' && (
                <ReportContentForm
                  onClose={() => setReportTarget(null)}
                  targetId={question.id}
                  targetType="question"
                />
              )}
            </article>
          )}

          <section className="community-answers" aria-labelledby="answers-heading">
            <div className="community-section-heading">
              <div>
                <p className="community-eyebrow">Community responses</p>
                <h2 id="answers-heading">{question.answers.length} {question.answers.length === 1 ? 'Answer' : 'Answers'}</h2>
              </div>
            </div>
            {question.answers.length === 0 && (
              <div className="community-inline-empty">
                <strong>No answers yet.</strong>
                <span>Share a clear, constructive response to help move this question forward.</span>
              </div>
            )}
            <div className="community-answer-list">
              {sortedAnswers.map((answer) => {
                const isAnswerOwner = currentUser?.username === answer.author_username;
                const showReportForm = reportTarget?.type === 'answer' && reportTarget.id === answer.id;

                return (
                  <article
                    className={`community-answer${answer.is_accepted ? ' is-accepted' : ''}`}
                    key={answer.id}
                  >
                    {answer.is_accepted && (
                      <div className="community-accepted-label">
                        <span aria-hidden="true">✓</span> Accepted answer
                      </div>
                    )}
                    {editingAnswerId === answer.id ? (
                      <form className="community-form" onSubmit={(event) => saveAnswer(event, answer.id)}>
                        <div className="community-form-field">
                          <label htmlFor={`answer-edit-${answer.id}`}>Edit your answer</label>
                          <textarea
                            id={`answer-edit-${answer.id}`}
                            maxLength={8000}
                            onChange={(event) => setAnswerDraft(event.target.value)}
                            required
                            rows={6}
                            value={answerDraft}
                          />
                        </div>
                        <div className="community-inline-actions">
                          <button
                            className="community-text-button"
                            onClick={() => setEditingAnswerId(null)}
                            type="button"
                          >
                            Cancel
                          </button>
                          <button className="community-small-primary" type="submit">Save answer</button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <p className="community-prose">{answer.body}</p>
                        <div className="community-answer-byline">
                          <span>Answered by</span>
                          <Link to={`/engineers/${encodeURIComponent(answer.author_username)}`}>
                            {answer.author_display_name}
                          </Link>
                          <span className="community-detail-dot" aria-hidden="true">·</span>
                          <time dateTime={answer.created_at}>{formatQuestionDate(answer.created_at)}</time>
                          {new Date(answer.updated_at).getTime() - new Date(answer.created_at).getTime() > 1000 && (
                            <span>Edited</span>
                          )}
                        </div>
                      </>
                    )}
                    <div className="community-contribution-actions">
                      {isAnswerOwner && editingAnswerId !== answer.id && (
                        <>
                          <button
                            className="community-text-button"
                            onClick={() => {
                              setAnswerDraft(answer.body);
                              setEditingAnswerId(answer.id);
                            }}
                            type="button"
                          >
                            Edit answer
                          </button>
                          <button
                            className="community-text-button community-danger-link"
                            onClick={() => removeAnswer(answer.id)}
                            type="button"
                          >
                            Delete answer
                          </button>
                        </>
                      )}
                      {isQuestionOwner && !answer.is_accepted && (
                        <button
                          className="community-text-button community-accept-link"
                          onClick={() => acceptAnswer(answer.id)}
                          type="button"
                        >
                          Accept answer
                        </button>
                      )}
                      {currentUser && !isAnswerOwner && (
                        <button
                          className="community-text-button"
                          onClick={() => setReportTarget((target) => (
                            target?.type === 'answer' && target.id === answer.id
                              ? null
                              : { type: 'answer', id: answer.id }
                          ))}
                          type="button"
                        >
                          Report
                        </button>
                      )}
                      {!currentUser && !checkingAuth && <Link className="community-text-button" to="/login">Sign in to report</Link>}
                    </div>
                    {showReportForm && (
                      <ReportContentForm
                        onClose={() => setReportTarget(null)}
                        targetId={answer.id}
                        targetType="answer"
                      />
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          <section className="community-answer-composer" aria-labelledby="answer-form-heading">
            <p className="community-eyebrow">Add your perspective</p>
            <h2 id="answer-form-heading">Write an answer</h2>
            {checkingAuth ? (
              <p className="community-subtle-note">Checking your MechSpace session…</p>
            ) : !currentUser ? (
              <p className="community-subtle-note">
                <Link to="/login">Sign in</Link> to share an answer.
              </p>
            ) : (
              <form className="community-form" onSubmit={submitAnswer}>
                <div className="community-form-field">
                  <label className="community-visually-hidden" htmlFor="new-answer">Your answer</label>
                  <textarea
                    id="new-answer"
                    maxLength={8000}
                    onChange={(event) => setAnswerText(event.target.value)}
                    placeholder="Explain your reasoning, assumptions and relevant engineering context."
                    required
                    rows={6}
                    value={answerText}
                  />
                  <small>Plain text only. Maximum 8,000 characters.</small>
                </div>
                {answerError && <p className="community-form-error" role="alert">{answerError}</p>}
                <button className="public-button public-button-primary" disabled={submittingAnswer} type="submit">
                  {submittingAnswer ? 'Posting…' : 'Post answer'}
                </button>
              </form>
            )}
          </section>
        </div>

        <aside className="community-detail-sidebar">
          <Link className="community-back-link" to="/questions">← Back to questions</Link>
          <div className="community-sidebar-card">
            <span className="community-overline">Discussion summary</span>
            <strong>{question.answer_count} {question.answer_count === 1 ? 'answer' : 'answers'}</strong>
            <span>{question.view_count} views</span>
            <div className="community-sidebar-rule" />
            <span className="community-overline">Category</span>
            <span>{question.category_label}</span>
          </div>
        </aside>
      </section>
    </main>
  );
}

export default QuestionDetails;
