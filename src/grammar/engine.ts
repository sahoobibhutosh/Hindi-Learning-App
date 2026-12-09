import { forms, type Adjective, type Case, type Form, type Gender, type Noun, type NumberForm, type TextPair, type Verb } from './content';

export type Token = TextPair & { role: string; controller?: number; note: string };
export type Subject = TextPair & { ergative: TextPair; gender: Gender; person: 1 | 2 | 3; plural?: boolean; honorific?: boolean };
export const subjects: Record<string, Subject> = {
  ram: { hi: 'राम', ro: 'Raam', ergative: { hi: 'राम ने', ro: 'Raam ne' }, gender: 'm', person: 3 },
  sita: { hi: 'सीता', ro: 'Seeta', ergative: { hi: 'सीता ने', ro: 'Seeta ne' }, gender: 'f', person: 3 },
  selfM: { hi: 'मैं', ro: 'Main', ergative: { hi: 'मैंने', ro: 'Maine' }, gender: 'm', person: 1 },
  selfF: { hi: 'मैं', ro: 'Main', ergative: { hi: 'मैंने', ro: 'Maine' }, gender: 'f', person: 1 },
  aapM: { hi: 'आप', ro: 'Aap', ergative: { hi: 'आपने', ro: 'Aapne' }, gender: 'm', person: 2, honorific: true },
  aapF: { hi: 'आप', ro: 'Aap', ergative: { hi: 'आपने', ro: 'Aapne' }, gender: 'f', person: 2, honorific: true },
};
export const pair = (hi: string, ro: string): TextPair => ({ hi, ro });
export const splitPair = (value: string): TextPair => {
  const [hi, ro] = value.split('|');
  return { hi, ro };
};
export const join = (words: TextPair[], sentence = false): TextPair =>
  pair(words.map(w => w.hi).join(' ') + (sentence ? '।' : ''), words.map(w => w.ro).join(' ') + (sentence ? '.' : ''));

export function agreement(gender: Gender, number: NumberForm, grammaticalCase: Case): Form {
  if (gender === 'f') return 'f';
  return number === 'plural' || grammaticalCase === 'oblique' ? 'p' : 'm';
}

export function nounForm(noun: Noun, number: NumberForm = 'singular', grammaticalCase: Case = 'direct'): TextPair {
  if (number === 'plural' && noun.plural) {
    if (grammaticalCase === 'oblique') {
      if (!noun.pluralOblique) throw new Error('Plural oblique requires a curated noun form');
      return pair(noun.pluralOblique, noun.pluralObliqueRo);
    }
    return pair(noun.plural, noun.pluralRo);
  }
  return grammaticalCase === 'oblique' ? pair(noun.oblique, noun.obliqueRo) : pair(noun.hi, noun.ro);
}

export function adjectiveForm(adjective: Adjective, form: Form): TextPair {
  return pair(adjective[form], adjective[form === 'm' ? 'mr' : form === 'f' ? 'fr' : 'pr']);
}

export function possessiveForm(kind: keyof typeof forms, form: Form): TextPair {
  return splitPair(forms[kind][form === 'm' ? 0 : form === 'f' ? 1 : 2]);
}

export function perfectiveForm(verb: Verb, gender: Gender, plural: boolean): TextPair {
  const key = gender === 'f' ? plural ? 'fp' : 'f' : plural ? 'p' : 'm';
  return pair(verb[key], verb[`${key}r`]);
}

export function phrase(noun: Noun, options: {
  number?: NumberForm; grammaticalCase?: Case; adjective?: Adjective; possessive?: keyof typeof forms; gender?: Gender;
} = {}): Token[] {
  const number = options.number ?? 'singular';
  const grammaticalCase = options.grammaticalCase ?? 'direct';
  const gender = options.gender ?? noun.gender;
  const form = agreement(gender, number, grammaticalCase);
  const controls = Number(Boolean(options.possessive)) + Number(Boolean(options.adjective));
  const note = `${noun.hi} is ${gender === 'f' ? 'feminine' : 'masculine'}${number === 'plural' ? ' plural' : ''}${grammaticalCase === 'oblique' ? ' in the oblique case' : ''}.`;
  const tokens: Token[] = [];
  if (options.possessive) tokens.push({ ...possessiveForm(options.possessive, form), role: 'Possessive', controller: controls, note: `${note} The possessed noun controls this form.` });
  if (options.adjective) tokens.push({ ...adjectiveForm(options.adjective, form), role: 'Adjective', controller: controls, note: options.adjective.m === options.adjective.f ? 'This adjective keeps the same form.' : `${note} The adjective follows the noun.` });
  tokens.push({ ...nounForm(noun, number, grammaticalCase), role: 'Noun', note });
  return tokens;
}

