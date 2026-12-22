/** Places in the museum. These follow app/src/navigation/hash.ts; the tests check that they agree. */
export function linksTo(museum: string | undefined) {
  const base = museum?.replace(/[#/]+$/, '');
  const to = (place: string) => (base ? `${base}/#${place}` : undefined);
  return {
    idea: (id: string) => to(`idea-${id}`),
    book: (id: string) => to(`ideas-${id}`),
    room: (name: string) => to(`room-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`),
  };
}
