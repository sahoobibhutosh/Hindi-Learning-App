import { adjectiveMap, nounMap, verbMap, units } from '../src/grammar/content';
import { accepts, join, nounForm, pair, past, phrase, present, subjects } from '../src/grammar/engine';
import { allExercises, bank, isCorrect, lesson } from '../src/grammar/exercises';
import { buildSession } from '../src/grammar/sessions';

describe('Hindi agreement', () => {
  test.each([
    ['phone', 'my', 'singular', 'मेरा फ़ोन'],
    ['book', 'my', 'singular', 'मेरी किताब'],
    ['shoe', 'my', 'plural', 'मेरे जूते'],
    ['book', 'my', 'plural', 'मेरी किताबें'],
    ['phone', 'of', 'singular', 'का फ़ोन'],
    ['book', 'of', 'singular', 'की किताब'],
    ['shoe', 'of', 'plural', 'के जूते'],
    ['book', 'of', 'plural', 'की किताबें'],
  ] as const)('%s %s %s', (id, possessive, number, expected) => {
    expect(join(phrase(nounMap[id], { possessive, number })).hi).toBe(expected);
  });

  test.each([
    ['room', 'singular', 'direct', 'अच्छा कमरा'],
    ['book', 'singular', 'direct', 'अच्छी किताब'],
    ['room', 'plural', 'direct', 'अच्छे कमरे'],
    ['room', 'singular', 'oblique', 'अच्छे कमरे'],
  ] as const)('adjective %s %s %s', (id, number, grammaticalCase, expected) => {
    expect(join(phrase(nounMap[id], { adjective: adjectiveMap.good, number, grammaticalCase })).hi).toBe(expected);
  });

  test('invariable adjectives and gender variants', () => {
    expect(join(phrase(nounMap.room, { adjective: adjectiveMap.beautiful })).hi).toBe('सुंदर कमरा');
    expect(join(phrase(nounMap.book, { adjective: adjectiveMap.beautiful })).hi).toBe('सुंदर किताब');
    expect(join(phrase(nounMap.photo, { adjective: adjectiveMap.new, gender: 'm' })).hi).toBe('नया फ़ोटो');
    expect(join(phrase(nounMap.photo, { adjective: adjectiveMap.new, gender: 'f' })).hi).toBe('नई फ़ोटो');
    expect(nounForm(nounMap.room, 'singular', 'oblique').hi).toBe('कमरे');
  });

  test.each([
    ['selfM', 'go', 'habitual', 'मैं जाता हूँ'],
    ['selfF', 'go', 'habitual', 'मैं जाती हूँ'],
    ['selfM', 'read', 'progressive', 'मैं पढ़ रहा हूँ'],
    ['selfF', 'read', 'progressive', 'मैं पढ़ रही हूँ'],
    ['aapM', 'go', 'habitual', 'आप जाते हैं'],
  ] as const)('present %s %s %s', (subject, verb, aspect, expected) => {
    expect(join(present(subjects[subject], verbMap[verb], aspect)).hi).toBe(expected);
  });

  test.each([
    ['book', 'read', false, 'मैंने किताब पढ़ी'],
    ['newspaper', 'read', false, 'मैंने अख़बार पढ़ा'],
    ['water', 'drink', false, 'मैंने पानी पिया'],
    ['tea', 'drink', false, 'मैंने चाय पी'],
    ['book', 'read', true, 'मैंने किताबें पढ़ीं'],
    ['mango', 'eat', true, 'मैंने आम खाए'],
  ] as const)('perfective %s %s %s', (nounId, verb, plural, expected) => {
    const noun = nounMap[nounId];
    const options = { words: phrase(noun, { number: plural ? 'plural' : 'singular' }), gender: noun.gender, plural };
    expect(join(past(subjects.selfM, verbMap[verb], options)).hi).toBe(expected);
    expect(join(past(subjects.selfF, verbMap[verb], options)).hi).toBe(expected);
  });
  test('intransitive and default with को', () => {
    expect(join(past(subjects.ram, verbMap.go)).hi).toBe('राम गया');
    expect(join(past(subjects.sita, verbMap.go)).hi).toBe('सीता गई');
    const words = [{ ...pair('सीता', 'Seeta'), role: 'Noun', note: 'Marked object' }];
    expect(join(past(subjects.ram, verbMap.see, { words, marked: true, gender: 'f' })).hi).toBe('राम ने सीता को देखा');
  });
  test('agreement controller points to the noun in the full sentence', () => {
    const words = past(subjects.ram, verbMap.read, { words: phrase(nounMap.book, { adjective: adjectiveMap.new, possessive: 'my' }), gender: 'f' });
    for (const role of ['Adjective', 'Possessive', 'Perfective']) {
      expect(words[words.find(w => w.role === role)!.controller!].hi).toBe('किताब');
    }
  });
  test('normalizes spelling and punctuation without collapsing agreement', () => {
    expect(accepts('  mera  phone! ', ['मेरा फ़ोन', 'Mera fon'])).toBe(true);
    expect(accepts('ACHHA PAANI', ['achchha pani'])).toBe(true);
    expect(accepts('Mera kitaab', ['Meri kitaab'])).toBe(false);
    expect(accepts('मैं गई।', ['मैं गया।'])).toBe(false);
  });
});

describe('offline curriculum', () => {
  test('all 100 lessons provide complete questions', () => {
    expect(units).toHaveLength(20);
    for (const unit of units) for (let stage = 0; stage < 5; stage++) {
      const questions = lesson(unit.id, stage);
      expect(questions).toHaveLength(stage === 4 ? 8 : 5);
      expect(new Set(questions.map(q => q.id)).size).toBe(questions.length);
      for (const q of questions) expect(isCorrect(q, q.answer.hi)).toBe(true);
    }
  });

  test('generated questions have unique IDs, feedback and real distractors', () => {
    expect(new Set(allExercises.map(q => q.id)).size).toBe(allExercises.length);
    for (const q of allExercises) {
      expect(q.options.length).toBeGreaterThan(1);
      expect(q.explanation.length).toBeGreaterThan(5);
      expect(q.options.filter(option => option.hi === q.answer.hi)).toHaveLength(1);
    }
  });

  test('practice revisits overdue questions before filling from fresh content', () => {
    const first = bank.possessive[0];
    const state = {
      attempts: [], settings: { selfGender: 'm' } as import('../src/db/storage').Settings,
      reviews: [{ exerciseId: first.id, topic: first.topic, repetitions: 0, ease: 2.5, interval: 0, due: 27 }],
    };
    expect(buildSession({ mode: 'review' }, state, 90).questions[0].id).toBe(first.id);
  });
});
