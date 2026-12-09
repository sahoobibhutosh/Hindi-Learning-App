import { adjectiveMap, adjectives, nounMap, nouns, phrases, rules, units, verbMap, verbs, type Noun, type Topic, type Verb, type TextPair } from './content';
import { accepts, adjectiveForm, agreement, join, nounForm, pair, past, perfectiveForm, phrase, possessiveForm, present, subjects, type Subject } from './engine';

export type Answer = TextPair & { en?: string };
export type Exercise = {
  id: string; nounId?: string; topic: Topic; prompt: string; text?: TextPair; audio?: string;
  delivery?: 'listen' | 'dictate' | 'speak'; options: Answer[]; answer: Answer; explanation: string; alternatives?: string[];
};

export const modes = [
  ['blitz', 'Flashcard Blitz', 'Gender', 'zap', 'gender'],
  ['sort', 'Gender Sorting', 'Gender', 'layers', 'gender'],
  ['visual', 'Visual Vocabulary', 'Vocabulary', 'image', 'meaning'],
  ['exceptions', 'Exception Hunter', 'Gender', 'alert-circle', 'exception'],
  ['predict', 'Gender Prediction', 'Gender', 'target', 'pattern'],
  ['possessive', 'Possessive Challenge', 'Grammar', 'bookmark', 'possessive'],
  ['of', 'का / की / के', 'Grammar', 'link-2', 'of'],
  ['adjective', 'Adjective Agreement', 'Grammar', 'sliders', 'adjective'],
  ['present', 'Present Tense Challenge', 'Grammar', 'sun', 'habitual'],
  ['past', 'Past Tense Challenge', 'Grammar', 'clock', 'perfective'],
  ['ripple', 'Sentence Ripple', 'Grammar', 'git-branch', 'mixed'],
  ['builder', 'Sentence Builder', 'Grammar', 'grid', 'perfective'],
  ['error', 'Error Detective', 'Grammar', 'search', 'mixed'],
  ['controller', 'Agreement Controller', 'Grammar', 'crosshair', 'perfective'],
  ['translate-hi', 'English to Hindi', 'Vocabulary', 'repeat', 'mixed'],
  ['translate-en', 'Hindi to English', 'Vocabulary', 'repeat', 'meaning'],
  ['matching', 'Pair Matching', 'Vocabulary', 'columns', 'meaning'],
  ['memory', 'Memory Cards', 'Vocabulary', 'copy', 'meaning'],
  ['dictation', 'Listening Dictation', 'Listening', 'headphones', 'conversation'],
  ['listening', 'Listening Multiple Choice', 'Listening', 'headphones', 'meaning'],
  ['audio-gender', 'Audio Gender Recognition', 'Listening', 'volume-2', 'adjective'],
  ['pronunciation', 'Pronunciation Practice', 'Speaking', 'mic', 'conversation'],
  ['shadowing', 'Shadowing Practice', 'Speaking', 'mic', 'conversation'],
  ['dialogue', 'Interactive Conversations', 'Reading', 'message-circle', 'conversation'],
  ['story', 'Interactive Stories', 'Reading', 'book-open', 'conversation'],
  ['describe', 'Describe the Picture', 'Reading', 'camera', 'possessive'],
  ['transform', 'Grammar Transformation', 'Grammar', 'refresh-cw', 'oblique'],
  ['weak', 'Weak Words Practice', 'Challenges', 'activity', 'mixed'],
  ['daily', 'Daily Mixed Challenge', 'Challenges', 'calendar', 'mixed'],
  ['boss', 'Grammar Boss Battle', 'Challenges', 'award', 'mixed'],
] as const;
export type Mode = typeof modes[number][0];

