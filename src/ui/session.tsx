import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { File } from 'expo-file-system';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioRecorder } from 'expo-audio';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { finishSession, recordAnswer, saveSession, useProgress, type Session } from '../db/storage';
import type { Grade } from '../db/progress';
import { nounMap, rules, units } from '../grammar/content';
import { fullSentence, isCorrect, shuffle, type Exercise } from '../grammar/exercises';
import { accepts } from '../grammar/engine';
import { recognize, speak, speech, useSpeechStatus } from '../speech';
import { useRouter } from './routes';
import { AudioButton, Button, Chip, Field, GenderBadge, Hindi, Icon, IconButton, Mascot, Meter, Page, Panel, Type, WordArt, styles, useTheme } from './system';

const listening = ['dictation', 'listening', 'audio-gender'];
const textModes = ['translate-hi', 'dictation', 'pronunciation', 'shadowing', 'describe'];
function removeRecording(uri: string | null) {
  if (!uri) return;
  try { const file = new File(uri); if (file.exists) file.delete(); } catch { /* OS can clear its cache independently. */ }
}

function Speaking({ target, onTranscript }: { target: string; onTranscript: (value: string) => void }) {
  const p = useTheme();
  const [recording, setRecording] = useState(false);
  const [working, setWorking] = useState(false);
  const [clip, setClip] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const player = useAudioPlayer(clip);
  useEffect(() => () => { void speech?.cancel(); }, []);
  useEffect(() => () => removeRecording(clip), [clip]);
  async function toggleRecording() {
    if (recording) {
      try {
        await recorder.stop();
        setClip(recorder.uri);
        await setAudioModeAsync({ allowsRecording: false });
      } catch { setNotice('Could not save this recording. You can answer by typing.'); }
      finally { setRecording(false); }
      return;
    }
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) { setNotice('Microphone access is off. You can answer by typing.'); return; }
      await speech?.stop();
      await setAudioModeAsync({ allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
      setNotice('Recording on this device. Tap Stop when you finish.');
    } catch { setNotice('Recording is unavailable. You can answer by typing.'); }
  }
  async function runRecognition() {
    setWorking(true);
    setNotice('Listening for Hindi…');
    try {
      const result = await recognize();
      if (result.status === 'ok') {
        onTranscript(result.text);
        setNotice(accepts(result.text, [target]) ? 'The transcript matches the example.' : 'Check the transcript below against the example.');
      } else {
        const messages: Record<string, string> = {
          permission: 'Microphone access is off.',
          silence: 'No clear words were recognized.',
          unavailable: 'Offline Hindi recognition is unavailable on this device.',
          cancelled: 'Recognition stopped.',
        };
        setNotice(`${messages[result.status] ?? 'Could not recognize speech.'} Record and replay, or type your answer.`);
      }
    } finally { setWorking(false); }
  }
  return <Panel>
    <Type strong>Say the example aloud</Type>
    <View style={styles.wrap}>
      <Button tone="secondary" icon={recording ? 'square' : 'mic'} label={recording ? 'Stop recording' : 'Record locally'} disabled={working}
        onPress={() => { void toggleRecording(); }} />
      {clip && !recording && <Button tone="secondary" icon="play" label="Replay recording" onPress={() => { void player.seekTo(0).then(() => player.play()); }} />}
    </View>
    <Button tone="bare" icon="check-circle" label={working ? 'Recognizing…' : 'Try offline recognition'} disabled={working || recording} onPress={() => void runRecognition()} />
    {!!notice && <Type kind="small" color={p.muted}>{notice}</Type>}
  </Panel>;
}

