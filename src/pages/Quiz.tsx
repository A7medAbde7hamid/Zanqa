import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, X, ZoomIn } from 'lucide-react';
import { navigate } from '../router';
import { assetUrl, dirOf, questionById } from '../data';
import { addHistory, clearSession, getSession, recordAnswer, recordSelfMark, saveLastSession, saveSession } from '../store';
import type { Question, QuizSession, SelfMark, Subject } from '../types';

const correctText = (q: Question): string => {
  if (q.type === 'true_false') return q.correct_answer === true ? 'True' : 'False';
  if (q.type === 'mcq') {
    const opt = q.options?.find(o => o.option_id === String(q.correct_answer));
    return opt ? `${opt.option_id} — ${opt.text}` : String(q.correct_answer ?? '');
  }
  if (q.type === 'matching') {
    return (q.pairs ?? []).map(p => `${p.left} → ${p.answer}`).join(' · ');
  }
  return '';
};

const isCorrect = (q: Question, answer: string | undefined): boolean => {
  if (answer === undefined) return false;
  if (q.type === 'true_false') return String(q.correct_answer) === answer;
  return String(q.correct_answer) === answer;
};

/** A matching question is right only when every item has its own letter. */
const matchesRight = (q: Question, chosen: Record<string, string> | undefined): boolean => {
  if (!q.pairs?.length || !chosen) return false;
  return q.pairs.every(p => chosen[p.left] === p.answer);
};

const SELF_LABEL: Record<SelfMark, string> = { got: 'Got it', partly: 'Partly', no: 'Not yet' };

