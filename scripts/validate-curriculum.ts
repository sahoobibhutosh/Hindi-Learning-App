import { adjectiveMap, adjectives, nounMap, nouns, units, verbMap, verbs, phrases, rules } from '../src/grammar/content';
import reading from '../assets/curriculum/reading.json';
import { accepts } from '../src/grammar/engine';
import { allExercises, bank, lesson, vocabularyExamples } from '../src/grammar/exercises';

const errors: string[] = [];
function check(condition: unknown, message: string) { if (!condition) errors.push(message); }
for (const [name, entries] of Object.entries({ nouns, verbs, adjectives, units, exercises: allExercises, dialogues: reading.dialogues, stories: reading.stories })) {
  check(new Set(entries.map(e => e.id)).size === entries.length, `Duplicate ${name} ID`);
}
for (const noun of nouns) {
  check(['m', 'f'].includes(noun.gender), `Invalid gender on ${noun.id}`);
  check(noun.hi && noun.ro && noun.en && noun.oblique && noun.obliqueRo, `Missing noun metadata on ${noun.id}`);
  check(Boolean(noun.plural.trim()) === Boolean(noun.pluralRo.trim()), `Inconsistent plural on ${noun.id}`);
}
for (const verb of verbs) for (const noun of verb.nouns.split(' ').filter(Boolean)) check(nounMap[noun], `Unknown verb context ${verb.id}:${noun}`);
for (const unit of units) {
  check(rules[unit.topic] && bank[unit.topic].length, `Unpopulated topic for unit ${unit.id}`);
  for (const focus of unit.focus) check(nounMap[focus] || verbMap[focus] || adjectiveMap[focus], `Unknown focus ${unit.id}:${focus}`);
  for (let i = 0; i < 5; i++) {
    const questions = lesson(unit.id, i);
    check(questions.length === (i === 4 ? 8 : 5), `Incomplete lesson at unit ${unit.id} stage ${i}`);
  }
}
for (const q of allExercises) {
  check(Boolean(q.explanation && q.prompt), `Unexplained exercise: ${q.id}`);
  check(!q.nounId || nounMap[q.nounId], `Unresolved noun for ${q.id}`);
  check(q.options.length >= 2 && q.options.filter(option => accepts(option.hi, [q.answer.hi])).length === 1, `Missing or ambiguous answer on ${q.id}`);
}
for (const dialogue of reading.dialogues) {
  for (const [index, step] of dialogue.turns.entries()) {
    check(step.choices.some(([, , , next]) => typeof next === 'number'), `Conversation dead end ${dialogue.id}:${index}`);
    check(step.choices.every(([, , , next]) => next === null || typeof next === 'number' && next > index && next <= dialogue.turns.length),
      `Conversation has an invalid branch ${dialogue.id}:${index}`);
  }
}
for (const story of reading.stories) {
  check(story.correct >= 0 && story.correct < story.answers.length && story.explanation, `Invalid answer on ${story.id}`);
  for (const line of story.lines) for (const id of line.words) check(nounMap[id], `Unresolved story word ${story.id}:${id}`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({
    nouns: nouns.length, adjectives: adjectives.length, verbs: verbs.length,
    endingExceptions: nouns.filter(n => n.flags.includes('exception')).length,
    loanwords: nouns.filter(n => n.flags.includes('loan')).length,
    vocabularyExamples: new Set(nouns.flatMap(vocabularyExamples).map(e => e.hi)).size,
    phrases: phrases.length, ruleExplanations: Object.keys(rules).length, dialogues: reading.dialogues.length,
    stories: reading.stories.length, generatedExercises: allExercises.length,
    distinctQuestionAndAnswerPairs: new Set(allExercises.map(q => JSON.stringify([q.prompt, q.text?.hi, q.answer.hi]))).size,
    units: units.length, lessons: units.length * 5,
  }, null, 2));
}
