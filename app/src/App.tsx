import { HomemadeApple_400Regular } from '@expo-google-fonts/homemade-apple/400Regular';
import { LibreCaslonCondensed_400Regular } from '@expo-google-fonts/libre-caslon-condensed/400Regular';
import { LibreCaslonText_400Regular } from '@expo-google-fonts/libre-caslon-text/400Regular';
import { LibreCaslonText_400Regular_Italic } from '@expo-google-fonts/libre-caslon-text/400Regular_Italic';
import { MarckScript_400Regular } from '@expo-google-fonts/marck-script/400Regular';
import { Oranienbaum_400Regular } from '@expo-google-fonts/oranienbaum/400Regular';
import { PTSerif_400Regular } from '@expo-google-fonts/pt-serif/400Regular';
import { PTSerif_400Regular_Italic } from '@expo-google-fonts/pt-serif/400Regular_Italic';
import { DarkTheme, NavigationContainer, type InitialState } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NarratorProvider } from './audio/NarratorProvider';
import { LibraryProvider, useLibrary } from './content/LibraryProvider';
import { t } from './i18n';
import { navigationRef, type Routes } from './navigation/routes';
import { initialState, useBrowserHistory } from './navigation/useBrowserHistory';
import { NoteTab } from './notes/NoteTab';
import { ProgressProvider, useProgress } from './progress/ProgressProvider';
import { ReminderKeeper } from './reminder/ReminderKeeper';
import { SpecialKeeper } from './today/SpecialKeeper';
import { MusicKeeper } from './music/MusicKeeper';
import { ROOM_NAMES } from './rooms';
import { ClassicScreen, OfferStoryScreen } from './screens/ContributeForms';
import { BroughtScreen, ContributeScreen, MyContentScreen, VisitorIdeaScreen, WallScreen } from './screens/ContributorScreens';
import { AboutScreen, BookScreen, DeskScreen, QuizScreen } from './screens/Desk';
import { GuideScreen } from './screens/GuideScreen';
import { DebateScreen, DebatesScreen, HallScreen, HallTopicScreen, TalkScreen } from './screens/HallScreens';
import { IdeaScreen } from './screens/IdeaScreen';
import { IdeasScreen, WorksScreen } from './screens/Lists';
import { LanguageScreen } from './screens/LanguageScreen';
import { ListenScreen } from './screens/ListenScreen';
import { MatchScreen } from './screens/MatchScreen';
import { PlanScreen } from './screens/PlanScreen';
import { ContentsScreen, EditionScreen, ReadScreen } from './screens/ReadScreen';
import { ReceptionScreen } from './screens/Reception';
import { BringScreen, CollectionScreen, RoomScreen, TakeScreen, TopicsScreen } from './screens/Rooms';
import { ClosingScreen, EntranceScreen } from './screens/Scenes';
import { WindowScreen } from './screens/WindowScreen';
import { StoriesProvider } from './sources/StoriesProvider';
import { colors } from './theme';

SplashScreen.preventAutoHideAsync();

const Stack = createNativeStackNavigator<Routes>();
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.night } };

const LATIN = { HomemadeApple_400Regular, LibreCaslonCondensed_400Regular, LibreCaslonText_400Regular, LibreCaslonText_400Regular_Italic };
const CYRILLIC = { MarckScript_400Regular, Oranienbaum_400Regular, PTSerif_400Regular, PTSerif_400Regular_Italic };

/** The screens the visitor has walked through, for as long as the app is open. */
let place: InitialState | undefined;

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.night }}>
      <SafeAreaProvider>
        <ProgressProvider>
          <LibraryProvider>
            <StoriesProvider>
              <NarratorProvider>
                <Museum />
              </NarratorProvider>
            </StoriesProvider>
          </LibraryProvider>
        </ProgressProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Museum() {
  const { features, language } = useLibrary();
  // theme.ts names the fonts of each language
  const [fontsLoaded, fontError] = useFonts(language === 'ru' ? CYRILLIC : LATIN);
  const { ready } = useProgress();
  const open = ready && (fontsLoaded || !!fontError);
  // A change of language draws everything again, and the visitor stays where they were
  const start = useMemo(() => place ?? initialState(ROOM_NAMES), []);
  const followed = useBrowserHistory(ROOM_NAMES);
  const onStateChange = useCallback(() => {
    if (navigationRef.isReady()) place = navigationRef.getRootState();
    followed();
  }, [followed]);

  useEffect(() => {
    if (open) SplashScreen.hideAsync();
  }, [open]);

  if (!open) return null;
  return (
    <NavigationContainer
      ref={navigationRef}
      theme={theme}
      initialState={start}
      onReady={onStateChange}
      onStateChange={onStateChange}
      documentTitle={{ formatter: () => t('Museum of Human Ideas') }}
    >
      <StatusBar style="light" />
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: colors.night } }}>
        <Stack.Screen name="Entrance" component={EntranceScreen} />
        <Stack.Screen name="Reception" component={ReceptionScreen} />
        <Stack.Screen name="Topics" component={TopicsScreen} />
        <Stack.Screen name="Plan" component={PlanScreen} />
        <Stack.Screen name="Room" component={RoomScreen} />
        <Stack.Screen name="Works" component={WorksScreen} />
        <Stack.Screen name="Ideas" component={IdeasScreen} />
        <Stack.Screen name="Idea" component={IdeaScreen} />
        <Stack.Screen name="Listen" component={ListenScreen} />
        <Stack.Screen name="Read" component={ReadScreen} />
        <Stack.Screen name="Contents" component={ContentsScreen} />
        <Stack.Screen name="Edition" component={EditionScreen} />
        <Stack.Screen name="Window" component={WindowScreen} />
        {features.hall && (
          <>
            <Stack.Screen name="Hall" component={HallScreen} />
            <Stack.Screen name="HallTopic" component={HallTopicScreen} />
            <Stack.Screen name="Talk" component={TalkScreen} />
            <Stack.Screen name="Debates" component={DebatesScreen} />
            <Stack.Screen name="Debate" component={DebateScreen} />
          </>
        )}
        {features.contributors && (
          <>
            <Stack.Screen name="Wall" component={WallScreen} />
            <Stack.Screen name="VisitorIdea" component={VisitorIdeaScreen} />
            <Stack.Screen name="MyContent" component={MyContentScreen} />
            <Stack.Screen name="Contribute" component={ContributeScreen} />
            <Stack.Screen name="Classic" component={ClassicScreen} />
            <Stack.Screen name="OfferStory" component={OfferStoryScreen} />
            <Stack.Screen name="Bring" component={BringScreen} />
            <Stack.Screen name="Brought" component={BroughtScreen} />
          </>
        )}
        <Stack.Screen name="Collection" component={CollectionScreen} />
        <Stack.Screen name="Take" component={TakeScreen} />
        <Stack.Screen name="Desk" component={DeskScreen} />
        <Stack.Screen name="Language" component={LanguageScreen} />
        {features.guide && <Stack.Screen name="Guide" component={GuideScreen} />}
        {features.match && <Stack.Screen name="Match" component={MatchScreen} />}
        <Stack.Screen name="Book" component={BookScreen} />
        <Stack.Screen name="About" component={AboutScreen} />
        <Stack.Screen name="Closing" component={ClosingScreen} />
        <Stack.Screen name="Quiz" component={QuizScreen} />
      </Stack.Navigator>
      <ReminderKeeper />
      <SpecialKeeper />
      {features.music && <MusicKeeper />}
      {features.notes && <NoteTab />}
    </NavigationContainer>
  );
}
