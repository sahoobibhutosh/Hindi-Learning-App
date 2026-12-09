import nounData from '../../assets/curriculum/nouns.json';
import adjectiveData from '../../assets/curriculum/adjectives.json';
import verbData from '../../assets/curriculum/verbs.json';
import unitData from '../../assets/curriculum/units.json';
import phraseData from '../../assets/curriculum/phrases.json';

export type TextPair = { hi: string; ro: string };
export type Gender = 'm' | 'f';
export type Form = 'm' | 'f' | 'p';
export type NumberForm = 'singular' | 'plural';
export type Case = 'direct' | 'oblique';
export type Script = 'both' | 'hi' | 'ro';
export type Noun = (typeof nounData)[number] & { gender: Gender };
export type Adjective = (typeof adjectiveData)[number];
export type Verb = (typeof verbData)[number];
export type Topic = 'gender' | 'meaning' | 'pattern' | 'exception' | 'possessive'
  | 'adjective' | 'of' | 'oblique' | 'habitual' | 'progressive' | 'intransitive'
  | 'perfective' | 'default' | 'loan' | 'conversation' | 'mixed';

export const nouns = nounData as Noun[];
export const adjectives = adjectiveData;
export const verbs = verbData;
export const phrases = phraseData;
export const units = unitData.map((unit, i) => ({ ...unit, id: i + 1, topic: unit.topic as Topic, focus: unit.focus.split(' ') }));
export const nounMap = Object.fromEntries(nouns.map(n => [n.id, n]));
export const verbMap = Object.fromEntries(verbs.map(v => [v.id, v]));
export const adjectiveMap = Object.fromEntries(adjectives.map(a => [a.id, a]));

export const forms = {
  my: ['मेरा|mera', 'मेरी|meri', 'मेरे|mere'],
  your: ['तुम्हारा|tumhaara', 'तुम्हारी|tumhaari', 'तुम्हारे|tumhaare'],
  yourIntimate: ['तेरा|tera', 'तेरी|teri', 'तेरे|tere'],
  yourPolite: ['आपका|aapka', 'आपकी|aapki', 'आपके|aapke'],
  their: ['उसका|uska', 'उसकी|uski', 'उसके|uske'],
  our: ['हमारा|hamaara', 'हमारी|hamaari', 'हमारे|hamaare'],
  own: ['अपना|apna', 'अपनी|apni', 'अपने|apne'],
  of: ['का|ka', 'की|ki', 'के|ke'],
} as const;

export const rules: Record<Topic, { title: string; explanation: string; example: string }> = {
  gender: { title: 'Grammatical gender', explanation: 'Gender is a property of the noun in Hindi. It tells you which forms of words such as “my” or “new” belong with it.', example: 'मेरा फ़ोन · मेरी किताब' },
  meaning: { title: 'Words in context', explanation: 'Remember a noun with a short phrase. For पानी, learn ठंडा पानी along with the meaning “cold water.”', example: 'ठंडा पानी · ठंडी चाय' },
  pattern: { title: 'Ending tendencies', explanation: 'Many nouns ending in -aa are masculine and many ending in -ee are feminine. Learn the agreement alongside the word, since both tendencies have exceptions.', example: 'बड़ा कमरा · नई कुर्सी' },
  exception: { title: 'Gender exceptions', explanation: 'पानी, घी and दही are masculine in standard Hindi. भाषा, आशा and दवा are feminine. Their final vowels give unreliable clues.', example: 'ठंडा पानी · नई दवा' },
  possessive: { title: 'Possessive agreement', explanation: 'The possessed noun controls the possessive form. Both Ram and Sita say मेरी किताब for “my book.”', example: 'मेरा फ़ोन · मेरी किताब · मेरे जूते' },
  adjective: { title: 'Adjective agreement', explanation: 'Adjectives like अच्छा change with gender, number and case. Adjectives like सुंदर and साफ़ keep the same form.', example: 'अच्छा कमरा · अच्छी किताब · अच्छे कमरे' },
  of: { title: 'का, की and के', explanation: 'Choose का, की or के according to the thing owned. Ordinary postpositions such as में, से, पर and तक stay the same.', example: 'राम का फ़ोन · राम की किताब · राम के जूते' },
  oblique: { title: 'Plurals and obliques', explanation: 'Before a postposition, nouns take an oblique form. An inflecting adjective uses its -e form with masculine oblique nouns.', example: 'अच्छा कमरा → अच्छे कमरे में' },
  habitual: { title: 'Present habitual', explanation: 'The subject controls habitual endings. किताब is feminine, and राम still says राम किताब पढ़ता है.', example: 'मैं जाता हूँ · मैं जाती हूँ' },
  progressive: { title: 'Present progressive', explanation: 'रहा, रही and रहे follow the subject. The helping verb changes with person and number.', example: 'मैं पढ़ रहा हूँ · मैं पढ़ रही हूँ' },
  intransitive: { title: 'Intransitive perfective', explanation: 'With motion and change-of-state verbs such as जाना or आना, the subject controls the perfective form.', example: 'राम गया। · सीता गई।' },
  perfective: { title: 'ने and object agreement', explanation: 'In common transitive perfectives, ने marks the subject and an unmarked direct object controls the verb. पिया and पी are irregular forms of “drink.”', example: 'मैंने किताब पढ़ी। · मैंने अख़बार पढ़ा।' },
  default: { title: 'को and the default form', explanation: 'When the subject has ने and the direct object is marked with को, the verb uses the default masculine singular form in these examples.', example: 'राम ने सीता को देखा। · सीता ने राम को देखा।' },
  loan: { title: 'Borrowed nouns', explanation: 'Borrowed words take agreement too. फ़ोन is usually masculine and फ़ाइल usually feminine. Some loanwords vary across speakers.', example: 'नया फ़ोन · नई फ़ाइल' },
  conversation: { title: 'Conversational Hindi', explanation: 'Learn useful chunks for a situation. चाहिए is useful for saying what you need or would like.', example: 'मुझे चाय चाहिए।' },
  mixed: { title: 'Find the controller', explanation: 'Find the word that controls agreement. In मेरी किताब पढ़ी, किताब controls both मेरी and पढ़ी when the subject is marked with ने.', example: 'राम ने मेरी किताब पढ़ी।' },
};
