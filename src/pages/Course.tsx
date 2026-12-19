import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, FileText, Headphones, ListFilter } from 'lucide-react';
import { navigate } from '../router';
import { dirOf, lectureTitles, materialsFor } from '../data';
import { getHistory, saveSession, selfMarkCounts, subjectProgress, wrongIds } from '../store';
import videosJson from '../data/videos.json';
import type { Question, Subject } from '../types';

type Props = { subject: Subject; tab: string };

type Video = { title: string; driveId: string; duration: string; seconds: number; sizeMb: number; embed: string; open: string };
const VIDEOS = (videosJson as { bySubject: Record<string, Video[]> }).bySubject;
const VIDEO_KEY: Record<string, string> = {
  'health-and-safety': 'safety',
  'history-of-technology': 'history',
  'expert-systems': 'expert',
  'introduction-to-technology': 'principles',
  'ai-app': 'aiapps',
  ai: 'ai',
  java: 'java',
  'data-science': 'datasci'
};
const videosFor = (slug: string): Video[] => VIDEOS[VIDEO_KEY[slug]] ?? [];

const iconFor = (ext: string) => (ext === 'mp4' ? Headphones : FileText);

/** "2026-12-16T09:00:00+02:00" -> "WED 16 DEC · 09:00" (Cairo time). */
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const formatWhen = (when: string | null): string | null => {
  if (!when) return null;
  const date = new Date(when);
  if (Number.isNaN(date.getTime())) return when;
  const text = date.toLocaleString('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    hour12: false, timeZone: 'Africa/Cairo'
  });
  return text.replace(',', ' ·').toUpperCase();
};

