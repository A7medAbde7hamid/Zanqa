#!/usr/bin/env node
/**
 * Merge ZANQA's own question banks (Sub/*.json) with the exam-banks set
 * (scripts/merge-input/exam-banks.json) into one generated file.
 *
 * Rules:
 *  - ZANQA's schema is the base. Its questions keep their identity, difficulty
 *    and lecture/topic source.
 *  - exam-banks questions only fill gaps. A question is a duplicate when the
 *    normalised stem AND the normalised option set both match; ZANQA's copy wins.
 *  - Same stem with different options is a different question: both are kept.
 *  - Tags, notes and comparison tables are preserved.
 *  - Nothing is invented: no difficulty invented, no answer changed.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const SUB_DIR = path.join(root, 'Sub');
const MINE = path.join(root, 'scripts/merge-input/exam-banks.json');
const DIR = path.join(root, 'src/data/subjects');
const INDEX = path.join(root, 'src/data/subjects.index.json');
const REPORT = path.join(root, 'scripts/merge-report.json');

const MAP = {
  safety:     { stem: 'Health and Safety',          name: 'Health and Safety',          ar: 'السلامة والصحة المهنية' },
  history:    { stem: 'History of Technology',      name: 'History of Technology',      ar: 'تاريخ التكنولوجيا' },
  expert:     { stem: 'Expert Systems',             name: 'Expert Systems',             ar: 'الأنظمة الخبيرة' },
  principles: { stem: 'Introduction to Technology', name: 'Introduction to Technology', ar: 'مبادئ التكنولوجيا' },
  aiapps:     { stem: 'Ai App',                     name: 'AI Applications',            ar: 'تطبيقات الذكاء الاصطناعي' },
  ai:         { stem: 'Ai',                         name: 'Artificial Intelligence',    ar: 'الذكاء الاصطناعي' },
  java:       { stem: 'Java',                       name: 'Java Programming',           ar: 'جافا' },
  datasci:    { stem: 'Data Science',               name: 'Data Science',               ar: 'أساسيات علم البيانات' }
};

const norm = s => String(s ?? '')
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();
const flat = s => String(s ?? '').replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
const hasArabic = s => /[\u0600-\u06FF]/.test(String(s ?? ''));

// Page headers that leaked in when a question-bank PDF was converted.
const HEADER = /\s*Question Bank\s*[–—-]\s*Introduction to Computer Programming\s*\(Java\)\s*$/i;

const REPLACE = new Set(['datasci']);

const report = { generatedAt: new Date().toISOString(), dropped: [], sameStem: [], cleaned: [], counts: {} };

const dedupeKey = q => {
  const opts = (q.options || []).map(o => norm(o.text ?? o)).sort().join(' | ');
  return norm(q.question_text ?? q.q) + '::' + opts;
};

// ---------- ZANQA side ----------
const theirs = {};
for (const file of fs.readdirSync(SUB_DIR).filter(f => f.endsWith('.json'))) {
  const stem = file.replace(/\.json$/, '');
  const raw = JSON.parse(fs.readFileSync(path.join(SUB_DIR, file), 'utf8'));
  const questions = [];
  for (const lec of raw.lectures) {
    for (const topic of lec.topics) {
      for (const q of topic.questions) {
        const qq = JSON.parse(JSON.stringify(q));
        qq.source = qq.source || {};
        const before = qq.question_text;
        qq.question_text = flat(String(before).replace(HEADER, ''));
        if (qq.question_text !== before) {
          report.cleaned.push({ bank: stem, id: qq.question_id, field: 'question_text', before: flat(before), after: qq.question_text });
        }
        for (const o of qq.options || []) {
          const b = o.text;
          o.text = flat(String(b).replace(HEADER, ''));
          if (o.text !== b) report.cleaned.push({ bank: stem, id: qq.question_id, field: 'option ' + o.option_id, before: b, after: o.text });
        }
        qq.lang = hasArabic(qq.question_text) ? 'ar' : 'en';
        qq.origin = qq.origin || 'zanqa';
        qq.tags = qq.tags || [];
        questions.push({ lec, topic, q: qq });
      }
    }
  }
  theirs[stem] = { raw, questions };
}

// ---------- exam-banks side ----------
// Seven AI questions were extracted from a slide deck with the page header
// ("... Badr ... Name: Artificial Intelligence") and a decorative watermark
// spliced into their options. A question counts as polluted only when it carries
// an unambiguous marker (a bidi control character, "Badr", "adeem", or
// "Name: Artificial"); then the junk is cut from all of its strings. Every
// change is logged in the merge report.
const BIDI = /[\u200e\u200f\u202a-\u202e]/;
const POLLUTED = /adeem|Badr|Name:\s*Artificial|[\u200e\u200f\u202a-\u202e]/;
const HEADER_TOKEN = /\s+(?:adeem\b|Badr\b|urse\b|lligence\b|igence\b|ence\b|Inte\b|ntelligence\b|gence\b)/;
const ARABIC_RUN = /\s+[\u0600-\u06FF][\s\S]*$/;
const DIACRITICS = /[\u064b-\u0652]/g;

const isPolluted = q => [q.q, ...(q.options || []), q.answer, q.why].some(t => POLLUTED.test(String(t ?? '')));

function cleanJunk(text) {
  const raw = String(text ?? '');
  let out = raw.replace(/[\u200e\u200f\u202a-\u202e]/g, '');
  out = out.split(HEADER_TOKEN)[0];
  const ar = out.match(ARABIC_RUN);
  if (ar && (ar[0].match(DIACRITICS) || []).length >= 2) out = out.slice(0, ar.index);
  out = out.replace(/\s+\d{1,3}\s*$/, '').replace(/\s+/g, ' ').trim();
  return out;
}

const mine = JSON.parse(fs.readFileSync(MINE, 'utf8')).subjects;
const converted = {};
for (const sub of mine) {
  if (!MAP[sub.id]) throw new Error('unmapped subject ' + sub.id);
  const out = [];
  for (const q of sub.questions) {
    if (isPolluted(q)) {
      const before = { q: q.q, options: [...(q.options || [])], answer: q.answer };
      q.q = cleanJunk(q.q);
      q.options = (q.options || []).map(cleanJunk);
      if (typeof q.answer === 'string') q.answer = cleanJunk(q.answer);
      report.cleaned.push({ bank: 'exam-banks', id: q.id, before, after: { q: q.q, options: q.options, answer: q.answer } });
    }
    let type, correct, options = [], modelAnswer = null;
    if (q.type === 'mcq') {
      type = 'mcq';
      options = q.options.map((text, i) => ({ option_id: String.fromCharCode(65 + i), text }));
      const idx = q.options.findIndex(o => norm(o) === norm(q.answer));
      if (idx < 0) throw new Error(`${sub.id}/${q.id}: answer is not one of its options`);
      correct = String.fromCharCode(65 + idx);
    } else if (q.type === 'tf') {
      type = 'true_false';
      correct = ['صح', 'true', 't'].includes(String(q.answer).trim().toLowerCase());
    } else if (q.type === 'short') {
      type = 'essay';
      modelAnswer = q.answer || null;
    } else if (q.type === 'open') {
      type = 'essay';
      modelAnswer = null;
    } else {
      throw new Error('unknown type ' + q.type);
    }
    const tags = [];
    if (q.status) tags.push(String(q.status).replace(/_/g, '-'));
    out.push({
      question_id: q.id,
      type,
      difficulty: null,
      question_text: flat(q.q),
      ...(type === 'mcq' ? { options } : {}),
      ...(type === 'essay' ? { model_answer: modelAnswer } : { correct_answer: correct }),
      explanation: q.why || '',
      source: { lecture: q.lecture || 'Added practice', topic: 'Added practice', page: null, slide: null },
      approval_status: 'pending',
      review_notes: [],
      lang: hasArabic(q.q) ? 'ar' : 'en',
      origin: 'exam-banks',
      tags,
      ...(q.note || q.status_note ? { note: flat(q.note || q.status_note) } : {})
    });
  }
  converted[sub.id] = out;
}

// ---------- merge ----------
const subjects = [];
for (const [stem, { raw, questions }] of Object.entries(theirs)) {
  const entry = Object.entries(MAP).find(([, m]) => m.stem === stem);
  const meta = entry ? entry[1] : { name: stem, ar: '' };
  const mySrc = entry ? mine.find(s => s.id === entry[0]) : null;
  // Data Science was replaced wholesale by the AIT304 bank (2026-12-23); the
  // exam-bank questions for it must not be merged back in. Expert Systems keeps
  // its own bank merged with the professor's Chapter One bank, so it is not in
  // this set.
  const myQs = entry && !REPLACE.has(entry[0]) ? converted[entry[0]] : [];

  const keys = new Map();
  const stems = new Map();
  for (const item of questions) {
    keys.set(dedupeKey(item.q), item.q.question_id);
    const k = norm(item.q.question_text);
    if (!stems.has(k)) stems.set(k, []);
    stems.get(k).push(item.q.question_id);
  }

  const added = [];
  for (const q of myQs) {
    const k = dedupeKey(q);
    if (keys.has(k)) {
      report.dropped.push({ subject: stem, mine: q.question_id, theirs: keys.get(k), text: q.question_text });
      continue;
    }
    const twin = stems.get(norm(q.question_text));
    if (twin) report.sameStem.push({ subject: stem, mine: q.question_id, theirs: twin, text: q.question_text });
    added.push(q);
  }

  const lectures = raw.lectures.map(lec => ({
    lecture_number: lec.lecture_number,
    lecture_title: lec.lecture_title,
    topics: lec.topics.map(t => ({
      topic_name: t.topic_name,
      questions: t.questions.map(orig => {
        const found = questions.find(x => x.q.question_id === orig.question_id && x.lec === lec && x.topic === t);
        return found ? found.q : orig;
      })
    }))
  }));
  if (added.length) {
    const groups = new Map();
    for (const q of added) {
      const key = q.source.lecture || 'Added practice';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(q);
    }
    lectures.push({
      lecture_number: lectures.length + 1,
      lecture_title: 'Added practice',
      topics: [...groups.entries()].map(([name, qs]) => ({ topic_name: name, questions: qs }))
    });
  }

  const all = lectures.flatMap(l => l.topics.flatMap(t => t.questions));
  const langs = all.reduce((acc, q) => { acc[q.lang] = (acc[q.lang] || 0) + 1; return acc; }, {});
  subjects.push({
    key: stem,
    name: meta.name,
    nameAr: meta.ar,
    when: mySrc?.when || null,
    room: mySrc?.room || null,
    past: !!mySrc?.past,
    primaryLang: (langs.ar || 0) > (langs.en || 0) ? 'ar' : 'en',
    langs,
    lectures,
    tables: (mySrc?.tables || []).map(t => ({ title: t.title, columns: t.columns, rows: t.rows }))
  });
}

subjects.sort((a, b) => a.key.localeCompare(b.key));
const slug = key => key.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
fs.mkdirSync(DIR, { recursive: true });
for (const s of subjects) {
  fs.writeFileSync(path.join(DIR, slug(s.key) + '.json'), JSON.stringify({ ...s, slug: slug(s.key) }, null, 1));
}
const index = {
  generated: report.generatedAt,
  subjects: subjects.map(s => {
    const qs = s.lectures.flatMap(l => l.topics.flatMap(t => t.questions));
    return {
      slug: slug(s.key),
      key: s.key,
      name: s.name,
      nameAr: s.nameAr,
      when: s.when,
      room: s.room,
      past: s.past,
      primaryLang: s.primaryLang,
      langs: s.langs,
      questions: qs.length,
      materials: s.key,
      lectures: s.lectures.map(l => l.lecture_title),
      tables: s.tables.length,
      essays: qs.filter(q => q.type === 'essay').length
    };
  })
};
fs.writeFileSync(INDEX, JSON.stringify(index, null, 1));

const total = subjects.reduce((n, s) => n + s.lectures.flatMap(l => l.topics.flatMap(t => t.questions)).length, 0);
report.counts = {
  theirQuestions: Object.values(theirs).reduce((n, x) => n + x.questions.length, 0),
  myQuestions: mine.reduce((n, s) => n + s.questions.length, 0),
  merged: total,
  droppedDuplicates: report.dropped.length,
  sameStemDifferentOptions: report.sameStem.length,
  cleanedTexts: report.cleaned.length,
  perSubject: subjects.map(s => {
    const qs = s.lectures.flatMap(l => l.topics.flatMap(t => t.questions));
    return {
      key: s.key, total: qs.length,
      fromZanqa: qs.filter(q => q.origin === 'zanqa').length,
      added: qs.filter(q => q.origin === 'exam-banks').length,
      tables: s.tables.length, langs: s.langs
    };
  })
};
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report.counts, null, 1));
