import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { setBookmark, useProgress } from '../db/storage';
import { adjectiveMap, nounMap, nouns, rules, units, verbMap, type Noun, type NumberForm, type Topic } from '../grammar/content';
import { accepts, join, nounForm, pair, past, phrase, present, subjects, type Token } from '../grammar/engine';
import { lessonKinds, vocabularyExamples } from '../grammar/exercises';
import { useRouter } from './routes';
import { AudioButton, Button, Chip, Field, GenderBadge, Hindi, Icon, IconButton, Item, Page, Panel, Section, Type, WordArt, styles, useTheme } from './system';

function Back() {
  const router = useRouter();
  return <IconButton name="arrow-left" label="Go back" onPress={router.close} />;
}

const scenarios = [
  { name: 'Things that fell', verb: 'fall', ids: ['phone', 'book', 'cup', 'plate'], adj: ['new', 'old', 'small'] },
  { name: 'Food and drink', verb: 'drink', ids: ['water', 'tea', 'milk'], adj: ['cold', 'hot', 'sweet'] },
  { name: 'What we read', verb: 'read', ids: ['newspaper', 'book', 'letter', 'story'], adj: ['new', 'old', 'good'] },
  { name: 'Things we bought', verb: 'buy', ids: ['phone', 'book', 'shoe', 'shirt'], adj: ['new', 'cheap', 'expensive'] },
] as const;
const adjectiveNames = (id: string) => adjectiveMap[id].en;