export default function Quiz({ subject }: { subject: Subject }) {
  const map = useMemo(() => questionById(subject), [subject]);
  const [session, setSession] = useState<QuizSession | null>(() => {
    const saved = getSession();
    return saved && saved.slug === subject.slug ? saved : null;
  });
  const [zoom, setZoom] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [pickedLeft, setPickedLeft] = useState<string | null>(null);

  useEffect(() => {
    if (!session) navigate(`/c/${subject.slug}/practice`);
  }, [session, subject.slug]);

  if (!session) return null;

  const quiz = session.ids.map(id => map.get(id)).filter((q): q is Question => !!q);
  const index = Math.min(session.index, quiz.length - 1);
  const q = quiz[index];

  const update = (patch: Partial<QuizSession>) => {
    const next = { ...session, ...patch };
    setSession(next);
    saveSession(next);
  };

  const answer = (value: string) => update({ answers: { ...session.answers, [q.question_id]: value } });

  const finish = () => {
    const graded = quiz.filter(item => item.type !== 'essay');
    const score = graded.filter(item => {
      if (item.type === 'matching') return matchesRight(item, session.matches?.[item.question_id]);
      return isCorrect(item, session.answers[item.question_id]);
    }).length;
    for (const item of quiz) {
      if (item.type === 'essay') continue;
      const right = item.type === 'matching'
        ? matchesRight(item, session.matches?.[item.question_id])
        : isCorrect(item, session.answers[item.question_id]);
      if (item.type === 'matching' && !session.matches?.[item.question_id]) continue;
      recordAnswer(subject.slug, item.question_id, right);
    }
    addHistory({ score, total: graded.length, course: subject.name, date: new Date().toISOString() });
    saveLastSession({
      slug: subject.slug,
      ids: session.ids,
      answers: session.answers,
      matches: session.matches,
      selfMarks: session.selfMarks,
      score,
      total: graded.length,
      finishedAt: new Date().toISOString()
    });
    clearSession();
    navigate(`/c/${subject.slug}/results`);
  };

  if (!q) return null;
  const given = session.answers[q.question_id];
  const answered = given !== undefined;
  const matches = session.matches?.[q.question_id] ?? {};
  const matchComplete = q.type === 'matching' && (q.pairs ?? []).every(p => matches[p.left]);
  const selfMark = session.selfMarks?.[q.question_id];

  const assign = (letter: string) => {
    if (!pickedLeft) return;
    const next = { ...matches, [pickedLeft]: letter };
    update({ matches: { ...(session.matches ?? {}), [q.question_id]: next } });
    const stillOpen = (q.pairs ?? []).find(p => !next[p.left]);
    setPickedLeft(stillOpen ? stillOpen.left : null);
  };

  const mark = (value: SelfMark) => {
    update({ selfMarks: { ...(session.selfMarks ?? {}), [q.question_id]: value } });
    recordSelfMark(subject.slug, q.question_id, value);
  };

  return (
    <section className="page quiz-page">
      <div className="quiz-top">
        <button
          className="back"
          onClick={() => {
            if (confirm('Leave this practice session? Your answers will be lost.')) {
              clearSession();
              navigate(`/c/${subject.slug}/practice`);
            }
          }}
        >
          <X size={16} /> Exit practice
        </button>
        <span>{subject.name}</span>
      </div>
      <div className="progress-line"><span style={{ width: `${((index + 1) / quiz.length) * 100}%` }} /></div>
      <div className="question-meta">
        <span>QUESTION {String(index + 1).padStart(2, '0')} / {String(quiz.length).padStart(2, '0')}</span>
        <span>{q.difficulty ? q.difficulty.toUpperCase() : q.type === 'essay' ? 'WRITTEN' : q.type === 'matching' ? 'MATCHING' : 'PRACTICE'}</span>
      </div>
      <h1 className="question" dir={dirOf(q.question_text)}>{q.question_text}</h1>
      {q.source?.lecture && q.source.lecture !== 'Added practice' && (
        <p className="source-line" dir="auto">
          {q.source.lecture}{q.source.topic && q.source.topic !== q.source.lecture ? ` · ${q.source.topic}` : ''}
        </p>
      )}

      {q.image && (
        <figure className="q-figure">
          <button type="button" className="q-figure-open" onClick={() => setZoom(assetUrl(q.image as string))}>
            <img src={assetUrl(q.image)} alt={q.image_alt || 'Figure for this question'} loading="lazy" />
            <span className="q-figure-hint"><ZoomIn size={14} /> Tap to enlarge</span>
          </button>
        </figure>
      )}

      {(q.tags?.length || q.note) ? (
        <div className="question-tags">
          {q.tags?.map(tag => <span className="tag" key={tag}>{tag.replace(/-/g, ' ')}</span>)}
        </div>
      ) : null}

      {q.type === 'matching' && q.options && q.pairs ? (
        <>
          <div className="match-gallery" role="group" aria-label="Pictures to match against">
            {q.options.map(o => (
              <div key={o.option_id} className={`match-pic ${pickedLeft ? 'can-pick' : ''}`}>
                <button
                  type="button"
                  className="match-pic-tap"
                  onClick={() => assign(o.option_id)}
                >
                  {o.image && <img src={assetUrl(o.image)} alt={`Picture ${o.option_id}`} loading="lazy" />}
                  <span className="match-letter">{o.option_id}</span>
                </button>
                {o.image && (
                  <button
                    type="button"
                    className="match-zoom"
                    aria-label={`Enlarge picture ${o.option_id}`}
                    onClick={() => setZoom(assetUrl(o.image as string))}
                  >
                    <ZoomIn size={12} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <p className="match-hint">
            {pickedLeft ? `Now tap the picture that matches “${pickedLeft}”.` : 'Tap an item below, then tap its picture above.'}
          </p>
          <div className="match-rows">
            {q.pairs.map(p => {
              const chosen = matches[p.left];
              const state = matchComplete
                ? chosen === p.answer ? 'ok' : 'bad'
                : pickedLeft === p.left ? 'active' : chosen ? 'set' : '';
              return (
                <button
                  type="button"
                  key={p.left}
                  className={`match-row ${state}`}
                  onClick={() => setPickedLeft(p.left === pickedLeft ? null : p.left)}
                >
                  <span className="match-left" dir="auto">{p.left}</span>
                  <span className="match-badge">{chosen ?? '—'}</span>
                </button>
              );
            })}
          </div>
          {matchComplete && (
            <div className={`instant-feedback ${matchesRight(q, matches) ? 'is-correct' : 'is-incorrect'}`} aria-live="polite">
              <b>{matchesRight(q, matches) ? 'All matched' : `${q.pairs.filter(p => matches[p.left] === p.answer).length} of ${q.pairs.length} matched`}</b>
              <span dir="auto">Correct matching: {correctText(q)}</span>
            </div>
          )}
        </>
      ) : (
        <div className="answer-list">
          {q.type === 'mcq' && q.options?.map(o => (
            <button
              className={`answer-option ${given === o.option_id ? 'chosen' : ''}`}
              key={o.option_id}
              onClick={() => answer(o.option_id)}
              dir={dirOf(o.text)}
            >
              <span>{o.option_id}</span>
              <span className="answer-text" dir="auto">{o.text}</span>
              {given === o.option_id && <Check size={17} />}
            </button>
          ))}
          {q.type === 'true_false' && ['true', 'false'].map(a => (
            <button
              className={`answer-option ${given === a ? 'chosen' : ''}`}
              key={a}
              onClick={() => answer(a)}
            >
              <span>{a === 'true' ? 'T' : 'F'}</span>
              <span className="answer-text" dir="auto">{a === 'true' ? 'True' : 'False'}</span>
              {given === a && <Check size={17} />}
            </button>
          ))}
          {q.type === 'essay' && (
            <>
              <label className="essay-label" htmlFor="essay">
                Your response <span>Self-reviewed · no automatic grading</span>
              </label>
              <textarea
                id="essay"
                rows={7}
                dir={dirOf(q.question_text)}
                value={given ?? ''}
                onChange={e => answer(e.target.value)}
                placeholder="Write your answer…"
              />
            </>
          )}
        </div>
      )}

      {q.type === 'essay' && (
        <div className="essay-review">
          {!revealed[q.question_id] ? (
            <button className="outline" onClick={() => setRevealed({ ...revealed, [q.question_id]: true })}>
              <Eye size={16} /> Show the answer
            </button>
          ) : (
            <div className="instant-feedback is-correct">
              <b>Model answer</b>
              <span dir="auto">{q.model_answer || 'No model answer in the source file.'}</span>
              {q.mark_points?.length ? (
                <>
                  <b className="points-title">What the examiner looks for</b>
                  <ul className="points" dir="auto">
                    {q.mark_points.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </>
              ) : null}
              <div className="self-mark">
                <span>How did you do?</span>
                {(['got', 'partly', 'no'] as SelfMark[]).map(value => (
                  <button
                    type="button"
                    key={value}
                    className={selfMark === value ? 'chosen' : ''}
                    onClick={() => mark(value)}
                  >
                    {SELF_LABEL[value]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {q.type !== 'essay' && q.type !== 'matching' && answered && (
        <div className={`instant-feedback ${isCorrect(q, given) ? 'is-correct' : 'is-incorrect'}`} aria-live="polite">
          <b>{isCorrect(q, given) ? 'Correct' : 'Not quite'}</b>
          <span dir="auto">Correct answer: {correctText(q)}</span>
          {q.explanation && <p dir="auto">{q.explanation}</p>}
          {q.note && <p className="note" dir="auto">{q.note}</p>}
        </div>
      )}

      <div className="quiz-controls">
        <button className="outline" disabled={index === 0} onClick={() => update({ index: index - 1 })}>
          <ArrowLeft size={16} /> Previous
        </button>
        <span>{Object.keys(session.answers).length + Object.keys(session.matches ?? {}).length} answered</span>
        {index < quiz.length - 1 ? (
          <button className="primary" onClick={() => update({ index: index + 1 })}>Next <ArrowRight size={16} /></button>
        ) : (
          <button className="primary" onClick={finish}>Finish practice <Check size={16} /></button>
        )}
      </div>

      {zoom && (
        <div className="modal-back" role="dialog" aria-modal="true" onClick={() => setZoom(null)}>
          <div className="figure-zoom" onClick={e => e.stopPropagation()}>
            <img src={zoom} alt="Question figure, full size" />
            <button className="outline" onClick={() => setZoom(null)}><X size={16} /> Close</button>
          </div>
        </div>
      )}
    </section>
  );
}