export function shuffle<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  let state = seed >>> 0;
  for (let i = result.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const adjectiveContexts: Record<string, string[]> = {
  water: ['cold', 'hot', 'clean'], tea: ['cold', 'hot', 'sweet'],
  milk: ['cold', 'hot', 'sweet'], food: ['good', 'hot', 'expensive'],
  fear: ['big'], help: ['good'], rain: ['fast'], work: ['good', 'new'],
  story: ['new', 'small', 'old'], hope: ['new'], time: ['good'],
  hand: ['clean', 'wet', 'cold'], road: ['long', 'new', 'clean'],
  book: ['good', 'new', 'old', 'expensive', 'small', 'big', 'beautiful'],
  room: ['big', 'small', 'clean', 'new', 'beautiful', 'good'],
};
export function compatibleAdjectives(noun: Noun) {
  if (adjectiveContexts[noun.id]) return adjectiveContexts[noun.id].map(id => adjectiveMap[id]);
  if (['Objects', 'Clothes', 'Travel', 'Kitchen', 'Office'].includes(noun.category)) {
    return ['small', 'big', 'new', 'old', 'expensive', 'cheap', 'clean', 'beautiful'].map(id => adjectiveMap[id]);
  }
  return [adjectiveMap.good];
}

const genderAnswer = { m: pair('Masculine', 'Masculine'), f: pair('Feminine', 'Feminine') };
const concrete = nouns.filter(n => ['Objects', 'Travel', 'Clothes', 'Kitchen', 'Office', 'Food'].includes(n.category));
const agreementForms = ['m', 'f', 'p'] as const;

function question(topic: Topic, id: string, prompt: string, text: TextPair | undefined, answer: Answer, choices: Answer[], noun?: Noun, explanation?: string): Exercise {
  const options = choices.filter((item, i) => choices.findIndex(other => other.hi === item.hi) === i);
  return { id, nounId: noun?.id, topic, prompt, text, answer, options, explanation: explanation ?? rules[topic].explanation,
    audio: text?.hi.includes('___') ? undefined : text?.hi };
}

function genderQuestion(noun: Noun, topic: Topic): Exercise {
  return question(topic, `${topic}:${noun.id}`, 'What is the grammatical gender?', noun, genderAnswer[noun.gender], [genderAnswer.m, genderAnswer.f], noun,
    `${noun.hi} (${noun.en}) is ${noun.gender === 'm' ? 'masculine' : 'feminine'}. Remember ${join(phrase(noun, { possessive: 'my' })).hi}.${noun.flags.includes('exception') ? ' The ending is an exception to a common tendency.' : ''}`);
}

function phraseQuestions(noun: Noun, topic: 'possessive' | 'of' | 'adjective' | 'oblique'): Exercise[] {
  const variants = [
    { number: 'singular', grammaticalCase: 'direct' },
    ...(noun.plural && !noun.flags.includes('variable') ? [{ number: 'plural', grammaticalCase: 'direct' }] : []),
    { number: 'singular', grammaticalCase: 'oblique' },
  ] as const;
  const adjectiveChoices = compatibleAdjectives(noun).filter(a => a.m !== a.f);
  return variants.filter(v => topic !== 'oblique' || v.grammaticalCase === 'oblique').flatMap(({ number, grammaticalCase }) => {
    const grammarNumber = number as 'singular' | 'plural';
    const grammarCase = grammaticalCase as 'direct' | 'oblique';
    const form = agreement(noun.gender, grammarNumber, grammarCase);
    const word = nounForm(noun, grammarNumber, grammarCase);
    const tail = grammarCase === 'oblique' ? [pair('में', 'mein')] : [];
    if (topic === 'possessive' || topic === 'of') {
      if (grammarCase === 'oblique') return [];
      const owners = topic === 'of' ? ['of'] as const : ['my', 'your', 'their', 'our', 'yourPolite'] as const;
      return owners.flatMap(owner => (owner === 'of' ? [pair('राम', 'Raam'), pair('सीता', 'Seeta')] : [pair('', '')]).map(person => {
        const meaning = { my: 'my', your: 'your (familiar)', their: 'their / his / her', our: 'our', yourPolite: 'your (polite)', of: `${person.ro}’s` };
        return question(topic, `${topic}:${noun.id}:${owner}:${person.ro}:${number}`, `Choose the form for “${meaning[owner]} ${noun.en}” (${number})`,
          join([...(person.hi ? [person] : []), pair('___', '___'), word]), possessiveForm(owner, form), agreementForms.map(f => possessiveForm(owner, f)), noun);
      }));
    }
    return adjectiveChoices.map(a => {
      const blank = pair('___', '___');
      const prompt = grammarCase === 'oblique' ? `Choose “${a.en}” in the oblique phrase` : `Choose “${a.en}” for ${number === 'plural' ? 'the plural' : 'one item'}`;
      return question(topic, `${topic}:${noun.id}:${a.id}:${number}:${grammarCase}`, prompt,
        join([blank, word, ...tail]), adjectiveForm(a, form), agreementForms.map(f => adjectiveForm(a, f)), noun);
    });
  });
}

function verbQuestions(verb: Verb, topic: Topic): Exercise[] {
  if (topic === 'default') {
    if (verb.id !== 'see') return [];
    return [[subjects.ram, subjects.sita], [subjects.sita, subjects.ram]].map(([subject, object]) => {
      const tokens = past(subject, verb, { words: [{ ...object, role: 'Noun', note: 'The marked object.' }], gender: object.gender, marked: true });
      return question(topic, `default:${subject.ro}`, 'Choose the perfective form', join([...tokens.slice(0, -1), pair('___', '___')]), tokens.at(-1)!, [perfectiveForm(verb, 'm', false), perfectiveForm(verb, 'f', false), perfectiveForm(verb, 'm', true)]);
    });
  }
  const people = [subjects.ram, subjects.sita, subjects.selfM, subjects.selfF, subjects.aapM, subjects.aapF];
  function build(subject: Subject, object?: Noun, plural = false) {
    if (topic === 'habitual' || topic === 'progressive') return present(subject, verb, topic, object);
    return past(subject, verb, object ? { words: phrase(object, { number: plural ? 'plural' : 'singular' }), gender: object.gender, plural } : undefined);
  }
  const objects = verb.nouns ? verb.nouns.split(' ').map(id => nounMap[id]).filter(n => !n.flags.includes('variable')) : [];
  return people.flatMap((subject, i) => {
    const contexts = topic === 'perfective' ? objects : topic === 'intransitive' ? [undefined] : [undefined, ...objects];
    return contexts.flatMap(object => [false, ...(object?.plural && topic === 'perfective' ? [true] : [])].map(plural => {
      const words = build(subject, object, plural);
      const index = topic === 'habitual' || topic === 'progressive' ? words.length - 2 : words.length - 1;
      const choices = people.map(person => build(person, object, plural).at(topic === 'habitual' || topic === 'progressive' ? -2 : -1)!);
      if (topic === 'perfective') choices.push(...(['m', 'f'] as const).flatMap(g => [perfectiveForm(verb, g, false), perfectiveForm(verb, g, true)]).slice(0, 4).map(p => ({ ...p, role: '', note: '' })));
      const hint = object && topic === 'perfective' && object.plural
        ? plural ? ' (plural object)' : ' (one object)'
        : subject.person < 3 && topic !== 'perfective'
          ? subject.gender === 'f' ? ' (feminine subject)' : ' (masculine subject)'
          : '';
      return question(topic, `${topic}:${verb.id}:${i}:${object?.id ?? 'subject'}:${plural}`, `Choose the form of “${verb.en}”${hint}`,
        join(words.map((w, idx) => idx === index ? pair('___', '___') : w)), words[index], choices, object, words[index].note);
    }));
  });
}

const meaningQuestions = nouns.map((noun, index) => {
  const items = [noun, ...shuffle(nouns.filter(other => other.id !== noun.id && other.en !== noun.en), index * 31 + 3).slice(0, 3)];
  const clue = join(phrase(noun, { adjective: compatibleAdjectives(noun)[0] }));
  return question('meaning', `meaning:${noun.id}`, 'What does the noun mean?', noun, pair(noun.en, noun.en), items.map(item => pair(item.en, item.en)), noun, `${noun.hi} means “${noun.en}.” One way to remember it is ${clue.hi} (${clue.ro}).`);
});
const conversation = phrases.map((p, i) => {
  const other = shuffle(phrases.filter(x => x !== p), i + 15).slice(0, 3);
  return question('conversation', `conversation:${i}`, 'What does this phrase mean?', p, pair(p.en, p.en), [p, ...other].map(x => pair(x.en, x.en)), undefined, p.en);
});

const regular = nouns.filter(n => !n.flags.includes('variable'));
export const bank: Record<Topic, Exercise[]> = {
  gender: regular.map(n => genderQuestion(n, 'gender')),
  pattern: regular.filter(n => /[ाी]$/u.test(n.hi) || n.flags.includes('exception')).map(n => genderQuestion(n, 'pattern')),
  exception: regular.filter(n => n.flags.includes('exception')).map(n => genderQuestion(n, 'exception')),
  loan: regular.filter(n => n.flags.includes('loan')).map(n => genderQuestion(n, 'loan')),
  meaning: meaningQuestions,
  possessive: concrete.filter(n => !n.flags.includes('variable')).flatMap(n => phraseQuestions(n, 'possessive')),
  of: concrete.filter(n => !n.flags.includes('variable')).flatMap(n => phraseQuestions(n, 'of')),
  adjective: concrete.filter(n => !n.flags.includes('variable')).flatMap(n => phraseQuestions(n, 'adjective').filter(q => q.id.endsWith(':direct'))),
  oblique: ['room', 'home', 'office', 'school', 'shop', 'garden', 'market', 'village', 'city', 'station'].flatMap(id => phraseQuestions(nounMap[id], 'oblique')),
  habitual: verbs.filter(v => !['say', 'close', 'do', 'meet', 'fall'].includes(v.id)).flatMap(v => verbQuestions(v, 'habitual')),
  progressive: verbs.filter(v => !['say', 'close', 'do', 'meet', 'fall'].includes(v.id)).flatMap(v => verbQuestions(v, 'progressive')),
  perfective: verbs.filter(v => v.nouns && v.id !== 'fall').flatMap(v => verbQuestions(v, 'perfective')),
  intransitive: ['go', 'come', 'sleep', 'sit', 'walk'].flatMap(id => verbQuestions(verbMap[id], 'intransitive')),
  default: verbQuestions(verbMap.see, 'default'),
  conversation,
  mixed: [],
};
bank.mixed = [bank.gender, bank.possessive, bank.adjective, bank.perfective, bank.habitual, bank.default, bank.oblique].flatMap(items => shuffle(items, 871).slice(0, 24));
export const allExercises = [...new Map(Object.values(bank).flat().map(item => [item.id, item])).values()];

export const lessonKinds = ['Discover', 'Recall', 'Use it in context', 'Review', 'Unit challenge'] as const;

export function lesson(unitId: number, stage: number, selfGender: 'm' | 'f' = 'm') {
  const unit = units[unitId - 1];
  const source = bank[unit.topic].filter(q => !(q.id.startsWith('habitual:') || q.id.startsWith('progressive:')) || q.id.split(':')[2] !== (selfGender === 'm' ? '3' : '2'));
  const preferred = source.filter(q => q.nounId && unit.focus.includes(q.nounId) || unit.focus.includes(q.id.split(':')[1]));
  const pool = preferred.length >= 8 ? preferred : source;
  const size = stage === 4 ? 8 : 5;
  const rotated = shuffle(pool, 689 + unitId).slice(stage * size, stage * size + size);
  const supplement = shuffle([...source, ...bank.mixed], unitId * 13 + stage).filter(q => !rotated.some(x => x.id === q.id));
  return [...rotated, ...supplement.slice(0, Math.max(0, size - rotated.length))];
}

export function fullSentence(exercise: Exercise): TextPair {
  if (!exercise.text) return exercise.answer;
  return pair(exercise.text.hi.replace('___', exercise.answer.hi), exercise.text.ro.replace('___', exercise.answer.ro));
}

export const isCorrect = (exercise: Exercise, answer: string) =>
  accepts(answer, [exercise.answer.hi, exercise.answer.ro, ...(exercise.alternatives ?? [])]);

export const vocabularyExamples = (noun: Noun) => [
  join(phrase(noun, { possessive: 'my' })),
  ...compatibleAdjectives(noun).slice(0, 2).map(adjective => join(phrase(noun, { adjective }))),
  ...verbs.filter(v => v.id !== 'fall' && v.nouns.split(' ').includes(noun.id)).slice(0, 2)
    .map(v => join(past(subjects.selfM, v, { words: phrase(noun), gender: noun.gender }), true)),
];

export { adjectives };
