export type Option = { option_id: string; text?: string; image?: string };

/** One line of a matching question: the item on the left and the letter it matches. */
export type Pair = { left: string; answer: string };

/** How the student judged their own written answer. */
export type SelfMark = 'got' | 'partly' | 'no';

export type Question = {
  question_id: string;
  type: 'mcq' | 'true_false' | 'essay' | 'matching';
  difficulty?: string | null;
  question_text: string;
  options?: Option[];
  pairs?: Pair[];
  correct_answer?: string | boolean;
  explanation?: string;
  image?: string | null;
  image_alt?: string;
  model_answer?: string | null;
  mark_points?: string[];
  max_score?: number;
  source?: { lecture?: string; topic?: string; page?: number | null; slide?: number | null };
  approval_status?: string;
  review_notes?: string[];
  lang: 'en' | 'ar';
  origin: 'zanqa' | 'exam-banks' | 'ait304' | 'es-bank';
  tags?: string[];
  note?: string;
};

export type Topic = { topic_name: string; questions: Question[] };
export type Lecture = { lecture_number: number; lecture_title: string; topics: Topic[] };
export type Table = { title: string; columns: string[]; rows: string[][] };

export type Subject = {
  slug: string;
  key: string;
  name: string;
  nameAr: string;
  when: string | null;
  room: string | null;
  past: boolean;
  primaryLang: 'en' | 'ar';
  langs: Record<string, number>;
  lectures: Lecture[];
  tables: Table[];
};

export type SubjectEntry = {
  slug: string;
  key: string;
  name: string;
  nameAr: string;
  when: string | null;
  room: string | null;
  past: boolean;
  primaryLang: 'en' | 'ar';
  langs: Record<string, number>;
  questions: number;
  lectures: string[];
  tables: number;
  essays: number;
};

export type Material = {
  path: string;
  folder: string;
  file: string;
  ext: string;
  size: number;
  url: string;
};

export type SessionRecord = { score: number; total: number; course: string; date: string };

export type QStat = { seen: number; correct: number; wrong: number; last: 'correct' | 'wrong'; at: string };

export type QuizSession = {
  slug: string;
  ids: string[];
  answers: Record<string, string>;
  /** question id -> (left item -> chosen letter) for matching questions. */
  matches?: Record<string, Record<string, string>>;
  /** question id -> the student's own mark on a written answer. */
  selfMarks?: Record<string, SelfMark>;
  index: number;
  startedAt: string;
};

export type FinishedSession = {
  slug: string;
  ids: string[];
  answers: Record<string, string>;
  matches?: Record<string, Record<string, string>>;
  selfMarks?: Record<string, SelfMark>;
  score: number;
  total: number;
  finishedAt: string;
};
