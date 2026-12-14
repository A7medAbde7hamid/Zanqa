# ZANQA + exam-banks merge

Branch `exam-merge`. `main` is untouched. Nothing here is deployed to production.

## What this is

ZANQA keeps its repository, its design system, its lecture library (`Lec/`, 26 files,
85 MB), its PWA files and its Vercel project. The screens were rebuilt on the same
style tokens with two additions the site was missing: real URLs and per-question
progress. ZANQA's 632 questions and the 628 exam-bank questions now live in one
generated dataset.

## Merge rules

1. ZANQA's schema is the base. Its questions keep their `question_id`, `difficulty`
   and `source` (lecture, topic, page).
2. Exam-bank questions only fill gaps. A question counts as a duplicate when the
   normalised stem **and** the normalised option set both match. ZANQA's copy wins.
3. Same stem with a different option set is a different question: both are kept and
   listed in `scripts/merge-report.json`.
4. Tags (`inferred`, `needs-code`), notes and the four comparison tables are kept.
5. No difficulty is invented for exam-bank questions (`difficulty: null`); the quiz
   shows `PRACTICE` instead of a level. 300 of ZANQA's own questions have no
   difficulty either.
6. No answer was changed except the repair listed under "Defects fixed".

## Counts

| Subject | Total | From ZANQA | Added | Tables |
| --- | --- | --- | --- | --- |
| Artificial Intelligence | 204 | 82 | 122 | 0 |
| AI Applications | 141 | 40 | 101 | 0 |
| Data Science | 333 | 235 | 98 | 0 |
| Expert Systems | 52 | 26 | 26 | 4 |
| Health and Safety | 109 | 41 | 68 | 0 |
| History of Technology | 68 | 36 | 32 | 0 |
| Introduction to Technology | 87 | 40 | 47 | 0 |
| Java Programming | 141 | 132 | 9 | 0 |
| **Total** | **1135** | **632** | **503** | **4** |

125 exam-bank questions were dropped as duplicates of a ZANQA question (Ai 30,
Introduction to Technology 4, Java 91). Full list, with the ZANQA id that replaced
each one: `scripts/merge-report.json` → `dropped`.

## Language

Health and Safety is Arabic (68 of 109 questions), History of Technology is Arabic,
Expert Systems is half Arabic. The Practice builder gained a Language filter that
appears only when a subject has both languages and defaults to the subject's primary
one, so a Health and Safety session starts in Arabic without hiding the English set.
The UI itself stays English.

## Answer differences, checked against the lectures

Five pairs shared a stem but not an answer. None of them needed an answer changed:

1. **AI, supervised machine learning.** Same option position, wording only ("using a
   model" vs "using a model learned from labeled data"). ZANQA's copy kept.
2. **AI, cost function J.** The exam-bank option text carried a corrupted tail
   (`y^` followed by a decorative Arabic watermark from the slide deck). ZANQA's
   clean copy kept.
3. **Java, "a program written in a high-level language is called".** ZANQA says
   "Source program or source code", which is the lecture's phrasing. Exam-bank copy
   dropped as a duplicate.
4. **Java, "a valid identifier in Java".** Two genuinely different questions sharing
   a stem: one asks among `public / static / void / Class` (answer `Class`), the
   other among `5M105_MTA1$1 / M105_MTA1% / M105_MTA-1 / None of the above`
   (answer `None of the above`). Both kept.
5. **Safety culture.** `Lec/HaS/Lecture 1.pptx` slide 28 and the instructor's
   question PDF both key it as *"Safety is integrated into every decision"* (option
   D). The Arabic question (`safety-041`) carries that key. ZANQA's English
   `L01-Q011` has a different option set that does not offer that phrasing, so its
   key `B` ("shared attitudes, values, behaviors, and practices") stands. Both kept;
   they are not the same question.

## Defects fixed in the data

* Nine ZANQA texts carried the PDF page header "Question Bank – Introduction to
  Computer Programming (Java)" inside the question or an option (for example
  `JAVA-PDF-MCQ-036` option B was `static Question Bank – …`). Header removed.
* Seven AI questions from the exam banks had the slide footer and a decorative
  Arabic watermark spliced into their options (`ai-017`, `ai-030`, `ai-049`,
  `ai-121`, `ai-127`, `ai-141`, `ai-152`). Junk removed; the answer still points at
  the same option.
* `principles-020` had 231 options: a whole PDF question bank had collapsed into one
  question, and its key (`1111100`) contradicted its own explanation
  (`1010 × 1100 = 120 = 1111000₂`). Restored to its four original options with the
  key `1111000`.
* `datasci-025` option D had a dataset table pasted into it. Trimmed to
  "It cannot be multiplied by a number".

Two Java questions (`L01-Q028`, `L01-Q029`) have two identical options each
(`Java is a programming language` twice, `Java is a\nprogramming language` twice).
That is how ZANQA's source has them; they are kept as-is and not invented over.

## Storage

* `zanqa-history` keeps its key and its shape (`score`, `total`, `course`, `date`,
  last 30), so existing sessions still show up. One legacy name is mapped on read:
  `تاريخ التكنولوجيا` → `History of Technology`, because that subject's display name
  was Arabic and is now English.
* `zanqa-qstats` is new: per-question `seen / correct / wrong / last`, keyed
  `subject:question_id`. This is what makes "Retry incorrect" and "Review wrong"
  real; before, the site stored only session scores.
* `zanqa-session` (sessionStorage) keeps an unfinished practice run across a refresh.
  `zanqa-last-session` holds the finished run so the results page has a URL.

## Routing

Every screen has a hash URL: `#/`, `#/courses`, `#/c/<subject>`, `#/c/<subject>/lectures`,
`/practice`, `/tables`, `/progress`, `/quiz`, `/results`, `#/progress`. Refresh keeps
you where you are and back/forward work. Nothing that exists today had a URL, so no
old link breaks.

## Materials

All 26 files are now listed. The four question-bank files that were counted in the
course cards but hidden from the library (`AI Questions.pdf`,
`AI Application Question Bank 1.docx`, `Health and Safety Questions.pdf`,
`Into to Technology Question Bank 1.docx`) are visible, and History of Technology
maps to its folder again, so `Lec/HoT/lect#1,2,3.pdf` appears and the "0 materials"
card is gone. The home stat and the cards now agree: 26.

## Regenerating

```
node scripts/merge-data.mjs
```

Reads `Sub/*.json` and `scripts/merge-input/exam-banks.json`, writes
`src/data/subjects.index.json` and `src/data/subjects/<slug>.json`, and rewrites
`scripts/merge-report.json`.
