import { useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { navigate } from '../router';
import { materialsFor, subjects } from '../data';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function Courses() {
  const [search, setSearch] = useState('');
  const list = subjects.filter(s => {
    const q = search.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.nameAr.includes(search) || s.key.toLowerCase().includes(q);
  });

  return (
    <section className="page">
      <div className="eyebrow">THE COURSE SHELF</div>
      <h1 className="page-title">Find your subject.</h1>
      <p className="page-intro">Lectures and practice, together in one place.</p>
      <div className="searchbar">
        <Search size={19} />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search a course or code…"
          aria-label="Search courses"
        />
      </div>
      <div className="course-grid">
        {list.map((s, i) => (
          <button className="course-card" key={s.slug} onClick={() => navigate(`/c/${s.slug}`)}>
            <div className={`course-index tone-${i % 4}`}>{String(i + 1).padStart(2, '0')}</div>
            <span className="course-name">{s.name}</span>
            <span className="course-meta">
              {plural(s.questions, 'question')} <i>·</i> {plural(materialsFor(s.key).length, 'material')}
              {s.tables ? <> <i>·</i> {plural(s.tables, 'table')}</> : null}
            </span>
            <ArrowRight className="course-arrow" size={18} />
          </button>
        ))}
        {list.length === 0 && <div className="empty">No subject matches “{search}”.</div>}
      </div>
    </section>
  );
}