function Guide({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const rule = rules[exercise.topic];
  return <Panel>
    <View style={styles.heading}><Type kind="section" style={styles.grow}>{rule.title}</Type><IconButton name="x" label="Close grammar guide" onPress={onClose} /></View>
    <Type>{rule.explanation}</Type><Type strong>{rule.example}</Type>
  </Panel>;
}
function AnswerOption({ title, value, selected, correct, wrong, onPress, locked }: {
  title?: string; value: { hi: string; ro: string }; selected: boolean; correct?: boolean; wrong?: boolean; onPress: () => void; locked?: boolean;
}) {
  const p = useTheme();
  const color = correct ? p.good : wrong ? p.bad : p.brand;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled: locked }} disabled={locked} onPress={onPress}
    style={({ pressed }) => [{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderRadius: 13,
      borderColor: selected || correct || wrong ? color : p.line, backgroundColor: wrong ? p.badBg : selected || correct || pressed ? p.soft : p.surface }]}>
    {title ? <Type strong style={styles.grow}>{title}</Type> : <View style={styles.grow}><Hindi value={value} size={21} /></View>}
    {(selected || correct || wrong) && <Icon name={wrong ? 'x-circle' : 'check-circle'} color={color} size={18} />}
  </Pressable>;
}
const strip = (value: string) => value.replace(/[।.]$/u, '');

