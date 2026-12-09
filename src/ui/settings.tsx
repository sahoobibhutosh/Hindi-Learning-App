import { useState } from 'react';
import { Alert, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File } from 'expo-file-system';
import { exportBackup, parseBackup, resetProgress, restoreBackup, updateSettings, useProgress, type Settings } from '../db/storage';
import { localDay } from '../db/progress';
import { speech, useSpeechStatus } from '../speech';
import { useRouter } from './routes';
import { Button, Chip, Field, IconButton, Mascot, Page, Panel, Section, Type, styles, useTheme } from './system';

const scriptChoices = [['both', 'Both'], ['hi', 'Devanagari'], ['ro', 'Romanized']] as const;
const levels = [['New to Hindi', 1], ['Understand some Hindi', 6], ['Speak but mix up gender', 7], ['Intermediate', 14], ['Advanced grammar', 15]] as const;
const reminderId = 'hindiflow-daily';
const goals = [5, 10, 15, 20];
const apply = (changes: Partial<Settings>) => void updateSettings(changes).catch(() => Alert.alert('Could not save settings', 'Try making the change again.'));

function Options<T extends string | number>({ label, choices, value, onChange }: { label: string; choices: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
  return <View style={{ gap: 8 }}>
    <Type strong>{label}</Type>
    <View style={styles.wrap}>{choices.map(([key, name]) => <Chip key={key} label={name} selected={key === value} onPress={() => onChange(key)} />)}</View>
  </View>;
}
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const p = useTheme();
  return <View style={styles.heading}><Type style={styles.grow}>{label}</Type><Chip label={value ? 'On' : 'Off'} selected={value} onPress={() => onChange(!value)} background={value ? p.brand : p.quiet} /></View>;
}
function AudioSetup() {
  const p = useTheme();
  const { voices, recognition, scan } = useSpeechStatus();
  const selected = useProgress(s => s.settings.voice);
  return <Panel>
    <Type strong>Hindi audio</Type>
    <Type color={p.muted}>{voices.length ? `${voices.length} offline Hindi ${voices.length === 1 ? 'voice' : 'voices'} available.` : 'Install an offline Hindi voice in Android settings to hear examples. You can continue with text.'}</Type>
    <Type kind="small" color={p.muted}>{recognition ? 'An on-device recognition service is available. Hindi support is checked when recognition starts.' : 'On-device recognition is unavailable. You can still record and replay your voice.'}</Type>
    {voices.length > 0 && <Options label="Voice" value={selected} choices={[['', 'Automatic'], ...voices.map((voice, i) => [voice.id, `Voice ${i + 1} · ${voice.language}`] as const)]} onChange={voice => apply({ voice })} />}
    <View style={styles.wrap}>
      <Button tone="secondary" label="Android speech settings" icon="settings" onPress={() => { void speech?.openSettings().catch(() => Alert.alert('Open Android settings', 'Search for text-to-speech output and install a Hindi voice.')); }} />
      <Button tone="bare" label="Check again" onPress={() => void scan()} />
    </View>
  </Panel>;
}