export function RippleScreen({ sandbox = false }: { sandbox?: boolean }) {
  const p = useTheme();
  const reduced = useProgress(s => s.settings.reducedMotion);
  const [scenario, setScenario] = useState(0);
  const [nounId, setNoun] = useState<string>('book');
  const [subj, setSubject] = useState('ram');
  const [adjective, setAdjective] = useState<string>('');
  const [number, setNumber] = useState<NumberForm>('singular');
  const [possessive, setPossessive] = useState<'my' | 'yourPolite' | 'our'>('my');
  const [aspect, setAspect] = useState<'past' | 'habitual' | 'progressive' | 'oblique'>('past');
  const [challenge, setChallenge] = useState(false);
  const [shown, setShown] = useState(false);
  const [guesses, setGuesses] = useState<Record<number, string>>({});
  const current = scenarios[scenario];
  const noun = nounMap[nounId];
  const original = nounMap[current.ids[0]];
  const subject = subjects[subj];
  const verb = verbMap[current.verb];
  const selectedAdj = adjectiveMap[adjective || current.adj[0]];
  const forms = (n: Noun): Token[] => {
    const candidate = selectedAdj.id === 'sweet' && n.id === 'water' ? adjectiveMap.cold : selectedAdj;
    const useNumber = n.plural && (aspect !== 'oblique' || n.pluralOblique) ? number : 'singular';
    const words = phrase(n, { adjective: candidate, possessive: scenario === 1 ? undefined : possessive, number: useNumber, grammaticalCase: aspect === 'oblique' ? 'oblique' : 'direct' });
    if (aspect === 'oblique') return [...words, { ...pair('में', 'mein'), role: 'Postposition', note: 'में is invariable and requires the oblique case.' }];
    if (aspect !== 'past') {
      if (scenario !== 0) return present(subject, verb, aspect, n);
      const nounIndex = words.length - 1;
      const predicate = present({ ...n, ergative: n, person: 3, plural: useNumber === 'plural', gender: n.gender }, verb, aspect).slice(1);
      return [...words, ...predicate.map(token => ({ ...token, controller: nounIndex }))];
    }
    if (scenario === 0) {
      const predicate = past({ ...n, ergative: n, person: 3, plural: useNumber === 'plural', gender: n.gender }, verb).at(-1)!;
      return [...words, { ...predicate, controller: words.length - 1 }];
    }
    return past(subject, verb, { words, gender: n.gender, plural: useNumber === 'plural' });
  };
  const before = forms(original);
  const after = forms(noun);
  const changed = after.map((word, index) => ({ word, previous: before[index], index })).filter(change => change.previous && change.word.hi !== change.previous.hi);
  const reset = () => { setShown(false); setGuesses({}); };
  const label = aspect === 'oblique' ? 'In the oblique' : 'Result';
  return <Page title={sandbox ? 'Grammar sandbox' : 'Sentence Ripple'} trailing={<Back />} subtitle="Change a noun and see which other words follow it.">
    <View style={styles.wrap}><Chip label="Demonstration" selected={!challenge} onPress={() => { setChallenge(false); reset(); }} /><Chip label="Challenge" selected={challenge} onPress={() => { setChallenge(true); reset(); }} /></View>
    <View style={styles.wrap}>
      {scenarios.map((item, i) => <Chip key={item.name} label={item.name} selected={scenario === i} onPress={() => { setScenario(i); setNoun(item.ids[1]); setAdjective(''); setNumber('singular'); setAspect('past'); reset(); }} />)}
    </View>
    <Panel>
      <View style={styles.heading}><Type kind="small" strong>Original</Type><AudioButton text={join(before, aspect !== 'oblique').hi} /></View>
      <Hindi value={join(before, aspect !== 'oblique')} size={23} />
    </Panel>
    <Section title="Replace the noun">
      <View style={styles.wrap}>{current.ids.map(id => <Chip key={id} label={nounMap[id].en} selected={id === nounId} onPress={() => { setNoun(id); reset(); }} />)}</View>
    </Section>
    {sandbox && <Panel>
      {scenario !== 0 && <><Type strong>Subject</Type><View style={styles.wrap}>{Object.entries(subjects).slice(0, 4).map(([id, s]) => <Chip key={id} label={id.startsWith('self') ? `I (${s.gender === 'm' ? 'masc.' : 'fem.'})` : s.ro} selected={id === subj} onPress={() => { setSubject(id); reset(); }} />)}</View></>}
      <Type strong>Adjective</Type><View style={styles.wrap}>{current.adj.map(id => <Chip key={id} label={adjectiveNames(id)} selected={selectedAdj.id === id} onPress={() => { setAdjective(id); reset(); }} />)}</View>
      <View style={styles.wrap}>{(['singular', 'plural'] as const).filter(n => n === 'singular' || Boolean(noun.plural)).map(n => <Chip key={n} label={n} selected={n === number} onPress={() => { setNumber(n); reset(); }} />)}</View>
      <Type strong>Possessive</Type><View style={styles.wrap}>{(['my', 'yourPolite', 'our'] as const).map(k => <Chip key={k} label={k === 'yourPolite' ? 'your (polite)' : k} selected={possessive === k} onPress={() => { setPossessive(k); reset(); }} />)}</View>
      <Type strong>Construction</Type><View style={styles.wrap}>{(['past', 'habitual', 'progressive', 'oblique'] as const).map(t => <Chip key={t} label={t} selected={t === aspect} onPress={() => { setAspect(t); reset(); }} />)}</View>
    </Panel>}
    {challenge && !shown ? <Panel>
      <Type strong>Predict the new forms</Type>
      {changed.length ? changed.map(({ word, previous, index }) => <View key={index} style={{ gap: 4 }}>
        <Type kind="small" color={p.muted}>{word.role} · {previous.hi}</Type>
        <Field value={guesses[index] ?? ''} placeholder={`New ${word.role.toLowerCase()}`} onChangeText={input => setGuesses(old => ({ ...old, [index]: input }))} />
      </View>) : <Type color={p.muted}>Choose a different noun to make a prediction.</Type>}
      <Button label="Reveal changes" disabled={!changed.length} onPress={() => setShown(true)} />
    </Panel> : <>
      <Animated.View key={join(after).hi} entering={FadeIn.duration(reduced ? 0 : 220).reduceMotion(ReduceMotion.System)}>
        <Panel tone={p.soft}>
          <View style={styles.heading}><Type kind="small" strong>{label}</Type><AudioButton text={join(after, aspect !== 'oblique').hi} /></View>
          <Hindi value={join(after, aspect !== 'oblique')} size={26} />
        </Panel>
      </Animated.View>
      {changed.length ? changed.map(({ word, previous, index }) => <Panel key={index}>
        <View style={styles.wrap}><Hindi value={previous} size={19} /><Icon name="arrow-right" color={p.brand} size={16} /><Hindi value={word} size={19} /></View>
        <Type kind="small" color={p.muted}>{word.note}</Type>
        {challenge && <Type kind="small" color={accepts(guesses[index] ?? '', [word.hi, word.ro]) ? p.good : p.bad}>{accepts(guesses[index] ?? '', [word.hi, word.ro]) ? 'Your prediction matches.' : 'Compare your prediction with the new form.'}</Type>}
      </Panel>) : <Type color={p.muted}>The forms are the same in this comparison.</Type>}
    </>}
  </Page>;
}

