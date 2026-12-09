import { createContext, useContext, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useProgress } from '../db/storage';
import type { Noun, TextPair } from '../grammar/content';
import { speak, speech } from '../speech';

export const light = {
  dark: false, bg: '#F7F6EF', surface: '#FFFEF9', quiet: '#EEEDE4', line: '#DEDCD0', ink: '#202C25',
  muted: '#58655B', brand: '#185844', onBrand: '#FFFFFF', soft: '#E0EDDF', hero: '#164F3C',
  heroInk: '#FFF8DF', heroMuted: '#D5E8D6', warm: '#D98742', warmBg: '#FAE9D3',
  good: '#1A6746', bad: '#A53932', badBg: '#FAE5DE', blue: '#E4EBFC', pink: '#F7E6ED',
};
export const dark = {
  dark: true, bg: '#16231D', surface: '#213129', quiet: '#293B31', line: '#42564A', ink: '#FAF8E9',
  muted: '#C2D2C5', brand: '#BDE8BB', onBrand: '#163926', soft: '#334D39', hero: '#28533E',
  heroInk: '#FFF8DF', heroMuted: '#D5E8D6', warm: '#F1AA67', warmBg: '#4C3729',
  good: '#C1EAC4', bad: '#FFB4A6', badBg: '#572F2B', blue: '#303B58', pink: '#4B3548',
};
export type Palette = typeof light;
export const ThemeContext = createContext<Palette>(light);
export const useTheme = () => useContext(ThemeContext);

