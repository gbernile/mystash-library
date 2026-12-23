import { playerOf, type Film } from '../content/talks';

export const playsHere = true;

/** TED's or YouTube's own player. Nothing is fetched from them until this is shown. Nothing may lie on top of it. */
export function Player({ film }: { film: Film }) {
  return (
    <iframe
      src={playerOf(film)}
      title={film.title}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
      // YouTube refuses to play for a page that doesn't say where it is
      referrerPolicy="strict-origin-when-cross-origin"
      style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
    />
  );
}
