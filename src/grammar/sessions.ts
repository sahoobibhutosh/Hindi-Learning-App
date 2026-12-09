import type { Attempt, ReviewCard, Settings } from '../db/storage';
import { localDay } from '../db/progress';
import { adjectiveMap, nounMap, phrases, rules, units, type Topic } from './content';
import { join, pair, phrase } from './engine';
import { allExercises, bank, fullSentence, lesson, lessonKinds, modes, shuffle, type Exercise } from './exercises';

type ProgressSnapshot = { attempts: Attempt[]; reviews: ReviewCard[]; settings: Settings };

type Request = { unit?: number; stage?: number; topic?: Topic; mode?: string; noun?: string; size?: number };

function adaptive(state: ProgressSnapshot, seed: number, size: number, overdueOnly: boolean) {
  const catalogue = new Map(allExercises.map(q => [q.id, q]));
  const exerciseFor = (card: ReviewCard) => {
    if (!card.exerciseJson) return catalogue.get(card.exerciseId);
    try { return JSON.parse(card.exerciseJson) as Exercise; } catch { return catalogue.get(card.exerciseId); }
  };
  const due = state.reviews.filter(card => card.due <= seed).map(exerciseFor).filter((q): q is Exercise => Boolean(q));
  if (overdueOnly && due.length) return due.slice(0, size);
  const latest = new Map<string, Attempt>();
  for (const attempt of state.attempts) if (!latest.has(attempt.exerciseId)) latest.set(attempt.exerciseId, attempt);
  const mistakes = [...latest.values()].filter(a => !a.correct);
  const weak = [...new Set(mistakes.map(a => a.topic))];
  const learned = state.reviews.map(exerciseFor).filter((q): q is Exercise => Boolean(q));
  const newItems = bank.mixed.filter(q => !state.attempts.some(a => a.exerciseId === q.id));
  const matching = mistakes.flatMap(attempt => (bank[attempt.topic as Topic] ?? [])
    .filter(q => q.nounId === attempt.nounId || q.id === attempt.exerciseId).slice(0, 4));
  const weakItems = [...matching, ...weak.flatMap(topic => bank[topic as Topic] ?? [])];
  const priority = matching.length ? matching : weakItems;
  const unique = (items: Exercise[]) => [...new Map(items.map(q => [q.id, q])).values()];
  return unique([
    ...unique([...due, ...shuffle(priority, seed), ...shuffle(weakItems, seed + 2)]).slice(0, Math.ceil(size * 0.5)),
    ...shuffle(learned, seed + 6).slice(0, Math.floor(size * 0.3)),
    ...shuffle(newItems, seed + 9).slice(0, Math.max(1, Math.floor(size * 0.2))),
    ...shuffle([...bank.gender, ...bank.possessive, ...bank.perfective], seed),
  ]).slice(0, size);
}

function phraseExercises(mode: string, seed: number): Exercise[] {
  return shuffle(phrases, seed).map((value, i) => {
    const input = mode !== 'listening';
    const distractors = shuffle(phrases.filter(item => item !== value), seed + i).slice(0, 3);
    return {
      id: `${mode}:${phrases.indexOf(value)}`, topic: 'conversation',
      prompt: mode === 'listening' ? 'Choose the phrase you hear' : mode === 'dictation' ? 'Type the phrase you hear' : 'Practise saying this phrase',
      text: value, audio: value.hi, answer: value, delivery: mode === 'listening' ? 'listen' : mode === 'dictation' ? 'dictate' : 'speak', options: input ? [] : [value, ...distractors], explanation: value.en,
    };
  });
}

const descriptions = {
  book: { adjective: 'new', clue: 'my new book' },
  phone: { adjective: 'old', clue: 'my old phone' },
  tea: { adjective: 'cold', clue: 'my cold tea' },
  water: { adjective: 'clean', clue: 'my clean water' },
  bag: { adjective: 'black', clue: 'my black bag' },
  laptop: { adjective: 'new', clue: 'my new laptop' },
  ticket: { adjective: 'expensive', clue: 'my expensive ticket' },
  key: { adjective: 'small', clue: 'my small key' },
} as const;

