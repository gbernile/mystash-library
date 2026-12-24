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
  /** The book itself: at an idea's passage, at a line, or where the reader left off. */
  Read: { bookId: string; card?: string; line?: number };
  Contents: { bookId: string };
  Edition: { bookId: string };
  Window: { id: string };
  Hall: undefined;
  HallTopic: { room: string };
  Talk: { bookId: string };
  Debates: undefined;
  Debate: { id: string };
  /** The door to Analyze my content and Contribute to the museum. */
  MyContent: undefined;
  /** The visitors' wall, with the ideas the museum chose. */
  Wall: undefined;
  VisitorIdea: { id: string };
  Contribute: undefined;
  Classic: undefined;
  /** A news story for an idea whose window is dark. Without an id, the visitor chooses one. */
  OfferStory: { id?: string };
  /** The private collection: the way into the two rooms below. */
  Collection: undefined;
  /** What this visitor contributed, and what they kept. */
  Bring: undefined;
  Take: undefined;
  /** Something this visitor sent, kept on this device. */
  Brought: { ref: string };
  Desk: undefined;
  Language: undefined;
  Guide: undefined;
  Match: undefined;
  Book: undefined;
  About: undefined;
  Closing: undefined;
  Quiz: undefined;
};

export const navigationRef = createNavigationContainerRef<Routes>();
export const useNav = () => useNavigation<NavigationProp<Routes>>();