export function Onboarding({ complete }: { complete: () => void }) {
  const p = useTheme();
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState(1);
  const [genderHelp, setGenderHelp] = useState(true);
  const [goal, setGoal] = useState(5);
  const [script, setScript] = useState<Settings['script']>('both');
  const [selfGender, setSelfGender] = useState<Settings['selfGender']>('m');
  const [busy, setBusy] = useState(false);
  async function finish() {
    if (busy) return;
    setBusy(true);
    try {
      await updateSettings({ onboarded: true, level, goal, script, selfGender, genderHelp });
      complete();
    } catch { Alert.alert('Could not save preferences', 'Try starting again.'); }
    finally { setBusy(false); }
  }
  return <Page>
    <Panel tone={p.hero} style={{ alignItems: 'center', padding: 20 }}>
      <Mascot size={115} />
      <Type kind="display" color={p.heroInk}>HindiFlow</Type>
      <Type color={p.heroMuted} style={{ textAlign: 'center' }}>Understand what makes a Hindi sentence sound right.</Type>
    </Panel>
    {step === 0 ? <>
      <Options label="How much Hindi do you know?" value={level} choices={levels.map(([label, value]) => [value, label] as const)} onChange={setLevel} />
      <Options label="Do you struggle with grammatical gender?" value={Number(genderHelp)} choices={[[1, 'Yes, often'], [0, 'Sometimes or rarely']]} onChange={value => setGenderHelp(Boolean(value))} />
    </> : step === 1 ? <>
      <Options label="Choose a reading script" value={script} choices={scriptChoices} onChange={setScript} />
      <Options label="Your daily practice goal" value={goal} choices={goals.map(value => [value, `${value} min`] as const)} onChange={setGoal} />
      <Options label="Practice saying “I” with" value={selfGender} choices={[[ 'm', 'Masculine forms'], ['f', 'Feminine forms']]} onChange={setSelfGender} />
      <Type kind="small" color={p.muted}>Lessons include both forms. You can change all preferences later.</Type>
    </> : <AudioSetup />}
    <View style={styles.wrap}>
      {step > 0 && <Button tone="secondary" label="Back" onPress={() => setStep(value => value - 1)} />}
      <Button icon="arrow-right" label={step === 2 ? 'Start learning' : 'Continue'} disabled={busy} onPress={() => step < 2 ? setStep(value => value + 1) : void finish()} />
      {step < 2 && <Button tone="bare" label="Use these defaults" disabled={busy} onPress={() => void finish()} />}
    </View>
  </Page>;
}

async function reminders(enabled: boolean) {
  try {
    if (!enabled) {
      await Notifications.cancelScheduledNotificationAsync(reminderId);
      await updateSettings({ reminders: false });
      return;
    }
    await Notifications.setNotificationChannelAsync('learning-reminders', { name: 'Learning reminders', importance: AndroidImportance.DEFAULT });
    const permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Notifications are off', 'Allow notifications in Android settings to receive reminders.');
      return;
    }
    await Notifications.cancelScheduledNotificationAsync(reminderId);
    await Notifications.scheduleNotificationAsync({
      identifier: reminderId,
      content: { title: 'Time for a little Hindi', body: 'Pick up where you left off in HindiFlow.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 19, minute: 0, channelId: 'learning-reminders' },
    });
    await updateSettings({ reminders: true });
  } catch { Alert.alert('Reminder unavailable', 'The reminder could not be changed on this device.'); }
}

