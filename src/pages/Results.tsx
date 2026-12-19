import { useMemo } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { navigate } from '../router';
import { dirOf, questionById } from '../data';
import { getLastSession, saveSession } from '../store';
import type { Question, SelfMark, Subject } from '../types';

const correctText = (q: Question): string => {
  if (q.type === 'true_false') return q.correct_answer === true ? 'True' : 'False';
  if (q.type === 'mcq') {
    const opt = q.options?.find(o => o.option_id === String(q.correct_answer));
    return opt ? `${opt.option_id} — ${opt.text}` : String(q.correct_answer ?? '');
  }
  if (q.type === 'matching') return (q.pairs ?? []).map(p => `${p.left} → ${p.answer}`).join(' · ');
  return '';
};

const matchesRight = (q: Question, chosen: Record<string, string> | undefined): boolean => {
  if (!q.pairs?.length || !chosen) return false;
  return q.pairs.every(p => chosen[p.left] === p.answer);
};

const givenText = (q: Question, given?: string, chosen?: Record<string, string>): string => {
  if (q.type === 'matching') {
    if (!chosen) return 'Not answered';
    return (q.pairs ?? []).map(p => `${p.left} → ${chosen[p.left] ?? '—'}`).join(' · ');
  }
  if (!given) return 'Not answered';
  if (q.type === 'mcq') {
    const opt = q.options?.find(o => o.option_id === given);
    return opt ? `${opt.option_id} — ${opt.text}` : given;
  }
  return given;
};

const SELF_LABEL: Record<SelfMark, string> = { got: 'Got it', partly: 'Partly', no: 'Not yet' };

export default function Results({ subject }: { subject: Subject }) {
  const map = useMemo(() => questionById(subject), [subject]);
  const last = getLastSession();
  const session = last && last.slug === subject.slug ? last : null;

  if (!session) {
    return (
      <section className="page results">
        <div className="eyebrow">NO SESSION YET</div>
        <h1 className="page-title">Nothing to review.</h1>
        <p className="page-intro">Start a practice session and your results will show up here.</p>
        <button className="primary" onClick={() => navigate(`/c/${subject.slug}/practice`)}>Build a session <ArrowRight size={16} /></button>
      </section>
    );
  }

  const quiz = session.ids.map(id => map.get(id)).filter((q): q is Question => !!q);
  const graded = quiz.filter(q => q.type !== 'essay');
  const isRight = (item: Question): boolean =>
    item.type === 'matching'
      ? matchesRight(item, session.matches?.[item.question_id])
      : String(item.correct_answer) === session.answers[item.question_id];
  const wrong = graded.filter(item => !isRight(item));
  const written = quiz.filter(q => q.type === 'essay');
  const marked = written.filter(q => session.selfMarks?.[q.question_id]);
  const tally = { got: 0, partly: 0, no: 0 } as Record<SelfMark, number>;
  for (const q of marked) tally[session.selfMarks![q.question_id]] += 1;

  const retry = (ids: string[]) => {
    saveSession({ slug: subject.slug, ids, answers: {}, index: 0, startedAt: new Date().toISOString() });
    navigate(`/c/${subject.slug}/quiz`);
  };

  return (
    <section className="page results">
      <span className="result-icon"><Check size={28} /></span>
      <div className="eyebrow">SESSION COMPLETE</div>
      <h1 className="page-title">Good work showing up.</h1>
      <p className="page-intro">Your progress is saved on this device.</p>
      <div className="result-card">
        <b>{graded.length ? `${session.score} / ${graded.length}` : 'Self-review'}</b>
        <span>{written.length ? 'Marked automatically · written answers self-reviewed' : 'Correct answers'}</span>
      </div>
      {written.length > 0 && (
        <p className="self-summary">
          {marked.length
            ? `Written answers you marked: ${tally.got} got it · ${tally.partly} partly · ${tally.no} not yet`
            : `${written.length} written answer${written.length === 1 ? '' : 's'} — nothing marked yet.`}
        </p>
      )}
      <div className="review-list">
        {quiz.map((item, i) => {
          const given = session.answers[item.question_id];
          const chosen = session.matches?.[item.question_id];
          const ok = isRight(item);
          const selfMark = session.selfMarks?.[item.question_id];
          return (
            <article className="review-item" key={item.question_id}>
              <b dir="auto">{String(i + 1).padStart(2, '0')} · {item.question_text}</b>
              <p dir="auto">Your answer: {givenText(item, given, chosen)}</p>
              {item.type === 'essay' ? (
                <details>
                  <summary>Review guidance and model answer</summary>
                  {selfMark && <p className="self-tag">You marked this: {SELF_LABEL[selfMark]}</p>}
                  <p dir="auto">{item.model_answer || 'Use the lecture notes to review your response.'}</p>
                  {item.mark_points?.length ? (
                    <ul className="points" dir="auto">
                      {item.mark_points.map((p, k) => <li key={k}>{p}</li>)}
                    </ul>
                  ) : null}
                  {item.note && <small dir="auto">{item.note}</small>}
                </details>
              ) : (
                <>
                  <p className={ok ? 'correct' : 'incorrect'} dir="auto">Correct answer: {correctText(item)}</p>
                  {item.explanation && <small dir="auto">{item.explanation}</small>}
                </>
              )}
            </article>
          );
        })}
      </div>
      <div className="button-row">
        {wrong.length > 0 && (
          <button className="primary" onClick={() => retry(wrong.map(q => q.question_id))}>
            Retry {wrong.length} incorrect <ArrowRight size={16} />
          </button>
        )}
        <button className="outline" onClick={() => retry(session.ids)}>Repeat quiz</button>
        <button className="outline" onClick={() => navigate(`/c/${subject.slug}/lectures`)}>Review lectures</button>
      </div>
    </section>
  );
}
