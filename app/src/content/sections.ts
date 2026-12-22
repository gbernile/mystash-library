import type { Catalog, CatalogBook } from './types';

/** Puts each room's books in the order of its sections. Books keep their catalogue order otherwise. */
export function inSections({ books, sections = {} }: Pick<Catalog, 'books' | 'sections'>): CatalogBook[] {
  const place = (book: CatalogBook) => {
    const at = (sections[book.category] ?? []).indexOf(book.section ?? '');
    return at < 0 ? Infinity : at;
  };
  // Comparing across rooms would be meaningless, so each room is sorted on its own
  const rooms = new Map<string, CatalogBook[]>();
  for (const book of books) rooms.set(book.category, [...(rooms.get(book.category) ?? []), book]);
  return [...rooms.values()].flatMap((room) => room.sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b))));
}
