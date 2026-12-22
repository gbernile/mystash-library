// The museum's website is only files. This runs for three addresses, /notes, /contribute and /article, and nothing else.
// Not under /api/: on every continuami.com address, that belongs to another service.
import { DurableObject } from 'cloudflare:workers';

import { answerArticle } from './article.mjs';
import { answerContribute } from './contribute.mjs';
import { answerNotes } from './notes.mjs';

/** Links one visitor, and all together, may have read in a day. */
const MOST_LINKS = { sender: 40, all: 2000 };

/** Ideas that were never chosen are deleted after this many days. */
const WAIT = 180;

/** One private box with every note and every visitor's idea in it. */
export class NoteBox extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS notes (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, received TEXT, note TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS ideas (n INTEGER PRIMARY KEY AUTOINCREMENT, ref TEXT UNIQUE, key TEXT, received TEXT, state TEXT, idea TEXT)');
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

  /** Ideas sent today, by internet address. Only in memory too. */
  thinkers = { day: '', count: new Map() };

  addIdea({ ref, key, idea }, now, most, sender) {
    // Sent again after a lost answer: already here
    if (this.sql.exec('SELECT 1 FROM ideas WHERE ref = ? AND key = ?', ref, key).toArray().length) return true;
    const day = now.slice(0, 10);
    if (this.thinkers.day !== day) this.thinkers = { day, count: new Map() };
    const sent = (this.thinkers.count.get(sender) ?? 0) + 1;
    const today = this.sql.exec('SELECT count(*) AS c FROM ideas WHERE received >= ?', day).one().c;
    if (sent > most.sender || today >= most.all) return false;
    this.thinkers.count.set(sender, sent);
    this.sql.exec("INSERT OR IGNORE INTO ideas (ref, key, received, state, idea) VALUES (?, ?, ?, 'waiting', ?)", ref, key, now, JSON.stringify(idea));
    return true;
  }

  /** Taken back by whoever sent it. One that already hangs stays listed, so that the museum takes it down. */
  withdraw(ref, key) {
    this.sql.exec("DELETE FROM ideas WHERE ref = ? AND key = ? AND state = 'waiting'", ref, key);
    this.sql.exec("UPDATE ideas SET state = 'withdrawn' WHERE ref = ? AND key = ?", ref, key);
  }

  /** The new ideas, and every one that has to come down. */
  listIdeas(after, now) {
    const oldest = new Date(Date.parse(now) - WAIT * 86_400_000).toISOString();
    this.sql.exec("DELETE FROM ideas WHERE state = 'waiting' AND received < ?", oldest);
    return this.sql
      .exec("SELECT n, ref, received, state, idea FROM ideas WHERE (state = 'waiting' AND n > ?) OR state = 'withdrawn' ORDER BY n LIMIT 500", after)
      .toArray()
      .map(({ idea, ...row }) => ({ ...row, ...JSON.parse(idea) }));
  }

  /** Its words are public now, so the private copy goes. The codes stay, for whoever wants it back. */
  hang(numbers) {
    let hung = 0;
    for (const n of numbers) hung += this.sql.exec("UPDATE ideas SET state = 'hung', idea = '{}' WHERE n = ? AND state = 'waiting'", n).rowsWritten ? 1 : 0;
    return hung;
  }

  removeIdeas(numbers) {
    let removed = 0;
    for (const n of numbers) removed += this.sql.exec('DELETE FROM ideas WHERE n = ?', n).rowsWritten ? 1 : 0;
    return removed;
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
    if (pathname === '/contribute') return answerContribute(request, box());
    if (pathname === '/article') return answerArticle(request, box());
    return env.ASSETS.fetch(request);
  },
};