const samples = [
  past(subjects.ram, verbMap.read, { words: phrase(nounMap.book, { possessive: 'my', adjective: adjectiveMap.new }), gender: 'f' }),
  past(subjects.sita, verbMap.drink, { words: phrase(nounMap.water, { adjective: adjectiveMap.cold }), gender: 'm' }),
  present(subjects.sita, verbMap.read, 'habitual', nounMap.newspaper),
];
export function XRayScreen() {
  const p = useTheme();
  const reduced = useProgress(s => s.settings.reducedMotion);
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState(0);
  const [show, setShow] = useState(true);
  const [challenge, setChallenge] = useState(false);
  const [guess, setGuess] = useState<number | undefined>();
  const words = samples[index];
  const target = words.at(-1)?.controller === undefined ? words.length - 2 : words.length - 1;
  const selected = words[challenge ? target : active];
  const controller = selected.controller;
  const indicated = challenge ? guess : active;
  return <Page title="Sentence X-Ray" trailing={<Back />} subtitle="Tap a word to see its job and what controls it.">
    <View style={styles.wrap}>{samples.map((_, i) => <Chip key={i} label={['Possessive + past', 'Object agreement', 'Present habitual'][i]} selected={i === index} onPress={() => { setIndex(i); setActive(0); setGuess(undefined); }} />)}</View>
    <Panel>
      <View style={styles.heading}><Type strong>{challenge ? 'Tap the controlling word' : 'Explore the words'}</Type><AudioButton text={join(words, true).hi} /></View>
      <View style={styles.wrap}>{words.map((word, i) => <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: i === indicated }} onPress={() => challenge ? setGuess(i) : setActive(i)}
        style={{ paddingVertical: 6, paddingHorizontal: 10, minHeight: 48, borderRadius: 10, backgroundColor: i === indicated || (show && !challenge && i === controller) ? p.soft : p.quiet }}><Hindi value={word} size={21} /></Pressable>)}</View>
    </Panel>
    <View style={styles.wrap}>
      <Chip label={challenge ? 'Exit challenge' : 'Find the controller'} selected={challenge} onPress={() => { setChallenge(v => !v); setGuess(undefined); }} />
      {!challenge && <Chip label={show ? 'Hide controller' : 'Reveal controller'} selected={show} onPress={() => setShow(v => !v)} />}
    </View>
    <Panel tone={p.soft}>
      <Type kind="card" strong>{selected.role}</Type>
      <Hindi value={selected} size={24} />
      {(!challenge || guess !== undefined) && <Type>{selected.note}</Type>}
      {challenge && guess !== undefined && <Type strong color={guess === controller ? p.good : p.bad}>{guess === controller ? 'You found the controller.' : 'Try the highlighted form’s controller again.'}</Type>}
      {controller !== undefined && (show && !challenge || guess === controller) &&
        <Animated.View entering={FadeIn.duration(reduced ? 0 : 180).reduceMotion(ReduceMotion.System)} style={styles.wrap}>
          <Hindi value={words[controller]} size={17} />
          <Svg width={38} height={18} viewBox="0 0 38 18"><Path d="M2 9h32m-8-6 8 6-8 6" fill="none" stroke={p.brand} strokeWidth={1.7} strokeLinecap="round" /></Svg>
          <Hindi value={selected} size={17} />
        </Animated.View>}
    </Panel>
  </Page>;
}