export function Question({ session, exercise }: { session: Session; exercise: Exercise }) {
  const p = useTheme();
  const settings = useProgress(s => s.settings);
  const router = useRouter();
  const audio = useSpeechStatus();
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [inputMode, setInputMode] = useState<'choices' | 'typing' | 'tiles'>('choices');
  const [tileIds, setTileIds] = useState<number[]>([]);
  const isListening = exercise.delivery === 'listen' || exercise.delivery === 'dictate' || listening.includes(session.mode ?? '');
  const isSpeaking = exercise.delivery === 'speak' || ['pronunciation', 'shadowing'].includes(session.mode ?? '');
  const isText = textModes.includes(session.mode ?? '') || exercise.delivery === 'dictate' || isSpeaking || inputMode === 'typing';
  const isTiles = session.mode === 'builder' || inputMode === 'tiles';
  const isSwipe = ['blitz', 'sort'].includes(session.mode ?? '') && !settings.reducedMotion;
  const canRead = !isListening || fallback;
  const voice = exercise.audio ?? fullSentence(exercise).hi;
  const judged = session.given !== undefined;
  const passed = judged && isCorrect(exercise, session.given ?? '');
  const noun = exercise.nounId ? nounMap[exercise.nounId] : undefined;
  const tokens = strip(settings.script === 'ro' ? exercise.answer.ro : exercise.answer.hi).split(' ');
  const tiles = shuffle(tokens.map((value, id) => ({ value, id })), session.index + 93704);
  const values = shuffle(exercise.options, session.index + session.started);
  const selectedText = isTiles ? tileIds.map(id => tokens[id]).join(' ') : answer;

  function select(value: string) { if (!judged) setAnswer(value); }
  const swipe = Gesture.Pan().activeOffsetX([-18, 18]).runOnJS(true).onEnd(e => {
    if (Math.abs(e.translationX) > 43 && !judged) select(e.translationX > 0 ? 'Masculine' : 'Feminine');
  });

  async function check(grade?: Grade) {
    if (busy || judged || !selectedText.trim()) return;
    const correct = isCorrect(exercise, selectedText);
    setBusy(true);
    try {
      const credit = !(isListening && fallback) && !isSpeaking;
      if (settings.haptics) void Haptics.notificationAsync(correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
      await recordAnswer({ ...session, score: session.score + Number(correct), combo: correct ? session.combo + 1 : 0 }, exercise, selectedText, correct, grade, credit);
      if (settings.autoAudio && !isListening) void speak(fullSentence(exercise).hi).catch(() => {});
    } catch { Alert.alert('Could not save answer', 'Your answer is still here. Try checking it again.'); }
    finally { setBusy(false); }
  }

  const prompt = <Panel tone={p.soft} style={{ padding: 18 }}>
    {(session.mode === 'visual' || session.mode === 'describe' || isSwipe) && <WordArt noun={noun} />}
    <Type kind="card" strong>{exercise.prompt}</Type>
    {canRead && exercise.text && <Hindi value={exercise.text} size={29} />}
    {canRead && noun && ['gender', 'exception', 'pattern', 'loan'].includes(exercise.topic) && <Type color={p.muted}>{noun.en}</Type>}
    {session.mode === 'visual' && noun && <GenderBadge noun={noun} />}
    {isSwipe && <Type kind="small" color={p.muted}>Swipe left for feminine or right for masculine. You can tap an answer below.</Type>}
    {!canRead && <View style={styles.row}><AudioButton text={voice} /><Type color={p.muted} style={styles.grow}>Play the Hindi example.</Type></View>}
    {!canRead && !audio.voices.length && <Button tone="secondary" label="Use the text alternative" onPress={() => setFallback(true)} />}
    {canRead && fallback && <Type kind="small" color={p.muted}>Text alternative · listening credit is paused</Type>}
    {!isListening && exercise.audio && <AudioButton text={exercise.audio} />}
  </Panel>;

  return <>
    {isSwipe ? <GestureDetector gesture={swipe}>{prompt}</GestureDetector> : prompt}
    {!judged && isSpeaking && <Speaking target={exercise.answer.hi} onTranscript={setAnswer} />}
    {!judged && session.mode === 'translate-hi' && <View style={styles.wrap}>
      {(['choices', 'typing', 'tiles'] as const).map(mode => <Chip key={mode} label={{ choices: 'Choices', typing: 'Type', tiles: 'Word bank' }[mode]} selected={inputMode === mode} onPress={() => { setInputMode(mode); setAnswer(''); setTileIds([]); }} />)}
    </View>}
    {isTiles && !judged ? <>
      <Panel><Type kind="small" color={p.muted}>Your sentence</Type><View style={styles.wrap}>
        {tileIds.map(id => <Chip key={id} label={tokens[id]} selected onPress={() => setTileIds(old => old.filter(item => item !== id))} />)}
        {!tileIds.length && <Type color={p.muted}>Tap the words in order.</Type>}
      </View></Panel>
      <View style={styles.wrap}>{tiles.filter(tile => !tileIds.includes(tile.id)).map(tile =>
        <Chip key={tile.id} label={tile.value} onPress={() => setTileIds(old => [...old, tile.id])} />)}</View>
    </> : !judged && (isText && (session.mode !== 'translate-hi' || inputMode !== 'choices')) ? <>
      <Field value={answer} onChangeText={setAnswer} placeholder="Type in Hindi or Romanized Hindi" />
      {settings.script !== 'ro' && <View style={styles.wrap}>{['ा', 'ी', 'े', 'ं', 'ँ', '़', '।'].map(letter => <Chip key={letter} label={letter} onPress={() => setAnswer(old => old + letter)} />)}</View>}
    </> : values.length > 0 && !isTiles ? <View style={{ gap: 8 }}>
      {values.map(value => <AnswerOption key={value.hi} value={value} selected={(judged ? session.given : answer) === value.hi}
        correct={judged && value.hi === exercise.answer.hi} wrong={judged && session.given === value.hi && !passed}
        onPress={() => select(value.hi)} locked={judged} />)}
    </View> : null}
    {judged ? <Animated.View entering={FadeInDown.duration(settings.reducedMotion ? 0 : 200).reduceMotion(ReduceMotion.System)}>
      <Panel tone={passed ? p.soft : p.badBg}>
        <Type strong color={passed ? p.good : p.bad}>{passed ? 'Correct' : isText ? 'Compare with the expected answer' : 'Here’s the correct form'}</Type>
        <Hindi value={exercise.answer} size={22} />
        <Type>{exercise.explanation}</Type>
        {session.credited === false && <Type kind="small" color={p.muted}>This activity is for self-assessment.</Type>}
      </Panel>
    </Animated.View> : <>
      {session.mode === 'review' && selectedText ? <View style={styles.wrap}>
        {(['Again', 'Hard', 'Good', 'Easy'] as const).map(grade => <Chip key={grade} label={grade} onPress={() => void check(grade)} />)}
      </View> : <Button label="Check answer" icon="check" disabled={!selectedText.trim() || busy || (isListening && !canRead && !audio.voices.length)} onPress={() => void check()} />}
      {isSpeaking && <Button tone="bare" label="Skip without credit" onPress={() => void recordAnswer(session, exercise, 'Skipped', false, undefined, false)} />}
    </>}
    <Button tone="bare" icon="book-open" label={guide ? 'Hide grammar guide' : 'Grammar guide'} onPress={() => setGuide(value => !value)} />
    {guide && <Guide exercise={exercise} onClose={() => setGuide(false)} />}
    {judged && noun && <Button tone="bare" icon="bookmark" label="Open word details" onPress={() => router.open({ name: 'word', id: noun.id })} />}
  </>;
}

export function SessionScreen() {
  const p = useTheme();
  const session = useProgress(s => s.session);
  const router = useRouter();
  const [result, setResult] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  async function next() {
    if (!session || busy || session.given === undefined) return;
    setBusy(true);
    try {
      if (session.index + 1 === session.questions.length) {
        setResult(session);
        await finishSession(session);
      } else {
        await saveSession({ ...session, index: session.index + 1, given: undefined, credited: undefined });
      }
      void speech?.stop();
    } catch {
      setResult(null);
      Alert.alert('Could not save progress', 'Try continuing again.');
    } finally { setBusy(false); }
  }
  if (result) {
    const percent = Math.round(result.score / result.questions.length * 100);
    const recovery = result.questions.findIndex(q => q.topic === 'perfective');
    return <Page title={percent >= 60 ? 'Nicely done' : 'Keep practicing'} trailing={<IconButton name="x" label="Close results" onPress={router.close} />}>
      <Panel tone={p.soft} style={{ alignItems: 'center', padding: 24 }}>
        <Mascot size={110} /><Type kind="display">{percent}%</Type>
        <Type strong>{result.score} of {result.questions.length} correct</Type>
        <Type color={p.muted} style={{ textAlign: 'center' }}>{result.mode === 'placement'
          ? percent >= 76 ? 'Try Unit 15, The ने switch.' : percent >= 48 ? 'Try Unit 6, My phone, my book.' : 'Try Unit 1, Grammatical gender.'
          : percent >= 60 ? 'Your session summary has been saved on this device.' : 'Review the explanations and try the questions again.'}</Type>
        {result.mode === 'placement' && <Button tone="secondary" label="Open recommended unit" onPress={() => router.open({ name: 'lesson', unit: percent >= 76 && recovery >= 0 ? 15 : percent >= 48 ? 6 : 1 })} />}
      </Panel>
      <Button label="Done" onPress={router.close} />
    </Page>;
  }
  if (!session) return <Page title="Practice"><Button label="Back to learning" onPress={router.close} /></Page>;
  return <Page>
    <View style={styles.row}>
      <IconButton name="x" label="Pause session" onPress={() => { void speech?.stop(); router.close(); }} />
      <View style={styles.grow}><Type kind="small" strong>{session.title}</Type><Meter fraction={(session.index + Number(session.given !== undefined)) / session.questions.length} label="Session progress" /></View>
      <Type kind="small" color={p.muted}>{session.index + 1}/{session.questions.length}</Type>
    </View>
    {session.unit && session.index === 0 && session.stage === 0 && session.given === undefined && <Panel>
      <Type kind="card" strong>What to look for</Type>
      <Type>{units[session.unit - 1].intro}</Type>
      <Type kind="small" color={p.muted}>{rules[units[session.unit - 1].topic].example}</Type>
    </Panel>}
    <Question key={`${session.id}:${session.index}`} session={session} exercise={session.questions[session.index]} />
    {session.given !== undefined && <Button label={session.index + 1 === session.questions.length ? 'See results' : 'Continue'} icon="arrow-right" disabled={busy} onPress={() => void next()} />}
  </Page>;
}
