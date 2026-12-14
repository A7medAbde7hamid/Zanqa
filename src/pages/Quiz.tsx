import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { navigate } from '../router';
import { dirOf, questionById } from '../data';
import { addHistory, clearSession, getSession, recordAnswer, saveLastSession, saveSession } from '../store';
import type { Question, QuizSession, Subject } from '../types';

const correctText = (q: Question): string => {
  if (q.type === 'true_false') return q.correct_answer === true ? 'True' : 'False';
  if (q.type === 'mcq') {
    const opt = q.options?.find(o => o.option_id === String(q.correct_answer));
    return opt ? `${opt.option_id} — ${opt.text}` : String(q.correct_answer ?? '');
  }
  return '';
};

const isCorrect = (q: Question, answer: string | undefined): boolean => {
  if (answer === undefined) return false;
  if (q.type === 'true_false') return String(q.correct_answer) === answer;
  return String(q.correct_answer) === answer;
};

export default function Quiz({ subject }: { subject: Subject }) {
  const map = useMemo(() => questionById(subject), [subject]);
  const [session, setSession] = useState<QuizSession | null>(() => {
    const saved = getSession();
    return saved && saved.slug === subject.slug ? saved : null;
  });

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
    const score = graded.filter(item => isCorrect(item, session.answers[item.question_id])).length;
    for (const item of quiz) {
      const given = session.answers[item.question_id];
      if (given === undefined || item.type === 'essay') continue;
      recordAnswer(subject.slug, item.question_id, isCorrect(item, given));
    }
    addHistory({ score, total: graded.length, course: subject.name, date: new Date().toISOString() });
    saveLastSession({
      slug: subject.slug,
      ids: session.ids,
      answers: session.answers,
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
        <span>{q.difficulty ? q.difficulty.toUpperCase() : q.type === 'essay' ? 'WRITTEN' : 'PRACTICE'}</span>
      </div>
      <h1 className="question" dir={dirOf(q.question_text)}>{q.question_text}</h1>
      {q.source?.lecture && q.source.lecture !== 'Added practice' && (
        <p className="source-line" dir="auto">
          {q.source.lecture}{q.source.topic && q.source.topic !== q.source.lecture ? ` · ${q.source.topic}` : ''}
        </p>
      )}
      {(q.tags?.length || q.note) ? (
        <div className="question-tags">
          {q.tags?.map(tag => <span className="tag" key={tag}>{tag.replace(/-/g, ' ')}</span>)}
        </div>
      ) : null}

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
            <span className="answer-text">{a === 'true' ? 'True' : 'False'}</span>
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

      {q.type !== 'essay' && answered && (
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
        <span>{Object.keys(session.answers).length} answered</span>
        {index < quiz.length - 1 ? (
          <button className="primary" onClick={() => update({ index: index + 1 })}>Next <ArrowRight size={16} /></button>
        ) : (
          <button className="primary" onClick={finish}>Finish practice <Check size={16} /></button>
        )}
      </div>
    </section>
  );
}