export type IconName = ComponentProps<typeof Feather>['name'];
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const palette = useTheme();
  return <Feather name={name} size={size} color={color ?? palette.ink} importantForAccessibility="no" />;
}
const display = { fontFamily: 'Fraunces', letterSpacing: -0.7 };
const sizes = { display: 40, title: 32, section: 24, card: 19, body: 16, small: 13, tag: 11 } as const;
export function Type({ children, kind = 'body', color, style, strong, numberOfLines }: {
  children?: ReactNode; kind?: keyof typeof sizes; color?: string; style?: StyleProp<TextStyle>; strong?: boolean; numberOfLines?: number;
}) {
  const p = useTheme();
  const scale = useProgress(s => s.settings.fontScale);
  const serif = ['display', 'title', 'section'].includes(kind);
  return <Text numberOfLines={numberOfLines} style={[
    { color: color ?? p.ink, fontSize: sizes[kind] * scale, fontFamily: strong ? 'DMStrong' : 'DM',
      lineHeight: (sizes[kind] * (serif ? 1.13 : 1.42)) * scale, includeFontPadding: false },
    serif && display,
    kind === 'tag' && { letterSpacing: 1.15, textTransform: 'uppercase', fontFamily: 'DMStrong' },
    style,
  ]}>{children}</Text>;
}
export function Hindi({ value, size = 27, color, center = false }: { value: TextPair; size?: number; color?: string; center?: boolean }) {
  const p = useTheme();
  const script = useProgress(s => s.settings.script);
  const scale = useProgress(s => s.settings.fontScale);
  const devanagari = /[\u0900-\u097F]/u.test(value.hi);
  const align = center ? 'center' : 'left';
  return <View>
    {(script !== 'ro' || !devanagari) && <Text accessibilityLanguage={devanagari ? 'hi-IN' : 'en'} style={{ color: color ?? p.ink, fontSize: size * scale, lineHeight: size * scale * 1.43, textAlign: align, fontFamily: devanagari ? undefined : 'DMStrong' }}>{value.hi}</Text>}
    {devanagari && script !== 'hi' && <Type color={script === 'ro' ? color : p.muted} style={{ textAlign: align, fontSize: (script === 'ro' ? size : Math.max(13, size * 0.54)) * scale, lineHeight: (script === 'ro' ? size * 1.35 : Math.max(19, size * 0.7)) * scale }}>{value.ro}</Type>}
  </View>;
}
export function Page({ children, title, subtitle, trailing, fixed = false }: { children: ReactNode; title?: string; subtitle?: string; trailing?: ReactNode; fixed?: boolean }) {
  const p = useTheme();
  const content = <View style={styles.page}>
    {title && <View style={styles.heading}><View style={styles.grow}><Type kind="title">{title}</Type>{subtitle && <Type color={p.muted} style={{ marginTop: 8 }}>{subtitle}</Type>}</View>{trailing}</View>}
    {children}
  </View>;
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: p.bg }}>
    {fixed ? content : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 28 }}>{content}</ScrollView>}
  </SafeAreaView>;
}
export function Section({ title, children, trailing }: { title: string; children: ReactNode; trailing?: ReactNode }) {
  return <View style={styles.section}><View style={styles.heading}><Type kind="section" style={styles.grow}>{title}</Type>{trailing}</View>{children}</View>;
}
export function Panel({ children, style, tone }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: string }) {
  const p = useTheme();
  return <View style={[styles.panel, { backgroundColor: tone ?? p.surface, borderColor: tone ?? p.line }, style]}>{children}</View>;
}
export function Button({ label, onPress, icon, tone = 'primary', disabled, style }: {
  label: string; onPress: () => void; icon?: IconName; tone?: 'primary' | 'secondary' | 'bare' | 'hero' | 'danger'; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const p = useTheme();
  const bg = tone === 'primary' ? p.brand : tone === 'hero' ? '#E7F0C2' : tone === 'secondary' ? p.soft : tone === 'danger' ? p.badBg : 'transparent';
  const foreground = tone === 'primary' ? p.onBrand : tone === 'hero' ? '#153F2E' : tone === 'danger' ? p.bad : p.brand;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.52 : pressed ? 0.78 : 1 }, style]}>
    {icon && <Icon name={icon} color={foreground} size={18} />}<Type strong color={foreground} style={{ textAlign: 'center', flexShrink: 1 }}>{label}</Type>
  </Pressable>;
}
export function IconButton({ label, name, onPress, tint }: { label: string; name: IconName; onPress: () => void; tint?: string }) {
  const p = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, { backgroundColor: tint ?? p.soft, opacity: pressed ? 0.72 : 1 }]}><Icon name={name} color={p.brand}/></Pressable>;
}
export function Item({ title, detail, icon, onPress, right }: { title: string; detail?: string; icon: IconName; onPress: () => void; right?: ReactNode }) {
  const p = useTheme();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.item, { borderColor: p.line, backgroundColor: pressed ? p.soft : p.surface }]}>
    <View style={[styles.iconBadge, { backgroundColor: p.soft }]}><Icon name={icon} color={p.brand} /></View>
    <View style={styles.grow}><Type strong>{title}</Type>{detail && <Type kind="small" color={p.muted} style={{ marginTop: 2 }}>{detail}</Type>}</View>
    {right ?? <Icon name="chevron-right" color={p.muted} size={17} />}
  </Pressable>;
}
export function Chip({ label, selected = false, onPress, color, background }: { label: string; selected?: boolean; onPress?: () => void; color?: string; background?: string }) {
  const p = useTheme();
  const s = [styles.chip, { backgroundColor: background ?? (selected ? p.brand : p.quiet), minHeight: onPress ? 48 : 28 }];
  const text = <Type kind="small" strong color={color ?? (selected ? p.onBrand : p.ink)}>{label}</Type>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={s}>{text}</Pressable> : <View style={s}>{text}</View>;
}
export function GenderBadge({ noun }: { noun: Noun }) {
  const p = useTheme();
  const settings = useProgress(s => s.settings);
  const variable = noun.flags.includes('variable');
  const fem = noun.gender === 'f';
  return <Chip label={variable ? 'Gender varies' : fem ? 'Feminine' : 'Masculine'}
    color={p.dark || variable ? p.ink : fem ? settings.feminine : settings.masculine} background={variable ? p.warmBg : fem ? p.pink : p.blue} />;
}
export function Field({ value, onChangeText, placeholder, keyboardType = 'default' }: { value: string; onChangeText: (value: string) => void; placeholder: string; keyboardType?: 'default' | 'number-pad' }) {
  const p = useTheme();
  return <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={p.muted} keyboardType={keyboardType} autoCorrect={false}
    accessibilityLabel={placeholder} style={[styles.input, { borderColor: p.line, backgroundColor: p.surface, color: p.ink }]} />;
}
export function Meter({ fraction, color, trackColor, label }: { fraction: number; color?: string; trackColor?: string; label?: string }) {
  const p = useTheme();
  const reduced = useProgress(s => s.settings.reducedMotion);
  const clamped = Math.min(1, Math.max(0, fraction));
  const value = useSharedValue(clamped);
  const fill = useAnimatedStyle(() => {
    return { width: `${value.get() * 100}%` };
  });
  useEffect(() => { value.set(withTiming(clamped, { duration: reduced ? 0 : 220, reduceMotion: ReduceMotion.System })); }, [clamped, reduced, value]);
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }} style={[styles.meter, { backgroundColor: trackColor ?? p.quiet }]}>
    <Animated.View style={[styles.meter, { backgroundColor: color ?? p.brand }, fill]} />
  </View>;
}
export function AudioButton({ text }: { text: string }) {
  const [playing, setPlaying] = useAudioFlag();
  const p = useTheme();
  return <IconButton name={playing ? 'square' : 'volume-2'} label={playing ? 'Stop playback' : 'Play Hindi audio'} onPress={() => {
    if (playing) { void speech?.stop(); setPlaying(false); }
    else void speak(text).then(ok => { if (ok) setPlaying(true); else alert('Install a Hindi voice that works offline in Android text-to-speech settings.'); }).catch(() => alert('Hindi audio is currently unavailable.'));
  }} tint={p.soft} />;
}
function useAudioFlag() {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const listener = speech?.addListener('onPlayback', e => { if (!e.playing) setPlaying(false); });
    return () => listener?.remove();
  }, []);
  return [playing, setPlaying] as const;
}

