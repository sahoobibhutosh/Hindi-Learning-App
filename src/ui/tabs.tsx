import { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useProgress } from '../db/storage';
import { localDay, streaks } from '../db/progress';
import { nounMap, rules, units } from '../grammar/content';
import { lessonKinds, modes, type Mode } from '../grammar/exercises';
import { useRouter } from './routes';
import { Button, Chip, Icon, IconButton, Item, Mascot, Meter, Page, Panel, Section, Type, styles, useTheme } from './system';

function HeroBackdrop() {
  return <Svg width="220" height="196" viewBox="0 0 220 196" style={{ position: 'absolute', right: -20, bottom: 0 }}>
    <Path d="M53 197 C29 147 45 90 83 69 C102 57 104 22 138 21 C187 18 214 62 209 107 C208 146 232 171 219 196 Z" fill="#28694D"/>
    <Path d="M106 177 C141 144 153 104 160 51 M135 142 Q124 115 109 113 M153 102 Q172 88 188 93" fill="none" stroke="#9AC788" strokeWidth="1.4" opacity=".55"/>
    <Path d="M188 35 v18 m-9 -9 h18 M76 62 v12 m-6 -6 h12" stroke="#E7D096" opacity=".7" strokeWidth="1.6" strokeLinecap="round"/>
  </Svg>;
}

function useClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const ticker = setInterval(update, 30_000);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') update(); });
    return () => { clearInterval(ticker); listener.remove(); };
  }, []);
  return now;
}

function GoalStrip() {
  const p = useTheme();
  const { activity, xp, settings } = useProgress();
  const now = useClock();
  const streak = streaks(activity.filter(day => day.answers).map(day => day.day), now);
  const minutes = (activity.find(day => day.day === localDay(now))?.seconds ?? 0) / 60;
  return <View style={[styles.row, { justifyContent: 'space-between', gap: 6, paddingHorizontal: 4 }]}>
    <View style={[styles.row, { gap: 6 }]}><Icon name="zap" color={p.warm} size={17} /><Type kind="small" strong>{xp} XP</Type></View>
    <View style={[styles.row, { gap: 6 }]}><Icon name="trending-up" color={p.warm} size={17} /><Type kind="small" strong>{streak.current} day streak</Type></View>
    <View style={[styles.row, { gap: 6 }]}><Icon name="target" color={p.brand} size={17} /><Type kind="small" strong>{Math.floor(minutes)}/{settings.goal} min</Type></View>
  </View>;
}

