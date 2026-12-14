import indexJson from './data/subjects.index.json';
import manifest from '../lecture-manifest.json';
import type { Material, Question, Subject, SubjectEntry } from './types';

export const subjects: SubjectEntry[] = (indexJson as { subjects: SubjectEntry[] }).subjects;

export const bySlug = (slug: string): SubjectEntry | undefined => subjects.find(s => s.slug === slug);

const loaders = import.meta.glob('./data/subjects/*.json');

export async function loadSubject(slug: string): Promise<Subject> {
  const key = `./data/subjects/${slug}.json`;
  const loader = loaders[key];
  if (!loader) throw new Error('unknown subject ' + slug);
  const mod = (await loader()) as { default: Subject };
  return mod.default;
}

/** Lecture folder on disk -> subject key in the generated data. */
const FOLDER: Record<string, string> = {
  AI: 'Artificial Intelligence',
  'Ai App': 'AI Applications',
  DS: 'Data Science',
  ES: 'Expert Systems',
  HaS: 'Health and Safety',
  HoT: 'History of Technology',
  Java: 'Java Programming',
  PoT: 'Introduction to Technology'
};

const assetUrl = (p: string) =>
  import.meta.env.BASE_URL + p.split('/').map(encodeURIComponent).join('/');

export const materials: Material[] = (manifest as Omit<Material, 'url'>[]).map(item => ({
  ...item,
  url: assetUrl(item.path)
}));

export function materialsFor(key: string): Material[] {
  return materials.filter(m => FOLDER[m.folder] === key);
}

export const allQuestions = (s: Subject): Question[] =>
  s.lectures.flatMap(l => l.topics.flatMap(t => t.questions));

export const questionById = (s: Subject): Map<string, Question> =>
  new Map(allQuestions(s).map(q => [q.question_id, q]));

export const lectureTitles = (s: Subject): string[] =>
  s.lectures.map(l => l.lecture_title);

export const totals = {
  subjects: subjects.length,
  questions: subjects.reduce((n, s) => n + s.questions, 0),
  materials: materials.length,
  tables: subjects.reduce((n, s) => n + s.tables, 0)
};

/** Text direction for a block of text. */
export const dirOf = (text?: string | null): 'rtl' | 'ltr' =>
  /[\u0600-\u06FF]/.test(String(text ?? '')) ? 'rtl' : 'ltr';