function vocabulary(q: Exercise, mode: string): Exercise {
  const noun = nounMap[q.nounId ?? ''];
  if (!noun) return q;
  const description = descriptions[noun.id as keyof typeof descriptions];
  if (mode === 'describe' && description) return {
    ...q, id: `describe:${noun.id}`, topic: 'possessive', text: undefined, audio: undefined,
    prompt: `Describe the object: “${description.clue}”`, options: [],
    answer: join(phrase(noun, { possessive: 'my', adjective: adjectiveMap[description.adjective] })),
    explanation: `${noun.hi} is ${noun.gender === 'f' ? 'feminine' : 'masculine'}, so both the possessive and the adjective use the corresponding form.`,
  };
  const choices = q.options.map(option => Object.values(nounMap).find(n => n.en === option.hi) ?? option);
  return { ...q, id: `${mode}:${q.id}`, text: undefined, prompt: mode === 'describe' ? `Name this object in Hindi (“${noun.en}”).` : `How do you say “${noun.en}” in Hindi?`,
    answer: noun, options: mode === 'describe' ? [] : choices, audio: undefined };
}

function transform(q: Exercise, mode: string): Exercise {
  const sentence = fullSentence(q);
  if (mode === 'builder') return { ...q, id: `build:${q.id}`, prompt: 'Put the words in order', text: undefined, answer: sentence, options: [], audio: undefined };
  if (mode === 'error') {
    const incorrect = q.options.find(option => option.hi !== q.answer.hi) ?? q.answer;
    return { ...q, id: `error:${q.id}`, prompt: 'Choose the corrected phrase', text: fullSentence({ ...q, answer: incorrect }),
      answer: sentence, options: q.options.map(answer => fullSentence({ ...q, answer })), audio: undefined };
  }
  if (mode === 'audio-gender') {
    const noun = nounMap[q.nounId ?? ''];
    if (!noun) return q;
    return { ...q, id: `audio-gender:${q.id}`, prompt: 'Listen for the agreement ending', text: sentence, audio: sentence.hi, delivery: 'listen',
      answer: pair(noun.gender === 'm' ? 'Masculine' : 'Feminine', noun.gender === 'm' ? 'Masculine' : 'Feminine'),
      options: [pair('Masculine', 'Masculine'), pair('Feminine', 'Feminine')] };
  }
  if (mode === 'transform') return { ...q, id: `transform:${q.id}`, prompt: 'Transform the adjective to fit the oblique phrase', text: q.text, answer: q.answer };
  return q;
}

export function buildSession(request: Request, state: ProgressSnapshot, now: number) {
  const { unit, stage = 0, topic, mode, noun, size = 5 } = request;
  const daily = Number(localDay(now).replaceAll('-', ''));
  const entry = modes.find(item => item[0] === mode);
  let title = unit ? `${units[unit - 1].title} · ${lessonKinds[stage]}`
    : mode === 'review' ? 'Spaced review' : mode === 'placement' ? 'Placement check' : noun ? nounMap[noun].en : entry?.[1] ?? rules[topic ?? 'mixed'].title;
  let exercises: Exercise[];
  if (unit) {
    exercises = lesson(unit, stage, state.settings.selfGender);
  } else if (mode === 'placement') {
    exercises = ['gender', 'possessive', 'adjective', 'habitual', 'perfective'].flatMap(t => shuffle(bank[t as Topic], 727).slice(0, 5));
  } else if (mode === 'review' || mode === 'weak' || mode === 'daily') {
    exercises = adaptive(state, now, size, mode === 'review');
    if (mode === 'daily') exercises = shuffle(exercises, daily);
  } else if (mode === 'boss') {
    exercises = (['gender', 'possessive', 'perfective'] as const).flatMap((topic, i) => shuffle(bank[topic], now + i).slice(0, Math.max(3, Math.ceil(size / 3))));
  } else if (mode && ['listening', 'dictation', 'pronunciation', 'shadowing'].includes(mode)) {
    exercises = phraseExercises(mode, now).slice(0, size);
  } else if (noun) {
    exercises = shuffle(allExercises.filter(q => q.nounId === noun), now).slice(0, size);
  } else {
    const focus = topic ?? entry?.[4] ?? 'mixed';
    const selection = mode === 'past' ? [...bank.perfective, ...bank.intransitive, ...bank.default, ...bank.default]
      : mode === 'present' ? [...bank.habitual, ...bank.progressive]
      : mode === 'error' ? [...bank.adjective, ...bank.possessive, ...bank.perfective]
      : mode === 'describe' ? bank.meaning.filter(q => q.nounId && Object.hasOwn(descriptions, q.nounId))
      : mode === 'translate-hi' ? bank.meaning
      : mode === 'audio-gender' ? bank.adjective
      : bank[focus];
    exercises = shuffle(selection, now).slice(0, size).map(q => mode === 'translate-hi' || mode === 'describe' ? vocabulary(q, mode) : transform(q, mode ?? ''));
  }

  if (!exercises.length) {
    title = 'Mixed practice';
    exercises = shuffle(bank.mixed, now).slice(0, size);
  }
  return { title, questions: exercises, mode: unit && stage === 4 ? 'boss' : mode };
}
