import { createNavigationContainerRef, useNavigation, type NavigationProp } from '@react-navigation/native';

/** Which list of ideas the reader is walking through. */
export type Walk = 'book' | 'today' | 'kept';

export type Routes = {
  Entrance: undefined;
  Reception: undefined;
  Topics: undefined;
  Plan: undefined;
  Room: { room: string };
  Works: { room: string };
  Ideas: { bookId: string };
  Idea: { id: string; walk: Walk };
  Listen: { id: string; walk: Walk };
  Window: { id: string };
  Collection: undefined;
  Desk: undefined;
  Book: undefined;
  About: undefined;
  Guide: undefined;
  Closing: undefined;
  Quiz: undefined;
};

export const navigationRef = createNavigationContainerRef<Routes>();
export const useNav = () => useNavigation<NavigationProp<Routes>>();
