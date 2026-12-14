export type Option = { option_id: string; text: string };

export type Question = {
  question_id: string;
  type: 'mcq' | 'true_false' | 'essay';
  difficulty?: string | null;
  question_text: string;
  options?: Option[];
  correct_answer?: string | boolean;
  explanation?: string;
  model_answer?: string | null;
  max_score?: number;
  source?: { lecture?: string; topic?: string; page?: number | null; slide?: number | null };
  approval_status?: string;
  review_notes?: string[];
  lang: 'en' | 'ar';
  origin: 'zanqa' | 'exam-banks';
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
  index: number;
  startedAt: string;
};

export type FinishedSession = {
  slug: string;
  ids: string[];
  answers: Record<string, string>;
  score: number;
  total: number;
  finishedAt: string;
};
