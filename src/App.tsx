import { useEffect, useState } from 'react';
import { Home as HomeIcon, Library, Target } from 'lucide-react';
import { navigate, useRoute } from './router';
import { bySlug, loadSubject } from './data';
import type { Subject } from './types';
import HomePage from './pages/Home';
import CoursesPage from './pages/Courses';
import CoursePage from './pages/Course';
import QuizPage from './pages/Quiz';
import ResultsPage from './pages/Results';
import ProgressPage from './pages/Progress';

export default function App() {
  const route = useRoute();
  const parts = route.split('/').filter(Boolean);
  const slug = parts[0] === 'c' ? parts[1] : undefined;
  const section = (parts[2] ?? 'lectures').toLowerCase();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    if (!slug) {
      setSubject(null);
      return;
    }
    if (subject?.slug === slug) return;
    if (!bySlug(slug)) {
      setFailed(true);
      return;
    }
    setFailed(false);
    loadSubject(slug)
      .then(s => live && setSubject(s))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [slug, subject?.slug]);

  const active = parts[0] === 'courses' || slug ? 'courses' : parts[0] === 'progress' ? 'progress' : 'home';

  let body: JSX.Element;
  if (!parts.length) body = <HomePage />;
  else if (parts[0] === 'courses') body = <CoursesPage />;
  else if (parts[0] === 'progress') body = <ProgressPage />;
  else if (slug) {
    if (failed) body = <section className="page"><h1 className="page-title">Course not found.</h1><button className="primary" onClick={() => navigate('/courses')}>All courses</button></section>;
    else if (!subject || subject.slug !== slug) body = <section className="page"><div className="empty">Loading course…</div></section>;
    else if (section === 'quiz') body = <QuizPage subject={subject} />;
    else if (section === 'results') body = <ResultsPage subject={subject} />;
    else body = <CoursePage subject={subject} tab={section} />;
  } else body = <section className="page"><h1 className="page-title">Page not found.</h1><button className="primary" onClick={() => navigate('/')}>Go home</button></section>;

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => navigate('/')} aria-label="ZANQA home">
          <span className="brandmark">z.</span>
          <span>ZANQA</span>
        </button>
        <nav aria-label="Main navigation">
          <button className={active === 'home' ? 'active' : ''} onClick={() => navigate('/')}><HomeIcon size={17} />Home</button>
          <button className={active === 'courses' ? 'active' : ''} onClick={() => navigate('/courses')}><Library size={17} />Courses</button>
          <button className={active === 'progress' ? 'active' : ''} onClick={() => navigate('/progress')}><Target size={17} />Progress</button>
        </nav>
        <button className="today" onClick={() => navigate('/progress')}><span className="status-dot" />Your study space</button>
      </header>
      <main>{body}</main>
      <footer>
        <span className="brandmark mini">z.</span>
        <span>ZANQA · A little more clarity, every day.</span>
        <button onClick={() => navigate('/courses')}>Browse courses</button>
      </footer>
    </div>
  );
}
