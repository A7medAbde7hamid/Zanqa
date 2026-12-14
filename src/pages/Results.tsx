import { useMemo } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { navigate } from '../router';
import { dirOf, questionById } from '../data';
import { getLastSession, saveSession } from '../store';
import type { Question, Subject } from '../types';

const correctText = (q: Question): string => {
  if (q.type === 'true_false') return q.correct_answer === true ? 'True' : 'False';
  if (q.type === 'mcq') {
    const opt = q.options?.find(o => o.option_id === String(q.correct_answer));
    return opt ? `${opt.option_id} — ${opt.text}` : String(q.correct_answer ?? '');
  }
  return '';
};

const givenText = (q: Question, given?: string): string => {
  if (!given) return 'Not answered';
  if (q.type === 'mcq') {
    const opt = q.options?.find(o => o.option_id === given);
    return opt ? `${opt.option_id} — ${opt.text}` : given;
  }
  return given;
};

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
  const wrong = quiz.filter(q => q.type !== 'essay' && String(q.correct_answer) !== session.answers[q.question_id]);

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
        <span>{quiz.some(q => q.type === 'essay') ? 'Essay responses need your review.' : 'Correct answers'}</span>
      </div>
      <div className="review-list">
        {quiz.map((item, i) => {
          const given = session.answers[item.question_id];
          const ok = String(item.correct_answer) === given;
          return (
            <article className="review-item" key={item.question_id}>
              <b dir="auto">{String(i + 1).padStart(2, '0')} · {item.question_text}</b>
              <p dir="auto">Your answer: {givenText(item, given)}</p>
              {item.type === 'essay' ? (
                <details>
                  <summary>Review guidance and model answer</summary>
                  <p dir="auto">{item.model_answer || 'Use the lecture notes to review your response.'}</p>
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