export function SettingsScreen() {
  const p = useTheme();
  const router = useRouter();
  const s = useProgress(state => state.settings);
  const [goal, setGoal] = useState(String(s.goal));
  const [backupBusy, setBackupBusy] = useState(false);

  async function saveFile() {
    setBackupBusy(true);
    try {
      const data = await exportBackup();
      const folder = await Directory.pickDirectoryAsync();
      const file = folder.createFile(`HindiFlow-${localDay(Date.now())}-${Date.now()}.json`, 'application/json');
      file.write(data);
      Alert.alert('Backup saved', file.name);
    } catch (error) {
      if (!/cancel/i.test(String(error))) Alert.alert('Backup could not be saved', 'Choose a writable folder on your device.');
    } finally { setBackupBusy(false); }
  }

  async function chooseBackup() {
    setBackupBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
      if (result.canceled) return;
      const file = new File(result.assets[0].uri);
      if ((file.size ?? 0) > 32 * 1024 * 1024) throw new Error('Choose a backup smaller than 32 MB.');
      const data = parseBackup(await file.text());
      try { file.delete(); } catch { /* Temporary picker cache may already be removed. */ }
      Alert.alert('Replace learning data?', 'Restoring this backup replaces the progress and preferences on this phone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', onPress: () => void restoreBackup(data).then(() => Alert.alert('Progress restored')).catch(() => Alert.alert('Restore failed', 'Your existing progress is still available.')) },
      ]);
    } catch (error) { Alert.alert('Invalid backup', error instanceof Error ? error.message : 'Choose a HindiFlow JSON backup file.'); }
    finally { setBackupBusy(false); }
  }

  function reset() {
    Alert.alert('Reset all progress?', 'Export a backup first if you want to use this progress again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset data', style: 'destructive', onPress: () => void reminders(false).then(() => resetProgress()).then(router.close) },
    ]);
  }
  return <Page title="Settings" trailing={<IconButton name="arrow-left" label="Go back" onPress={router.close} />}>
    <Section title="Appearance">
      <Panel>
        <Options label="Reading script" value={s.script} choices={scriptChoices} onChange={script => apply({ script })} />
        <Options label="Theme" value={s.theme} choices={[[ 'system', 'System'], ['light', 'Light'], ['dark', 'Dark']]} onChange={theme => apply({ theme })} />
        <Options label="Text size" value={s.fontScale} choices={[[1, 'Standard'], [1.15, 'Large'], [1.3, 'Extra large']]} onChange={fontScale => apply({ fontScale })} />
        <Toggle label="Reduce motion" value={s.reducedMotion} onChange={reducedMotion => apply({ reducedMotion })} />
        <Options label="Masculine label color" value={s.masculine} choices={[[ '#315CBE', 'Blue'], ['#145849', 'Pine'], ['#553481', 'Violet']]} onChange={masculine => apply({ masculine })} />
        <Options label="Feminine label color" value={s.feminine} choices={[[ '#A82F68', 'Rose'], ['#7A3923', 'Clay'], ['#593A83', 'Violet']]} onChange={feminine => apply({ feminine })} />
      </Panel>
    </Section>
    <Section title="Practice">
      <Panel>
        <Options label="Self-reference" value={s.selfGender} choices={[[ 'm', 'Masculine'], ['f', 'Feminine']]} onChange={selfGender => apply({ selfGender })} />
        <Options label="Practice difficulty" value={s.difficulty} choices={[[ 'All', 'All'], ['Starter', 'Starter'], ['Advanced', 'Advanced']]} onChange={difficulty => apply({ difficulty })} />
        <Options label="Daily goal" value={s.goal} choices={goals.map(min => [min, `${min} min`] as const)} onChange={value => { setGoal(String(value)); apply({ goal: value }); }} />
        <View style={styles.row}><View style={styles.grow}><Field placeholder="Custom minutes (1–180)" keyboardType="number-pad" value={goal} onChangeText={setGoal} /></View>
          <Button tone="secondary" label="Save goal" disabled={!/^\d+$/.test(goal) || +goal < 1 || +goal > 180} onPress={() => apply({ goal: +goal })} /></View>
        <Toggle label="Daily reminder at 7:00 PM" value={s.reminders} onChange={value => void reminders(value)} />
        <Toggle label="Haptic answer feedback" value={s.haptics} onChange={haptics => apply({ haptics })} />
        <Button tone="secondary" label="Take placement test" onPress={() => router.start({ mode: 'placement' })} />
      </Panel>
    </Section>
    <Section title="Audio">
      <AudioSetup />
      <Panel>
        <Options label="Playback speed" value={s.audioRate} choices={[[0.5, '0.5×'], [0.75, '0.75×'], [1, '1×']]} onChange={audioRate => apply({ audioRate })} />
        <Toggle label="Pronounce examples after answers" value={s.autoAudio} onChange={autoAudio => apply({ autoAudio })} />
      </Panel>
    </Section>
    <Section title="Backup and privacy">
      <Panel>
        <Type color={p.muted}>Learning data stays on this phone. Uninstalling can delete it. Export a JSON backup before changing devices.</Type>
        <Button label="Export backup" icon="download" disabled={backupBusy} onPress={() => void saveFile()} />
        <Button tone="secondary" label="Restore backup" icon="upload" disabled={backupBusy} onPress={() => void chooseBackup()} />
        <Button tone="danger" label="Reset learning data" onPress={reset} />
      </Panel>
      <Type kind="small" color={p.muted}>HindiFlow 1.0.0 · No user account, ads, or analytics SDK.</Type>
    </Section>
  </Page>;
}