export function LearnTab() {
  const p = useTheme();
  const router = useRouter();
  const { settings, completions, session } = useProgress();
  const activeUnit = units.slice(settings.level - 1).find(u => completions.filter(c => c.unit === u.id).length < 5) ?? units[0];
  const currentStage = [0, 1, 2, 3, 4].find(stage => !completions.some(c => c.unit === activeUnit.id && c.stage === stage)) ?? 4;
  const [expanded, setExpanded] = useState<number | null>(null);
  const { width } = useWindowDimensions();
  return <Page>
    <View style={[styles.heading, { paddingBottom: 2 }]}>
      <View style={styles.row}>
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: p.brand, justifyContent: 'center', alignItems: 'center' }}>
          <Type kind="card" strong color={p.onBrand}>अ</Type>
        </View>
        <Type kind="section" style={{ fontSize: 27 }}>HindiFlow</Type>
      </View>
      <Chip label="Offline" background={p.soft} color={p.brand} />
    </View>
    <GoalStrip />
    <View style={{ borderRadius: 20, backgroundColor: p.hero, overflow: 'hidden', minHeight: 213, padding: 18, justifyContent: 'center' }}>
      <HeroBackdrop />
      <View style={{ position: 'absolute', right: 3, bottom: 4 }}><Mascot size={width < 370 ? 104 : 134} /></View>
      <View style={{ width: '69%', alignItems: 'flex-start', gap: 8 }}>
        <Type kind="tag" color="#E1D299">Unit {activeUnit.id} · Lesson {currentStage + 1}</Type>
        <Type kind="title" color={p.heroInk}>{activeUnit.title}</Type>
        <Type kind="small" color={p.heroMuted}>{lessonKinds[currentStage]} · {currentStage === 4 ? '8 questions' : '5 questions'}</Type>
        <Button tone="hero" icon={session ? 'play' : 'arrow-right'} label={session ? 'Resume session' : 'Continue learning'}
          onPress={() => session ? router.open({ name: 'session' }) : router.start({ unit: activeUnit.id, stage: currentStage })} style={{ marginTop: 5, paddingHorizontal: 11 }} />
      </View>
    </View>
    <Section title="Learning path" trailing={<Type kind="small" color={p.muted}>{completions.length} / 100 lessons</Type>}>
      <Type kind="small" color={p.muted}>Jump to any unit, or follow the path in order.</Type>
      {units.map(unit => {
        const count = completions.filter(c => c.unit === unit.id).length;
        const selected = expanded === unit.id;
        const current = unit.id === activeUnit.id;
        return <View key={unit.id} style={{ gap: 7 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: selected }} onPress={() => setExpanded(selected ? null : unit.id)}
            style={({ pressed }) => [{ borderRadius: 15, borderWidth: 1, padding: 12, opacity: pressed ? 0.75 : 1, backgroundColor: current ? p.soft : p.surface, borderColor: current ? p.soft : p.line }, styles.row]}>
            <View style={{ width: 39, height: 39, borderRadius: 20, backgroundColor: current ? p.brand : p.quiet, justifyContent: 'center', alignItems: 'center' }}>
              {count === 5 ? <Icon name="check" color={current ? p.onBrand : p.good} size={18} /> : <Type strong color={current ? p.onBrand : p.muted}>{unit.id}</Type>}
            </View>
            <View style={styles.grow}><Type strong>{unit.title}</Type><Type kind="small" color={p.muted}>{current ? 'Current unit' : unit.kicker} · {count}/5</Type></View>
            <Icon name={selected ? 'chevron-up' : 'chevron-down'} color={p.muted} size={17} />
          </Pressable>
          {selected && <Panel>
            <Type color={p.muted}>{unit.intro}</Type>
            <Meter fraction={count / 5} label="Unit progress" />
            {lessonKinds.map((name, stage) => {
              const progress = completions.find(c => c.unit === unit.id && c.stage === stage);
              return <Item key={name} title={name} detail={progress ? `${progress.stars}/3 stars` : stage === 4 ? 'Unit boss battle' : 'Short lesson'}
                icon={progress ? 'check' : stage === 4 ? 'award' : 'play'} onPress={() => router.start({ unit: unit.id, stage })} />;
            })}
            <Button tone="bare" label="Open unit guide" onPress={() => router.open({ name: 'lesson', unit: unit.id })} />
          </Panel>}
        </View>;
      })}
    </Section>
  </Page>;
}

const categories = ['All', 'Gender', 'Grammar', 'Vocabulary', 'Listening', 'Speaking', 'Reading', 'Challenges'];
export function PracticeTab() {
  const p = useTheme();
  const router = useRouter();
  const [category, setCategory] = useState('All');
  const [size, setSize] = useState(5);
  const preferredDifficulty = useProgress(s => s.settings.difficulty);
  const [difficulty, setDifficulty] = useState(preferredDifficulty);
  const visible = modes.filter(mode => category === 'All' || mode[2] === category).filter(mode => (
    difficulty === 'All' || (difficulty === 'Starter' ? ['Gender', 'Vocabulary', 'Reading'].includes(mode[2]) : ['Grammar', 'Challenges', 'Listening', 'Speaking'].includes(mode[2]))
  ));
  function openMode(mode: Mode) {
    switch (mode) {
      case 'ripple': return router.open({ name: 'ripple' });
      case 'controller': return router.open({ name: 'xray' });
      case 'dialogue': return router.open({ name: 'dialogue' });
      case 'story': return router.open({ name: 'story' });
      case 'matching':
      case 'memory': return router.open({ name: 'game', mode });
      default: router.start({ mode, size });
    }
  }
  return <Page title="Practice" subtitle="Choose a skill and fit a session into your day.">
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {categories.map(label => <Chip key={label} label={label} selected={category === label} onPress={() => setCategory(label)} />)}
    </ScrollView>
    <View style={styles.wrap}>
      <Type kind="small" color={p.muted}>Questions</Type>
      {[5, 10, 15].map(count => <Chip key={count} label={String(count)} selected={size === count} onPress={() => setSize(count)} />)}
    </View>
    <View style={styles.wrap}>
      <Type kind="small" color={p.muted}>Difficulty</Type>
      {['All', 'Starter', 'Advanced'].map(label => <Chip key={label} label={label} selected={difficulty === label} onPress={() => setDifficulty(label)} />)}
    </View>
    {visible.length === 0 && <Type color={p.muted}>No activities match both filters.</Type>}
    <View style={{ gap: 8 }}>
      {visible.map(([mode, name, group, icon]) => <Item key={mode} title={name} detail={group} icon={icon} onPress={() => openMode(mode)} />)}
    </View>
  </Page>;
}