const filters = ['All', 'Masculine', 'Feminine', 'Variable', 'Exceptions', 'Loanwords', 'Weak', 'Mastered'];
export function DictionaryScreen() {
  const p = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const { attempts, reviews } = useProgress();
  const matches = useMemo(() => {
    const missed = new Set(attempts.filter(a => !a.correct).map(a => a.nounId));
    const mastered = new Set(attempts.filter(a => reviews.some(r => r.exerciseId === a.exerciseId && r.repetitions >= 3)).map(a => a.nounId));
    const needle = query.toLowerCase().normalize('NFC').trim();
    return nouns.filter(n => [n.en, n.hi, n.ro, n.category].some(value => value.normalize('NFC').includes(needle) || value.toLowerCase().includes(needle)))
      .filter(n => ({ All: true, Masculine: n.gender === 'm', Feminine: n.gender === 'f', Variable: n.flags.includes('variable'),
        Exceptions: n.flags.includes('exception'), Loanwords: n.flags.includes('loan'), Weak: missed.has(n.id), Mastered: mastered.has(n.id) })[filter]);
  }, [attempts, filter, query, reviews]);
  return <View style={{ flex: 1, backgroundColor: p.bg }}>
    <FlatList data={matches} keyExtractor={n => n.id} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingBottom: 35, gap: 9 }]}
      ListHeaderComponent={<View style={{ gap: 13, paddingTop: 34, paddingBottom: 10 }}>
        <View style={styles.heading}><Type kind="title" style={styles.grow}>Dictionary</Type><Back /></View>
        <Field value={query} onChangeText={setQuery} placeholder="Search Hindi, Romanized Hindi or English" />
        <View style={styles.wrap}>{filters.map(name => <Chip key={name} label={name} selected={filter === name} onPress={() => setFilter(name)} />)}</View>
        <Type kind="small" color={p.muted}>{matches.length} words</Type>
      </View>}
      ListEmptyComponent={<Panel><Type>No words match this search.</Type><Button tone="bare" label="Reset search" onPress={() => { setQuery(''); setFilter('All'); }} /></Panel>}
      renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => router.open({ name: 'word', id: item.id })} style={({ pressed }) => [styles.item, { borderColor: p.line, backgroundColor: pressed ? p.soft : p.surface }]}>
        <WordArt noun={item} size={43} /><View style={styles.grow}><Hindi value={item} size={19} /><Type kind="small">{item.en}</Type></View><GenderBadge noun={item} />
      </Pressable>} />
  </View>;
}

export function WordScreen({ id }: { id: string }) {
  const p = useTheme();
  const router = useRouter();
  const { bookmarks, attempts, reviews } = useProgress();
  const noun = nounMap[id];
  if (!noun) return <Page title="Word unavailable" trailing={<Back />}><Type>This entry is unavailable.</Type></Page>;
  const saved = bookmarks.includes(id);
  const count = attempts.filter(a => a.nounId === id);
  const mastered = count.some(a => reviews.some(r => r.exerciseId === a.exerciseId && r.repetitions >= 3));
  const examples = vocabularyExamples(noun);
  return <Page title="Word details" trailing={<Back />}>
    <Panel tone={p.soft}>
      <View style={styles.heading}><WordArt noun={noun} /><AudioButton text={noun.hi} /></View>
      <Hindi value={noun} size={36} />
      <Type kind="card" strong>{noun.en}</Type>
      <View style={styles.wrap}><GenderBadge noun={noun} /><Chip label={noun.category} />{noun.flags.includes('exception') && <Chip label="Ending exception" />}</View>
      {noun.flags.includes('variable') && <Type kind="small" color={p.muted}>Usage varies across speakers. The examples use a common {noun.gender === 'm' ? 'masculine' : 'feminine'} agreement pattern.</Type>}
      <Type kind="small" color={p.muted}>{mastered ? 'Mastered' : count.length ? `${count.filter(a => a.correct).length} of ${count.length} correct in practice` : 'Unpracticed'}</Type>
    </Panel>
    <View style={styles.wrap}><Button icon="play" label="Practice this word" onPress={() => router.start({ noun: noun.id })} /><Button tone="secondary" icon="bookmark" label={saved ? 'Remove bookmark' : 'Bookmark'} onPress={() => void setBookmark(id)} /></View>
    <Section title="Forms">
      <Panel>
        <Type kind="small" color={p.muted}>Singular direct</Type><Hindi value={nounForm(noun)} size={20} />
        <Type kind="small" color={p.muted}>Singular oblique</Type><Hindi value={nounForm(noun, 'singular', 'oblique')} size={20} />
        {noun.plural && <><Type kind="small" color={p.muted}>Plural direct</Type><Hindi value={nounForm(noun, 'plural')} size={20} /></>}
        {noun.pluralOblique && <><Type kind="small" color={p.muted}>Plural oblique</Type><Hindi value={nounForm(noun, 'plural', 'oblique')} size={20} /></>}
      </Panel>
    </Section>
    <Section title="In context">{examples.map((example, i) => <Panel key={i} style={styles.row}><View style={styles.grow}><Hindi value={example} size={21} /></View><AudioButton text={example.hi} /></Panel>)}</Section>
  </Page>;
}

