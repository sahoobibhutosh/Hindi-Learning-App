import { useEffect, useState } from 'react';
import { Alert, Modal, useColorScheme, useWindowDimensions, View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { initialize, saveSession, useProgress } from './db/storage';
import { buildSession } from './grammar/sessions';
import { speak, speech } from './speech';
import { DialogueScreen, GameScreen, StoryScreen } from './ui/activities';
import { DictionaryScreen, MistakesScreen, RippleScreen, RulesScreen, UnitScreen, WordScreen, XRayScreen } from './ui/lab';
import { RouterContext, type Screen, type Start } from './ui/routes';
import { SessionScreen } from './ui/session';
import { Onboarding, SettingsScreen } from './ui/settings';
import { dark, Icon, light, Loading, Page, Button, ThemeContext, Type, type IconName } from './ui/system';
import { LabTab, LearnTab, PracticeTab, ProfileTab, ReviewTab } from './ui/tabs';

const Tab = createBottomTabNavigator();
const tabs: Record<string, { screen: typeof LearnTab; icon: IconName }> = {
  Learn: { screen: LearnTab, icon: 'map' },
  Practice: { screen: PracticeTab, icon: 'zap' },
  Review: { screen: ReviewTab, icon: 'refresh-cw' },
  'Grammar Lab': { screen: LabTab, icon: 'git-branch' },
  Profile: { screen: ProfileTab, icon: 'user' },
};

function Destination({ screen }: { screen: Screen }) {
  switch (screen.name) {
    case 'session': return <SessionScreen />;
    case 'lesson': return <UnitScreen id={screen.unit} />;
    case 'settings': return <SettingsScreen />;
    case 'dictionary': return <DictionaryScreen />;
    case 'word': return <WordScreen id={screen.id} />;
    case 'ripple': return <RippleScreen />;
    case 'sandbox': return <RippleScreen sandbox />;
    case 'xray': return <XRayScreen />;
    case 'rules': return <RulesScreen />;
    case 'mistakes': return <MistakesScreen />;
    case 'dialogue': return <DialogueScreen />;
    case 'story': return <StoryScreen />;
    case 'game': return <GameScreen mode={screen.mode} />;
    case 'placement': return <SettingsScreen />;
  }
}

export default function App() {
  const [fontReady, fontError] = useFonts({ Fraunces: Fraunces_600SemiBold, DM: DMSans_400Regular, DMStrong: DMSans_700Bold });
  const scheme = useColorScheme();
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const { ready, failure, settings } = useProgress();
  const [stack, setStack] = useState<Screen[]>([]);
  const [pending, setPending] = useState(false);
  const palette = (settings.theme === 'dark' || (settings.theme === 'system' && scheme === 'dark')) ? dark : light;
  const current = stack.at(-1);
  useEffect(() => { void initialize(); }, []);
  const open = (screen: Screen) => setStack(list => [...list, screen]);
  const close = () => {
    void speech?.stop();
    setStack(list => list.slice(0, -1));
  };

  async function launch(options: Start) {
    if (pending) return;
    setPending(true);
    try {
      const now = Date.now();
      const state = useProgress.getState();
      const { title, questions, mode } = buildSession(options, state, now);
      await saveSession({
        id: `${now}-${Math.random().toString(36).slice(2, 9)}`, title, questions, mode, unit: options.unit,
        stage: options.stage, index: 0, score: 0, combo: 0, started: now,
      });
      setStack(list => [...list.filter(screen => screen.name !== 'session'), { name: 'session' }]);
      if (state.settings.autoAudio && questions[0].audio && !['dictation', 'listening', 'audio-gender'].includes(mode ?? '')) {
        void speak(questions[0].audio).catch(() => {});
      }
    } catch { Alert.alert('Could not start practice', 'Please try again.'); }
    finally { setPending(false); }
  }

  function start(options: Start) {
    if (!useProgress.getState().session) { void launch(options); return; }
    Alert.alert('A session is in progress', 'Resume it or start a new session. Answers you submitted are already saved.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Resume', onPress: () => setStack(list => [...list.filter(s => s.name !== 'session'), { name: 'session' }]) },
      { text: 'Start new', onPress: () => void launch(options) },
    ]);
  }
  const navigationTheme = palette.dark ? DarkTheme : DefaultTheme;
  return <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.bg }}>
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ThemeContext.Provider value={palette}>
        <StatusBar style={palette.dark ? 'light' : 'dark'} />
        <RouterContext.Provider value={{ open, close, start }}>
          {failure ? <Page title="Storage unavailable"><Type>{failure}</Type><Button label="Try again" onPress={() => void initialize()} /></Page>
            : !ready || !fontReady && !fontError ? <Loading />
            : !settings.onboarded ? <Onboarding complete={() => setStack([])} />
            : <NavigationContainer theme={{ ...navigationTheme, colors: { ...navigationTheme.colors, primary: palette.brand, background: palette.bg, card: palette.surface, text: palette.ink, border: palette.line } }}>
              <Tab.Navigator screenOptions={({ route }) => ({
                headerShown: false, tabBarPosition: wide ? 'left' : 'bottom',
                tabBarVariant: wide ? 'material' : 'uikit', tabBarActiveTintColor: palette.brand, tabBarInactiveTintColor: palette.muted,
                tabBarStyle: { backgroundColor: palette.surface, borderTopColor: palette.line },
                tabBarLabelStyle: { fontFamily: 'DMStrong', fontSize: 10, marginTop: 2 },
                tabBarIcon: ({ color, size }) => <Icon name={tabs[route.name].icon} size={size - 1} color={color} />,
              })}>
                {Object.entries(tabs).map(([name, { screen }]) => <Tab.Screen key={name} name={name} component={screen} />)}
              </Tab.Navigator>
            </NavigationContainer>}
          <Modal visible={!!current} animationType={settings.reducedMotion ? 'none' : 'slide'} onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
            <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.bg }}>
              <SafeAreaProvider initialMetrics={initialWindowMetrics}>
                <View style={{ flex: 1 }}>{current && <Destination key={JSON.stringify(current)} screen={current} />}</View>
              </SafeAreaProvider>
            </GestureHandlerRootView>
          </Modal>
        </RouterContext.Provider>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  </GestureHandlerRootView>;
}
