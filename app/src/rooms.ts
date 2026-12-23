import type { ImageSource } from 'expo-image';

type Look = {
  wall: ImageSource | number;
  wallpaper: ImageSource | number;
  /** x, y, width, height on the 348 x 560 floor plan. */
  plan: [number, number, number, number];
};

/** A room for each category. To open a new wing, add it here and draw its walls. */
export const ROOMS: Record<string, Look> = {
  Philosophy: {
    wall: require('../assets/museum/room-philosophy.jpg'),
    wallpaper: require('../assets/museum/plan-philosophy.jpg'),
    plan: [7, 7, 160, 170],
  },
  Strategy: {
    wall: require('../assets/museum/room-strategy.jpg'),
    wallpaper: require('../assets/museum/plan-strategy.jpg'),
    plan: [181, 7, 160, 170],
  },
  Economics: {
    wall: require('../assets/museum/room-economics.jpg'),
    wallpaper: require('../assets/museum/plan-economics.jpg'),
    plan: [7, 191, 116, 150],
  },
  History: {
    wall: require('../assets/museum/room-history.jpg'),
    wallpaper: require('../assets/museum/plan-history.jpg'),
    plan: [137, 191, 74, 150],
  },
  Psychology: {
    wall: require('../assets/museum/room-psychology.jpg'),
    wallpaper: require('../assets/museum/plan-psychology.jpg'),
    plan: [225, 191, 116, 150],
  },
  Science: {
    wall: require('../assets/museum/room-science.jpg'),
    wallpaper: require('../assets/museum/plan-science.jpg'),
    plan: [7, 355, 116, 150],
  },
  Literature: {
    wall: require('../assets/museum/room-literature.jpg'),
    wallpaper: require('../assets/museum/plan-literature.jpg'),
    plan: [225, 355, 116, 150],
  },
};

export const ROOM_NAMES = Object.keys(ROOMS);
export const COLLECTION_WALL = require('../assets/museum/room-collection.jpg') as number;
export const CONTRIBUTIONS_WALL = require('../assets/museum/room-contributions.jpg') as number;
export const roomLook = (category: string) => ROOMS[category] ?? ROOMS.Philosophy!;