export function present(subject: Subject, verb: Verb, aspect: 'habitual' | 'progressive', object?: Noun): Token[] {
  const form = subject.gender === 'f' ? 'f' : subject.plural || subject.honorific ? 'p' : 'm';
  const suffix = form === 'm' ? pair('ता', 'ta') : form === 'f' ? pair('ती', 'ti') : pair('ते', 'te');
  const progressive = form === 'm' ? pair('रहा', 'raha') : form === 'f' ? pair('रही', 'rahi') : pair('रहे', 'rahe');
  const participle = aspect === 'habitual' ? pair(verb.stem + suffix.hi, verb.stemRo + suffix.ro) : join([pair(verb.stem, verb.stemRo), progressive]);
  const auxiliary = subject.person === 1 && !subject.plural ? pair('हूँ', 'hoon')
    : subject.plural || subject.honorific ? pair('हैं', 'hain') : subject.person === 2 ? pair('हो', 'ho') : pair('है', 'hai');
  return [
    { ...subject, role: 'Subject', note: 'The subject controls this present-tense verb.' },
    ...(object ? [{ ...nounForm(object), role: 'Object', note: 'The object receives the action.' }] : []),
    { ...participle, role: aspect === 'habitual' ? 'Habitual' : 'Progressive', controller: 0, note: 'The verb follows the gender and number of the subject.' },
    { ...auxiliary, role: 'Helping verb', controller: 0, note: 'The auxiliary follows the person and number of the subject.' },
  ];
}

export function past(subject: Subject, verb: Verb, object?: {
  words: Token[]; gender: Gender; plural?: boolean; marked?: boolean;
}): Token[] {
  if (!object) {
    return [
      { ...subject, role: 'Subject', note: 'This subject controls intransitive perfective agreement.' },
      { ...perfectiveForm(verb, subject.gender, Boolean(subject.plural || subject.honorific)), role: 'Perfective', controller: 0, note: 'This intransitive verb agrees with the subject.' },
    ];
  }
  const parts = subject.ergative.hi.endsWith(' ने')
    ? [{ ...subject, role: 'Subject', note: 'This subject is marked with ने.' }, { ...pair('ने', 'ne'), role: 'Ergative marker', note: 'ने marks the subject in this transitive perfective.' }]
    : [{ ...subject.ergative, role: 'Ergative subject', note: 'मैंने combines the subject मैं with the ergative marker ने.' }];
  const offset = parts.length;
  const shifted = object.words.map(w => ({ ...w, controller: w.controller === undefined ? undefined : w.controller + offset, role: w.role === 'Noun' ? 'Direct object' : w.role }));
  const objectIndex = offset + object.words.length - 1;
  return [
    ...parts,
    ...shifted,
    ...(object.marked ? [{ ...pair('को', 'ko'), role: 'Object marker', note: 'को marks the direct object and blocks agreement here.' }] : []),
    { ...perfectiveForm(verb, object.marked ? 'm' : object.gender, !object.marked && Boolean(object.plural)),
      role: 'Perfective', controller: object.marked ? undefined : objectIndex,
      note: object.marked ? 'The marked object cannot control agreement here. Use the masculine singular default.' : 'The unmarked direct object controls the perfective verb.' },
  ];
}

const variants: Record<string, string> = {
  pani: 'paani', kitab: 'kitaab', achha: 'achchha', accha: 'achchha',
  achhi: 'achchhi', acchi: 'achchhi', achhe: 'achchhe', acche: 'achchhe',
  chai: 'chaay', phone: 'fon',
};

export function normalize(text: string): string {
  return text.normalize('NFC').toLowerCase().replace(/[।॥.,?!;:…“”"'‘’]/g, ' ').trim().split(/\s+/)
    .map(word => variants[word] ?? word).join(' ');
}

export const accepts = (answer: string, options: string[]): boolean =>
  Boolean(normalize(answer)) && options.some(option => normalize(option) === normalize(answer));
