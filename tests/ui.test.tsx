import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { defaults, useProgress } from '../src/db/storage';
import { dark, Hindi, ThemeContext } from '../src/ui/system';
import { LearnTab } from '../src/ui/tabs';
import { RouterContext } from '../src/ui/routes';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('@expo/vector-icons/Feather', () => ({ __esModule: true, default: () => null }));
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    ReduceMotion: { System: 'system' },
    useSharedValue: (initial: number) => ({ get: () => initial, set: jest.fn() }),
    useAnimatedStyle: () => ({}),
    withTiming: (target: number) => target,
  };
});
jest.mock('react-native-safe-area-context', () => {
  const mock = jest.requireActual('react-native-safe-area-context/jest/mock');
  return mock.default;
});

beforeEach(() => useProgress.setState({ settings: { ...defaults }, attempts: [], activity: [], xp: 0, session: null, completions: [] }));

test('shows both scripts by default and supports Romanized-only large text in dark theme', async () => {
  const word = { hi: 'मेरी किताब', ro: 'Meri kitaab' };
  await render(<Hindi value={word} />);
  expect(screen.getByText(word.hi)).toBeVisible();
  expect(screen.getByText(word.ro)).toBeVisible();
  await screen.unmount();
  useProgress.setState({ settings: { ...defaults, script: 'ro', fontScale: 1.3 } });
  await render(<ThemeContext.Provider value={dark}><Hindi value={word} /></ThemeContext.Provider>);
  expect(screen.queryByText(word.hi)).toBeNull();
  expect(screen.getByText(word.ro)).toBeVisible();
});

test('the Learn tab uses real progress and opens the first lesson', async () => {
  const start = jest.fn();
  await render(<SafeAreaProvider><RouterContext.Provider value={{ open: jest.fn(), close: jest.fn(), start }}>
    <LearnTab />
  </RouterContext.Provider></SafeAreaProvider>);
  expect(screen.getByText('0 XP')).toBeVisible();
  await fireEvent.press(screen.getByRole('button', { name: 'Continue learning' }));
  expect(start).toHaveBeenCalledWith({ unit: 1, stage: 0 });
});
