import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useProgress } from '../db/storage';
import reading from '../../assets/curriculum/reading.json';
import { nounMap, nouns } from '../grammar/content';
import { shuffle } from '../grammar/exercises';
import { useRouter } from './routes';
import { AudioButton, Button, Chip, Hindi, IconButton, Meter, Page, Panel, Type, styles, useTheme } from './system';

function Back() {
  const router = useRouter();
  return <IconButton name="arrow-left" label="Go back" onPress={router.close} />;
}
export function DialogueScreen() {
  const p = useTheme();
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const dialogue = reading.dialogues[index];
  const turn = dialogue.turns[step];
  const reset = () => { setStep(0); setNotice(''); setHistory([]); };
  return <Page title="Conversations" subtitle="Choose a reply and see where the conversation goes." trailing={<Back />}>
    <View style={styles.wrap}>{reading.dialogues.map((d, i) => <Chip key={d.id} selected={i === index} label={d.title} onPress={() => { setIndex(i); reset(); }} />)}</View>
    {history.map((reply, i) => <Panel key={i} tone={p.quiet}><Type kind="small" color={p.muted}>You</Type><Type>{reply}</Type></Panel>)}
    {turn ? <>
      <Panel tone={p.soft}><View style={styles.heading}><Type strong>Partner</Type><AudioButton text={turn.hi} /></View><Hindi value={turn} size={25} /><Type>{turn.en}</Type></Panel>
      {turn.choices.map(([hi, ro, en, next]) => <Pressable key={hi} accessibilityRole="button" onPress={() => {
        if (typeof next !== 'number') { setNotice('Try another reply. Match the situation and check which noun controls the form.'); return; }
        setHistory(old => [...old, String(hi)]); setNotice(''); setStep(next);
      }} style={({ pressed }) => [{ borderWidth: 1, borderColor: p.line, borderRadius: 14, backgroundColor: pressed ? p.soft : p.surface, padding: 12, gap: 5 }]}>
        <Hindi value={{ hi: String(hi), ro: String(ro) }} size={21} /><Type kind="small" color={p.muted}>{en}</Type>
      </Pressable>)}
      {notice && <Panel tone={p.badBg}><Type color={p.bad}>{notice}</Type></Panel>}
    </> : <Panel tone={p.soft}><Type kind="section">Conversation complete</Type><Button label="Start again" onPress={reset} /></Panel>}
  </Page>;
}

export function StoryScreen() {
  const p = useTheme();
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<number | undefined>();
  const [translation, setTranslation] = useState<number[]>([]);
  const story = reading.stories[index];
  return <Page title="Short stories" trailing={<Back />}>
    <View style={styles.wrap}>{reading.stories.map((s, i) => <Chip key={s.id} selected={i === index} label={s.title} onPress={() => { setIndex(i); setAnswer(undefined); setTranslation([]); }} />)}</View>
    <Type kind="section">{story.title}</Type>
    {story.lines.map((line, i) => <Panel key={line.hi}>
      <View style={styles.heading}><View style={styles.grow}><Hindi value={line} size={23} /></View><AudioButton text={line.hi} /></View>
      <View style={styles.wrap}>
        {line.words.map(id => <Chip key={id} label={nounMap[id].hi} onPress={() => router.open({ name: 'word', id })} />)}
        <Chip label={translation.includes(i) ? 'Hide translation' : 'Show translation'} onPress={() => setTranslation(old => old.includes(i) ? old.filter(row => row !== i) : [...old, i])} />
      </View>
      {translation.includes(i) && <Type color={p.muted}>{line.en}</Type>}
    </Panel>)}
    <Panel tone={p.soft}><Type strong>{story.question}</Type>
      {story.answers.map((label, i) => <Button key={label} label={label} tone={answer === i ? 'primary' : 'secondary'} onPress={() => setAnswer(i)} />)}
      {answer !== undefined && <Type color={answer === story.correct ? p.good : p.bad}>{story.explanation}</Type>}
    </Panel>
  </Page>;
}

type Tile = { id: string; side: 'hi' | 'en'; text: string; ro: string };
function board(mode: 'matching' | 'memory', seed: number) {
  const words = shuffle(nouns, seed).slice(0, mode === 'memory' ? 4 : 5);
  const hi = words.map(n => ({ id: n.id, side: 'hi', text: n.hi, ro: n.ro } as const));
  const en = shuffle(words, seed + 13).map(n => ({ id: n.id, side: 'en', text: n.en, ro: n.en } as const));
  return mode === 'memory' ? shuffle([...hi, ...en], seed + 23) : hi.flatMap((item, i) => [item, en[i]]);
}
export function GameScreen({ mode }: { mode: 'matching' | 'memory' }) {
  const p = useTheme();
  const reduced = useProgress(s => s.settings.reducedMotion);
  const [tiles, setTiles] = useState(() => board(mode, Date.now()));
  const [first, setFirst] = useState<number | null>(null);
  const [second, setSecond] = useState<number | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const done = matched.length === tiles.length / 2;
  function turn(index: number) {
    if (second !== null || first === index || matched.includes(tiles[index].id)) return;
    if (first === null) { setFirst(index); return; }
    const a = tiles[first];
    const b = tiles[index];
    setMoves(value => value + 1);
    if (a.id === b.id && a.side !== b.side) { setMatched(old => [...old, a.id]); setFirst(null); }
    else {
      setSecond(index);
      timer.current = setTimeout(() => { setFirst(null); setSecond(null); }, 700);
    }
  }
  const title = mode === 'memory' ? 'Memory Cards' : 'Pair Matching';
  return <Page title={title} trailing={<Back />} subtitle={mode === 'memory' ? 'Flip two cards to find a Hindi word and its English meaning.' : 'Pair each Hindi word with its English meaning.'}>
    <Meter fraction={matched.length / (tiles.length / 2)} label="Matching progress" />
    <Type kind="small" color={p.muted}>{matched.length} pairs · {moves} moves</Type>
    <View style={styles.wrap}>
      {tiles.map((tile: Tile, i) => {
        const solved = matched.includes(tile.id);
        const selected = i === first || i === second;
        const visible = mode === 'matching' || solved || selected;
        return <Pressable key={`${tile.id}:${tile.side}`} accessibilityRole="button" accessibilityLabel={visible ? tile.text : `Hidden card ${i + 1}`}
          accessibilityState={{ selected, disabled: solved }} disabled={solved} onPress={() => turn(i)}
          style={{ width: '48%', minHeight: 78, alignItems: 'center', justifyContent: 'center', backgroundColor: solved || selected ? p.soft : p.surface, borderColor: selected ? p.brand : p.line, borderWidth: 1, borderRadius: 14, padding: 8 }}>
          {visible ? <Animated.View entering={FadeIn.duration(reduced ? 0 : 135).reduceMotion(ReduceMotion.System)}><Hindi value={{ hi: tile.text, ro: tile.ro }} center size={21}/></Animated.View> : <Type kind="section" color={p.brand}>?</Type>}
        </Pressable>;
      })}
    </View>
    {done && <Panel tone={p.soft}><Type kind="section">All pairs matched</Type><Button label="Play again" onPress={() => { setTiles(board(mode, Date.now())); setMatched([]); setMoves(0); setFirst(null); setSecond(null); }} /></Panel>}
  </Page>;
}
