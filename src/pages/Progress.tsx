import { useState } from 'react';
import { ArrowRight, Target } from 'lucide-react';
import { navigate, useStoreTick } from '../router';
import { subjects } from '../data';
import { clearHistory, clearStats, getHistory, subjectProgress } from '../store';

export default function Progress() {
  useStoreTick();
  const [showClear, setShowClear] = useState(false);
  const done = getHistory();

  return (
    <section className="page">
      <div className="eyebrow">YOUR DEVICE</div>
      <h1 className="page-title">Progress, kept close.</h1>
      <p className="page-intro">Sessions are saved in this browser and don’t sync between devices.</p>

      <div className="course-grid progress-grid">
        {subjects.map(s => {
          const p = subjectProgress(s.slug);
          const pct = s.questions ? Math.round(((p.correct) / s.questions) * 100) : 0;
          return (
            <button className="course-card" key={s.slug} onClick={() => navigate(`/c/${s.slug}/progress`)}>
              <span className="course-name">{s.name}</span>
              <span className="course-meta">
                {p.seen ? <>{p.correct} correct · {p.wrong} to review</> : 'Not started yet'}
              </span>
              <span className="bar"><i style={{ width: `${pct}%` }} /></span>
            </button>
          );
        })}
      </div>

      <div className="list-head"><div><h2>Session history</h2><p>Your last 30 sessions, newest first.</p></div></div>
      <div className="history-list">
        {done.map((d, i) => {
          const s = subjects.find(x => x.name === d.course);
          return (
            <button
              className="history-item"
              key={i}
              onClick={() => s && navigate(`/c/${s.slug}/progress`)}
              disabled={!s}
            >
              <span className="history-badge">{d.total ? Math.round(d.score / d.total * 100) + '%' : '—'}</span>
              <span><b>{d.course}</b><small>{new Date(d.date).toLocaleString()}</small></span>
              <ArrowRight className="end" />
            </button>
          );
        })}
        {done.length === 0 && (
          <div className="empty">
            <Target size={24} />
            <b>Your first session starts here.</b>
            <p>Finish a practice quiz and your progress will show up here.</p>
          </div>
        )}
      </div>
      {done.length > 0 && <button className="clear" onClick={() => setShowClear(true)}>Clear local history</button>}

      {showClear && (
        <div className="modal-back" role="presentation" onClick={() => setShowClear(false)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            onClick={e => e.stopPropagation()}
          >
            <h2 id="dialog-title">Clear your study history?</h2>
            <p>This removes saved sessions and per-question progress from this device. This can’t be undone.</p>
            <div className="button-row">
              <button className="outline" onClick={() => setShowClear(false)}>Keep history</button>
              <button
                className="primary danger"
                onClick={() => {
                  clearHistory();
                  clearStats();
                  setShowClear(false);
                }}
              >
                Clear history
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