export function ReviewTab() {
  const p = useTheme();
  const router = useRouter();
  const { reviews, attempts, bookmarks } = useProgress();
  const now = useClock();
  const due = reviews.filter(card => card.due <= now);
  const mistakes = attempts.filter(a => !a.correct);
  const latest = new Map<string, typeof attempts[number]>();
  for (const attempt of attempts) if (!latest.has(attempt.exerciseId)) latest.set(attempt.exerciseId, attempt);
  const weak = [...new Set([...latest.values()].filter(a => !a.correct).map(a => a.nounId))].filter((id): id is string => Boolean(id && nounMap[id]));
  const upcoming = reviews.find(card => card.due > now);
  return <Page title="Review" subtitle="Give the words and rules you’ve learned another pass.">
    <Panel tone={p.soft}>
      <View style={styles.row}><Icon name="repeat" color={p.brand} /><Type kind="card" strong>{due.length} due for review</Type></View>
      <Type color={p.muted}>{upcoming ? `Next review ${new Date(upcoming.due).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}` : 'Cards appear here after you answer questions.'}</Type>
      <Button label={due.length ? 'Start due review' : 'Practice now'} icon="arrow-right" onPress={() => router.start({ mode: due.length ? 'review' : 'daily' })} />
    </Panel>
    <Item icon="edit-3" title="My Mistakes Notebook" detail={mistakes.length ? `${mistakes.length} recorded mistakes` : 'Corrections and explanations after practice'} onPress={() => router.open({ name: 'mistakes' })} />
    <Section title="Weak words">
      {weak.length ? weak.slice(0, 7).map(id => <Item key={id} title={nounMap[id].hi} detail={nounMap[id].en} icon="activity" onPress={() => router.open({ name: 'word', id })} />)
        : <Type color={p.muted}>Words you miss in practice will appear here.</Type>}
      {weak.length > 0 && <Button tone="secondary" label="Practice weak words" onPress={() => router.start({ mode: 'weak' })} />}
    </Section>
    <Section title="Bookmarks">
      {bookmarks.length ? bookmarks.map(id => nounMap[id] && <Item key={id} title={nounMap[id].hi} detail={nounMap[id].en} icon="bookmark" onPress={() => router.open({ name: 'word', id })} />)
        : <Type color={p.muted}>Save words from the dictionary to find them here.</Type>}
      <Button tone="bare" icon="search" label="Open dictionary" onPress={() => router.open({ name: 'dictionary' })} />
    </Section>
  </Page>;
}

export function LabTab() {
  const p = useTheme();
  const router = useRouter();
  return <Page title="Grammar Lab" subtitle="See which word controls the form of the words around it.">
    <Pressable accessibilityRole="button" onPress={() => router.open({ name: 'ripple' })}>
      <Panel tone={p.hero} style={{ overflow: 'hidden', minHeight: 177 }}>
        <HeroBackdrop />
        <Icon name="git-branch" color="#E1D299" size={27} />
        <Type kind="section" color={p.heroInk}>Sentence Ripple</Type>
        <Type color={p.heroMuted} style={{ maxWidth: 230 }}>Change one noun. Follow the changes across the sentence.</Type>
        <Icon name="arrow-right" color={p.heroInk} />
      </Panel>
    </Pressable>
    <Item icon="crosshair" title="Sentence X-Ray" detail="Tap a word and trace its agreement" onPress={() => router.open({ name: 'xray' })} />
    <Item icon="sliders" title="Grammar sandbox" detail="Experiment with subjects, nouns and aspect" onPress={() => router.open({ name: 'sandbox' })} />
    <Item icon="book-open" title="Grammar cheat sheet" detail="Examples and mini-practice for each rule" onPress={() => router.open({ name: 'rules' })} />
    <Item icon="search" title="Offline dictionary" detail="Search Hindi, English or Romanized Hindi" onPress={() => router.open({ name: 'dictionary' })} />
  </Page>;
}

