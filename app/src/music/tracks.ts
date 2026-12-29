/**
 * One recording for each room, and one for everywhere else. All free to use, each license checked on its own
 * Wikimedia Commons page; who played them is in credits.json, shown on the About page.
 * scripts/music.sh makes the files from the originals, all at the same quiet loudness.
 */
export type Track = { id: string; source: number };

export const RECEPTION: Track = { id: 'reception', source: require('../../assets/music/reception.mp3') };

export const ROOM_MUSIC: Record<string, Track> = {
  Philosophy: { id: 'philosophy', source: require('../../assets/music/philosophy.mp3') },
  Science: { id: 'science', source: require('../../assets/music/science.mp3') },
  Literature: { id: 'literature', source: require('../../assets/music/literature.mp3') },
  History: { id: 'history', source: require('../../assets/music/history.mp3') },
  // Economics: Dvořák, American Quartet, Finale. Its file follows; until then the room plays the reception's piece.
  Psychology: { id: 'psychology', source: require('../../assets/music/psychology.mp3') },
  Strategy: { id: 'strategy', source: require('../../assets/music/strategy.mp3') },
};

export const musicFor = (room: string | undefined) => (room && ROOM_MUSIC[room]) || RECEPTION;
