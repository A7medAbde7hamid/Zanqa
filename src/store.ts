import type { FinishedSession, QStat, QuizSession, SelfMark, SessionRecord } from './types';

const HISTORY_KEY = 'zanqa-history'; // unchanged on purpose: existing sessions must survive
const STATS_KEY = 'zanqa-qstats';
const SESSION_KEY = 'zanqa-session';
const LAST_KEY = 'zanqa-last-session';

/** Course names this app used to write into zanqa-history. */
const LEGACY_NAMES: Record<string, string> = {
  'تاريخ التكنولوجيا': 'History of Technology'
};

const listeners = new Set<() => void>();
export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const emit = () => listeners.forEach(fn => fn());

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: keep the session in memory only */
  }
}

export function getHistory(): SessionRecord[] {
  return read<SessionRecord[]>(HISTORY_KEY, []).map(h => ({
    ...h,
    course: LEGACY_NAMES[h.course] ?? h.course
  }));
}

export function addHistory(record: SessionRecord): void {
  const next = [record, ...getHistory()].slice(0, 30);
  write(HISTORY_KEY, next);
  emit();
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

type Stats = Record<string, QStat>;

export function getStats(): Stats {
  return read<Stats>(STATS_KEY, {});
}

export function recordAnswer(slug: string, questionId: string, correct: boolean): void {
  const stats = getStats();
  const key = `${slug}:${questionId}`;
  const prev = stats[key] ?? { seen: 0, correct: 0, wrong: 0, last: 'correct' as const, at: '' };
  stats[key] = {
    seen: prev.seen + 1,
    correct: prev.correct + (correct ? 1 : 0),
    wrong: prev.wrong + (correct ? 0 : 1),
    last: correct ? 'correct' : 'wrong',
    at: new Date().toISOString()
  };
  write(STATS_KEY, stats);
  emit();
}

/** Questions whose most recent answer was wrong, for one subject. */
export function wrongIds(slug: string): string[] {
  return Object.entries(getStats())
    .filter(([key, stat]) => key.startsWith(slug + ':') && stat.last === 'wrong')
    .map(([key]) => key.slice(slug.length + 1));
}

export function subjectProgress(slug: string): { correct: number; wrong: number; seen: number } {
  let correct = 0;
  let wrong = 0;
  let seen = 0;
  for (const [key, stat] of Object.entries(getStats())) {
    if (!key.startsWith(slug + ':')) continue;
    seen += 1;
    if (stat.last === 'correct') correct += 1;
    else wrong += 1;
  }
  return { correct, wrong, seen };
}

export function clearStats(): void {
  try {
    localStorage.removeItem(STATS_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

/* ---- self marks: how the student judged their own written answer ---- */

const SELF_KEY = 'zanqa-selfmarks';

export function getSelfMarks(): Record<string, SelfMark> {
  return read<Record<string, SelfMark>>(SELF_KEY, {});
}

export function recordSelfMark(slug: string, questionId: string, mark: SelfMark): void {
  const all = getSelfMarks();
  all[`${slug}:${questionId}`] = mark;
  write(SELF_KEY, all);
  emit();
}

/** How many written questions in one subject the student marked themselves. */
export function selfMarkCounts(slug: string): { got: number; partly: number; no: number } {
  const out = { got: 0, partly: 0, no: 0 };
  for (const [key, mark] of Object.entries(getSelfMarks())) {
    if (!key.startsWith(slug + ':')) continue;
    out[mark] += 1;
  }
  return out;
}

export function getSession(): QuizSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as QuizSession) : null;
  } catch {
    return null;
  }
}
export function saveSession(session: QuizSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}
export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function getLastSession(): FinishedSession | null {
  return read<FinishedSession | null>(LAST_KEY, null);
}
export function saveLastSession(session: FinishedSession): void {
  write(LAST_KEY, session);
}
