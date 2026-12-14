import { ArrowRight, BookOpen, Clock3, Sparkles, Target } from 'lucide-react';
import { useState } from 'react';
import { navigate } from '../router';
import { getHistory } from '../store';
import { materialsFor, subjects, totals } from '../data';
import videosJson from '../data/videos.json';
import { useStoreTick } from '../router';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

type Video = { title: string; driveId: string; duration: string; seconds: number; sizeMb: number; embed: string; open: string };
const MIXED = (videosJson as { mixed?: Video[] }).mixed ?? [];

export default function Home() {
  useStoreTick();
  const [openVideo, setOpenVideo] = useState<number | null>(null);
  const done = getHistory();
  const last = done[0];
  const lastSubject = last ? subjects.find(s => s.name === last.course) : undefined;

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={15} /> A calmer way to study</div>
          <h1>Make room for<br /><em>understanding.</em></h1>
          <p>Find your lectures, practice what matters, and keep your progress close.</p>
          <button className="primary" onClick={() => navigate('/courses')}>Browse courses <ArrowRight size={17} /></button>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="sun" />
          <div className="book book-back" />
          <div className="book book-front">
            <div className="book-lines" />
            <span>FIELD<br />NOTES<br /><b>01—08</b></span>
          </div>
          <span className="art-label">YOUR NEXT<br />GOOD SESSION</span>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="eyebrow">PICK UP WHERE YOU LEFT OFF</div>
            <h2>{done.length ? 'Continue studying' : 'Your courses'}</h2>
          </div>
          <button className="text-button" onClick={() => navigate('/courses')}>All courses <ArrowRight size={16} /></button>
        </div>
        {lastSubject && last && (
          <button className="continue-card" onClick={() => navigate(`/c/${lastSubject.slug}/practice`)}>
            <span className="continue-icon"><BookOpen /></span>
            <span>
              <b>{lastSubject.name}</b>
              <small>Last session · {new Date(last.date).toLocaleDateString()}</small>
            </span>
            <ArrowRight className="end" />
          </button>
        )}
        <div className="course-grid">
          {subjects.slice(0, 4).map((s, i) => (
            <button className="course-card" key={s.slug} onClick={() => navigate(`/c/${s.slug}`)}>
              <div className={`course-index tone-${i % 4}`}>{String(i + 1).padStart(2, '0')}</div>
              <span className="course-name">{s.name}</span>
              <span className="course-meta">{plural(s.questions, 'question')} <i>·</i> {plural(materialsFor(s.key).length, 'material')}</span>
              <ArrowRight className="course-arrow" size={18} />
            </button>
          ))}
        </div>
      </section>

      {MIXED.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <div className="eyebrow">ACROSS ALL FOUR BANKS</div>
              <h2>Mixed practice</h2>
            </div>
          </div>
          <p className="page-intro" style={{ margin: '-6px 0 14px' }}>
            {plural(MIXED.length, 'video')} · {Math.round(MIXED.reduce((n, v) => n + v.seconds, 0) / 60)} minutes.
            Worked questions from the four banks, plus a mixed revision pass.
          </p>
          <div className="video-list">
            {MIXED.map((v, i) => (
              <article className="video-card" key={v.driveId}>
                <div className="video-top">
                  <span className="video-num">{String(i + 1).padStart(2, '0')}</span>
                  <div className="video-text">
                    <b dir="auto">{v.title}</b>
                    <small>{v.duration} · {v.sizeMb} MB</small>
                  </div>
                  <button className="primary" onClick={() => setOpenVideo(openVideo === i ? null : i)}>
                    {openVideo === i ? 'Hide' : 'Watch'}
                  </button>
                </div>
                {openVideo === i && (
                  <>
                    <div className="video-frame">
                      <iframe src={v.embed} title={v.title} loading="lazy" allow="autoplay; fullscreen" allowFullScreen />
                    </div>
                    <p className="video-note">
                      Opens inside the page. <a href={v.open} target="_blank" rel="noopener">Open in Drive</a>
                    </p>
                  </>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="stat-row">
        <div><span className="stat-icon"><BookOpen /></span><b>{totals.subjects}</b><small>courses ready</small></div>
        <div><span className="stat-icon coral"><Target /></span><b>{totals.questions}</b><small>practice questions</small></div>
        <div><span className="stat-icon gold"><Clock3 /></span><b>{totals.materials}</b><small>study materials</small></div>
      </section>
      <p className="local-note">Your progress stays on this device. It doesn’t sync between devices.</p>
    </>
  );
}