export function RulesScreen() {
  const p = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const filtered = Object.entries(rules).filter(([, rule]) => [rule.title, rule.explanation, rule.example].some(value => value.toLowerCase().includes(query.toLowerCase())));
  return <Page title="Grammar guide" trailing={<Back />}>
    <Field value={query} onChangeText={setQuery} placeholder="Search rules and examples" />
    {filtered.length === 0 && <Type color={p.muted}>No rules match that search.</Type>}
    {filtered.map(([topic, rule]) => <Panel key={topic}>
      <Type kind="card" strong>{rule.title}</Type><Type>{rule.explanation}</Type><Type color={p.brand} strong>{rule.example}</Type>
      <Button tone="secondary" label="Practice this rule" onPress={() => router.start({ topic: topic as Topic })} />
    </Panel>)}
  </Page>;
}

export function UnitScreen({ id }: { id: number }) {
  const router = useRouter();
  const p = useTheme();
  const unit = units[id - 1];
  const rule = rules[unit.topic];
  return <Page title={unit.title} subtitle={`Unit ${id} of ${units.length}`} trailing={<Back />}>
    <Panel tone={p.soft}><Type kind="card" strong>{rule.title}</Type><Type>{unit.intro}</Type><Type>{rule.explanation}</Type><View style={styles.row}><Type strong style={styles.grow}>{rule.example}</Type><AudioButton text={rule.example.replaceAll('·', '।')} /></View></Panel>
    <Section title="Lessons">{lessonKinds.map((kind, stage) => <Item key={kind} title={kind} icon={stage === 4 ? 'award' : 'play'} onPress={() => router.start({ unit: id, stage })} />)}</Section>
  </Page>;
}

export function MistakesScreen() {
  const p = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('All');
  const all = useProgress(s => s.attempts);
  const groups = [...new Map(all.filter(a => !a.correct).map(a => [a.exerciseId, a])).values()];
  const mistakes = groups.filter(a => (topic === 'All' || topic === a.topic) && [a.context, a.given, a.answer, nounMap[a.nounId ?? '']?.en ?? ''].some(value => value.toLowerCase().includes(query.toLowerCase())));
  return <Page title="My mistakes" trailing={<Back />}>
    <Field value={query} onChangeText={setQuery} placeholder="Search your answers" />
    <View style={styles.wrap}>{['All', ...new Set(groups.map(a => a.topic))].map(t => <Chip key={t} label={rules[t as Topic]?.title ?? t} selected={t === topic} onPress={() => setTopic(t)} />)}</View>
    {mistakes.length ? mistakes.map(a => {
      const related = all.filter(other => other.exerciseId === a.exerciseId);
      return <Panel key={a.id}>
        <Type strong>{a.context}</Type><Type color={p.bad}>You answered {a.given}</Type><Type color={p.good}>Expected {a.answer}</Type>
        <Type>{rules[a.topic as Topic]?.explanation}</Type>
        <Type kind="small" color={p.muted}>{related.filter(other => !other.correct).length} misses · {related.filter(other => other.correct).length} later matches</Type>
        <Button tone="secondary" label="Practice this rule" onPress={() => router.start({ topic: a.topic as Topic })} />
      </Panel>;
    }) : <Type color={p.muted}>{groups.length ? 'No mistakes match these filters.' : 'Your missed answers will appear here after practice.'}</Type>}
  </Page>;
}