export function Mascot({ size = 148 }: { size?: number }) {
  return <Image source={require('../../assets/illustrations/mitthu.webp')} resizeMode="contain" accessible={false} style={{ width: size, height: size }} />;
}
export function WordArt({ noun, size = 58 }: { noun?: Noun; size?: number }) {
  const p = useTheme();
  const individual: Record<string, IconName> = { book: 'book-open', phone: 'smartphone', water: 'droplet', tea: 'coffee', clock: 'clock', key: 'key', bag: 'shopping-bag', eye: 'eye', laptop: 'monitor', film: 'film', ticket: 'tag', camera: 'camera', parrot: 'feather' };
  const category: Record<string, IconName> = { Objects: 'box', Food: 'coffee', Kitchen: 'coffee', Places: 'map-pin', Travel: 'navigation', Clothes: 'shopping-bag', Nature: 'sun', Time: 'clock', Media: 'film', Office: 'briefcase', Body: 'user' };
  const icon = noun ? individual[noun.id] ?? category[noun.category] ?? 'message-square' : 'message-square';
  return <View style={{ width: size, height: size, borderRadius: size * 0.28, alignItems: 'center', justifyContent: 'center', backgroundColor: p.soft }}>
    <Icon name={icon} color={p.brand} size={size * 0.43} />
  </View>;
}
export function Loading() {
  const p = useTheme();
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: p.bg }}><ActivityIndicator size="large" color={p.brand} /></View>;
}

export const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 14, gap: 19 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  section: { gap: 10 },
  grow: { flex: 1 },
  panel: { borderWidth: 1, padding: 16, borderRadius: 17, gap: 10 },
  button: { borderRadius: 13, paddingVertical: 12, paddingHorizontal: 15, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  iconButton: { minHeight: 48, minWidth: 48, padding: 9, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  iconBadge: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 11, borderRadius: 15, borderWidth: 1, minHeight: 62 },
  chip: { alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 30 },
  input: { minHeight: 51, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, fontSize: 17 },
  meter: { height: 7, borderRadius: 5, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