function WeeklyChart() {
  const p = useTheme();
  const activity = useProgress(s => s.activity);
  const today = new Date(useClock());
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today);
    day.setDate(today.getDate() - 6 + i);
    return { day: day.toLocaleDateString(undefined, { weekday: 'short' }), count: activity.find(a => a.day === localDay(day.getTime()))?.answers ?? 0 };
  });
  const max = Math.max(1, ...week.map(d => d.count));
  return <Panel>
    <Svg height={78} viewBox="0 0 280 78" accessibilityLabel={week.map(d => `${d.day}, ${d.count} answers`).join('; ')} accessibilityRole="image">
      {week.map((day, i) => <Rect key={i} x={i * 40 + 9} y={76 - (day.count / max * 68 + 2)} width={22} height={day.count / max * 68 + 2} rx={5} fill={day.count ? p.brand : p.line} />)}
    </Svg>
    <View style={[styles.row, { justifyContent: 'space-around', gap: 0 }]}>
      {week.map((day, i) => <Type key={i} kind="small" color={p.muted}>{day.day}</Type>)}
    </View>
  </Panel>;
}

export function ProfileTab() {
  const p = useTheme();
  const router = useRouter();
  const { attempts, activity, completions, xp, reviews } = useProgress();
  const correct = attempts.filter(a => a.correct).length;
  const streak = streaks(activity.filter(a => a.answers).map(a => a.day), useClock());
  const mastered = new Set(attempts.filter(a => a.nounId && reviews.some(r => r.exerciseId === a.exerciseId && r.repetitions >= 3)).map(a => a.nounId)).size;
  const breakdown = useMemo(() => Object.entries(rules).map(([key, rule]) => {
    const all = attempts.filter(a => a.topic === key);
    return { ...rule, total: all.length, correct: all.filter(a => a.correct).length };
  }).filter(row => row.total), [attempts]);
  return <Page title="Your progress" trailing={<IconButton name="settings" label="Settings" onPress={() => router.open({ name: 'settings' })} />}>
    <Panel tone={p.soft} style={styles.row}>
      <Mascot size={62} />
      <View style={styles.grow}><Type kind="section">Level {Math.floor(xp / 150) + 1}</Type><Type color={p.muted}>{xp} XP · {mastered} words mastered</Type></View>
    </Panel>
    <View style={[styles.row, { flexWrap: 'wrap', alignItems: 'stretch' }]}>
      {[[streak.current, 'Day streak'], [streak.longest, 'Longest streak'], [attempts.length ? `${Math.round(correct / attempts.length * 100)}%` : '—', 'Accuracy'], [completions.length, 'Lessons passed']].map(([n, label]) =>
        <Panel key={label} style={{ flex: 1, minWidth: 130 }}><Type kind="section">{n}</Type><Type kind="small" color={p.muted}>{label}</Type></Panel>)}
    </View>
    <Section title="Weekly activity"><WeeklyChart /><Type kind="small" color={p.muted}>{Math.round(activity.reduce((n, row) => n + row.seconds, 0) / 60)} total minutes practiced</Type></Section>
    <Section title="Achievements">
      {[['First steps', completions.length >= 1], ['Perfect lesson', completions.some(c => c.stars === 3)], ['Three-day streak', streak.longest >= 3], ['A whole unit', units.some(u => completions.filter(c => c.unit === u.id).length === 5)]].map(([name, unlocked]) =>
        <View key={String(name)} style={[styles.row, { paddingVertical: 4 }]}><Icon name={unlocked ? 'award' : 'lock'} color={unlocked ? p.warm : p.muted} /><Type>{name}</Type><Type kind="small" color={p.muted}>{unlocked ? 'Earned' : 'Locked'}</Type></View>)}
    </Section>
    <Section title="Accuracy by skill">
      {breakdown.length ? breakdown.map(row => <Panel key={row.title}><Type strong>{row.title}</Type><Meter fraction={row.correct / row.total} label={row.title} /><Type kind="small" color={p.muted}>{row.correct} correct out of {row.total}</Type></Panel>)
        : <Type color={p.muted}>Complete a practice session to see your accuracy by skill.</Type>}
    </Section>
    <Item icon="settings" title="Settings, backup and privacy" onPress={() => router.open({ name: 'settings' })} />
  </Page>;
}
