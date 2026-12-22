// The museum's website is only files. This runs for one address, /notes, and nothing else.
// Not under /api/: on every continuami.com address, that belongs to another service.
import { DurableObject } from 'cloudflare:workers';

import { answerNotes } from './notes.mjs';

/** One private box with every note in it. */
export class NoteBox extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS notes (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, received TEXT, note TEXT)');
  }

  add(notes, now, most) {
    const today = this.sql.exec('SELECT count(*) AS c FROM notes WHERE received >= ?', now.slice(0, 10)).one().c;
    if (today + notes.length > most) return false;
    // A note sent twice, after a lost answer, is kept once
    for (const { id, ...note } of notes) this.sql.exec('INSERT OR IGNORE INTO notes (id, received, note) VALUES (?, ?, ?)', id, now, JSON.stringify(note));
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
    if (new URL(request.url).pathname !== '/notes') return env.ASSETS.fetch(request);
    return answerNotes(request, env.NOTES.get(env.NOTES.idFromName('notes')));
  },
};
