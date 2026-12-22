// The museum's website is only files. This runs for two addresses, /notes and /article, and nothing else.
// Not under /api/: on every continuami.com address, that belongs to another service.
import { DurableObject } from 'cloudflare:workers';

import { answerArticle } from './article.mjs';
import { answerNotes } from './notes.mjs';

/** Links one visitor, and all together, may have read in a day. */
const MOST_LINKS = { sender: 40, all: 2000 };

/** One private box with every note in it. */
export class NoteBox extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS notes (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, received TEXT, note TEXT)');
  }

  /** Notes sent today, by internet address. Only in memory, for as long as this box is awake: the address is never stored. */
  senders = { day: '', count: new Map() };

  add(notes, now, most, sender) {
    const day = now.slice(0, 10);
    if (this.senders.day !== day) this.senders = { day, count: new Map() };
    const sent = (this.senders.count.get(sender) ?? 0) + notes.length;
    const today = this.sql.exec('SELECT count(*) AS c FROM notes WHERE received >= ?', day).one().c;
    if (sent > most.sender || today + notes.length > most.all) return false;
    this.senders.count.set(sender, sent);
    // A note sent twice, after a lost answer, is kept once
    for (const { id, ...note } of notes) this.sql.exec('INSERT OR IGNORE INTO notes (id, received, note) VALUES (?, ?, ?)', id, now, JSON.stringify(note));
    return true;
  }

  /** Links read today, by internet address. Like the count above, only in memory. */
  links = { day: '', all: 0, count: new Map() };

  mayFetch(sender) {
    const day = new Date().toISOString().slice(0, 10);
    if (this.links.day !== day) this.links = { day, all: 0, count: new Map() };
    const mine = (this.links.count.get(sender) ?? 0) + 1;
    if (mine > MOST_LINKS.sender || this.links.all >= MOST_LINKS.all) return false;
    this.links.count.set(sender, mine);
    this.links.all++;
    return true;
  }

  list(after) {
    return this.sql
      .exec('SELECT n, received, note FROM notes WHERE n > ? ORDER BY n LIMIT 500', after)
      .toArray()
      .map(({ n, received, note }) => ({ n, received, ...JSON.parse(note) }));
  }

  remove(numbers) {
    let removed = 0;
    for (const n of numbers) removed += this.sql.exec('DELETE FROM notes WHERE n = ?', n).rowsWritten ? 1 : 0;
    return removed;
  }
}

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    const box = () => env.NOTES.get(env.NOTES.idFromName('notes'));
    if (pathname === '/notes') return answerNotes(request, box());
    if (pathname === '/article') return answerArticle(request, box());
    return env.ASSETS.fetch(request);
  },
};