export default function Course({ subject, tab }: Props) {
  const materials = materialsFor(subject.key);
  const questions = useMemo(
    () => subject.lectures.flatMap(l => l.topics.flatMap(t => t.questions)),
    [subject]
  );
  const lectures = lectureTitles(subject);
  const hasBothLangs = (subject.langs.en ?? 0) > 0 && (subject.langs.ar ?? 0) > 0;
  const [kind, setKind] = useState('mixed');
  const [lecture, setLecture] = useState('all');
  const [lang, setLang] = useState<string>(hasBothLangs ? subject.primaryLang : 'all');
  const [limit, setLimit] = useState(10);
  const [fileFilter, setFileFilter] = useState('all');
  const [openVideo, setOpenVideo] = useState<number | null>(null);
  const videos = videosFor(subject.slug);

  const filtered = questions.filter(q => {
    if (kind !== 'mixed' && q.type !== kind) return false;
    if (lecture !== 'all' && q.source?.lecture !== lecture) return false;
    if (lang !== 'all' && q.lang !== lang) return false;
    return true;
  });
  const wrong = wrongIds(subject.slug);
  const progress = subjectProgress(subject.slug);
  const marks = selfMarkCounts(subject.slug);
  const sessions = getHistory().filter(h => h.course === subject.name);

  const start = (ids?: string[]) => {
    const pool = ids ?? filtered.map(q => q.question_id);
    if (pool.length === 0) {
      alert('No questions match these choices. Try Mixed or All lectures.');
      return;
    }
    const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, ids ? pool.length : limit);
    saveSession({ slug: subject.slug, ids: picked, answers: {}, index: 0, startedAt: new Date().toISOString() });
    navigate(`/c/${subject.slug}/quiz`);
  };

  const openAsset = (url: string) => {
    const w = window.open(url, '_blank', 'noopener');
    if (!w) window.location.href = url;
  };

  const tabs = ['Lectures', 'Practice', ...(subject.tables.length ? ['Tables'] : []), ...(videos.length ? ['Videos'] : []), 'Progress'];

  return (
    <section className="page">
      <button className="back" onClick={() => navigate('/courses')}><ArrowLeft size={16} /> All courses</button>
      <div className="course-header">
        <div className="eyebrow">COURSE SPACE</div>
        <h1 className="page-title">{subject.name}</h1>
        {subject.when && <p className="course-when">{formatWhen(subject.when)}{subject.room ? ` · ${subject.room}` : ''}</p>}
        <p className="page-intro">Study materials and focused practice for your next session.</p>
        <div className="pills">
          <span>{plural(materials.length, 'material')}</span>
          <span>{plural(questions.length, 'question')}</span>
          {subject.tables.length ? <span>{plural(subject.tables.length, 'table')}</span> : null}
          {progress.seen ? <span>{progress.correct} correct · {progress.wrong} to review</span> : null}
        </div>
      </div>

      <div className="tabs" role="tablist">
        {tabs.map(t => (
          <button
            role="tab"
            aria-selected={tab.toLowerCase() === t.toLowerCase()}
            className={tab.toLowerCase() === t.toLowerCase() ? 'selected' : ''}
            onClick={() => navigate(`/c/${subject.slug}/${t.toLowerCase()}`)}
            key={t}
          >
            {t}{t === 'Progress' && wrong.length ? ` (${wrong.length})` : ''}
          </button>
        ))}
      </div>

      {tab === 'lectures' && (
        <>
          <div className="list-head">
            <div>
              <h2>Lecture library</h2>
              <p>Open a file to study. PDFs preview in your browser; other formats open or download.</p>
            </div>
            <div className="select-wrap">
              <ListFilter size={15} />
              <select value={fileFilter} onChange={e => setFileFilter(e.target.value)} aria-label="Filter materials">
                <option value="all">All files</option>
                <option value="pdf">PDF only</option>
                <option value="other">Slides &amp; docs</option>
              </select>
              <ChevronDown size={15} />
            </div>
          </div>
          <div className="material-list">
            {materials
              .filter(f => fileFilter === 'all' || (fileFilter === 'pdf' ? f.ext === 'pdf' : f.ext !== 'pdf'))
              .map(f => {
                const Icon = iconFor(f.ext);
                return (
                  <article className="material" key={f.path}>
                    <span className="material-icon"><Icon size={19} /></span>
                    <div className="material-text">
                      <b dir="auto">{f.file.replace(/\.[^.]+$/, '')}</b>
                      <small>{f.ext.toUpperCase()} · {Math.round(f.size / 1024)} KB</small>
                    </div>
                    <button className="outline small" onClick={() => openAsset(f.url)}>
                      {f.ext === 'pdf' ? 'Open' : 'Open / download'} <ArrowRight size={15} />
                    </button>
                  </article>
                );
              })}
            {materials.length === 0 && <div className="empty">No lecture files are mapped to this course yet.</div>}
          </div>
        </>
      )}

      {tab === 'practice' && (
        <div className="setup-card">
          <div className="eyebrow">BUILD A SESSION</div>
          <h2>Practice with purpose.</h2>
          <p>Choose what to include. Questions keep their original lecture and topic references.</p>
          <div className="setup-grid">
            <label>Question type
              <select value={kind} onChange={e => setKind(e.target.value)}>
                <option value="mixed">Mixed</option>
                <option value="mcq">Multiple choice</option>
                <option value="true_false">True / false</option>
                <option value="matching">Matching</option>
                <option value="essay">Essay</option>
              </select>
            </label>
            <label>Lecture
              <select value={lecture} onChange={e => setLecture(e.target.value)}>
                <option value="all">All</option>
                {lectures.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </label>
            {hasBothLangs && (
              <label>Language
                <select value={lang} onChange={e => setLang(e.target.value)}>
                  <option value="all">Both</option>
                  <option value="en">English</option>
                  <option value="ar">Arabic</option>
                </select>
              </label>
            )}
            <label>Question count
              <select value={limit} onChange={e => setLimit(+e.target.value)}>
                {[5, 10, 15, 20, 30, 40, 60, 80, 999].map(n => (
                  <option key={n} value={n}>{n === 999 ? 'All matching' : n}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="match-count">{filtered.length} questions match your filters</div>
          <div className="button-row">
            <button className="primary" onClick={() => start()}>Start practice <ArrowRight size={17} /></button>
            {wrong.length > 0 && (
              <button className="outline" onClick={() => start(wrong)}>Review {wrong.length} wrong <ArrowRight size={16} /></button>
            )}
          </div>
        </div>
      )}

      {tab === 'tables' && (
        <div className="tables-list">
          {subject.tables.map((table, i) => (
            <article className="table-card" key={i}>
              <h2 dir="auto">{table.title}</h2>
              <div className="table-scroll">
                <table dir={dirOf(table.title)}>
                  <thead>
                    <tr>{table.columns.map((c, j) => <th key={j} dir="auto">{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, r) => (
                      <tr key={r}>{row.map((cell, c) => <td key={c} dir="auto">{cell}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ))}
          {subject.tables.length === 0 && <div className="empty">No comparison tables for this course.</div>}
        </div>
      )}

      {tab === 'videos' && (
        <div className="video-list">
          <p className="page-intro" style={{ margin: '0 0 16px' }}>
            {plural(videos.length, 'video')} · {Math.round(videos.reduce((n, v) => n + v.seconds, 0) / 60)} minutes in total.
            They play here, in order.
          </p>
          {videos.map((v, i) => (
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
                    <iframe
                      src={v.embed}
                      title={v.title}
                      loading="lazy"
                      allow="autoplay; fullscreen"
                      allowFullScreen
                    />
                  </div>
                  <p className="video-note">
                    Opens inside the page. <a href={v.open} target="_blank" rel="noopener">Open in Drive</a>
                  </p>
                </>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === 'progress' && (
        <div className="history-list">
          <div className="progress-summary">
            <span><b>{progress.correct}</b> correct</span>
            <span><b>{progress.wrong}</b> to review</span>
            <span><b>{questions.length - progress.seen}</b> not started</span>
            {marks.got + marks.partly + marks.no > 0 && (
              <span><b>{marks.got + marks.partly + marks.no}</b> written self-marked</span>
            )}
          </div>
          {sessions.map((d, i) => (
            <div className="history-item" key={i}>
              <span className="history-badge">{d.total ? Math.round(d.score / d.total * 100) + '%' : '—'}</span>
              <span><b>Practice session</b><small>{new Date(d.date).toLocaleString()}</small></span>
            </div>
          ))}
          {sessions.length === 0 && <div className="empty">Your sessions for this course will appear here after you practice.</div>}
          {wrong.length > 0 && (
            <button className="outline" onClick={() => start(wrong)}>Review {wrong.length} wrong answers <ArrowRight size={16} /></button>
          )}
        </div>
      )}
    </section>
  );
}
