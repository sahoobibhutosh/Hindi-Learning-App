import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState } from 'react';
import { PermissionsAndroid } from 'react-native';
import { useProgress } from './db/storage';

type VoiceStatus = { voices: { id: string; language: string }[]; recognition: boolean };
type Events = { onPlayback: (event: { playing: boolean }) => void };
interface SpeechModule {
  addListener<K extends keyof Events>(event: K, listener: Events[K]): { remove(): void };
  status(): Promise<VoiceStatus>;
  speak(text: string, rate: number, voice: string): Promise<boolean>;
  stop(): Promise<void>;
  openSettings(): Promise<boolean>;
  recognize(): Promise<{ status: string; text: string }>;
  cancel(): Promise<void>;
}
export const speech = requireOptionalNativeModule<SpeechModule>('HindiSpeech');
export const noVoices: VoiceStatus = { voices: [], recognition: false };

export async function speak(text: string) {
  const { audioRate, voice } = useProgress.getState().settings;
  if (!speech || !(await speech.status()).voices.length) return false;
  return speech.speak(text, audioRate, voice);
}

export async function recognize() {
  if (!speech || !(await speech.status()).recognition) return { status: 'unavailable', text: '' };
  const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (permission !== PermissionsAndroid.RESULTS.GRANTED) return { status: 'permission', text: '' };
  return speech.recognize();
}

export function useSpeechStatus() {
  const [status, setStatus] = useState(noVoices);
  const [playing, setPlaying] = useState(false);
  async function scan() {
    try { setStatus(await speech?.status() ?? noVoices); } catch { setStatus(noVoices); }
  }
  useEffect(() => {
    let active = true;
    void speech?.status().then(result => { if (active) setStatus(result); }).catch(() => {});
    const listener = speech?.addListener('onPlayback', event => setPlaying(event.playing));
    return () => { active = false; listener?.remove(); };
  }, []);
  return { ...status, playing, scan };
}
