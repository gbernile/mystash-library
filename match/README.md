# Match my content

Finds the ideas closest in meaning to a visitor's text, in their own browser. Nothing is sent anywhere, and it costs nothing to run.

- `meaning.mjs`: splits the text, reads it with the model and compares it with every idea.
- `worker.mjs`: runs that beside the page. The first visit downloads about 30 MB (the model is 23 MB), and the browser keeps it.
- `model/`: all-MiniLM-L6-v2 by sentence-transformers, in Xenova's small version (Apache 2.0). SHA-256 of `model.onnx`: `afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1`.
- `ideas/`, `ideas.json`: every registered idea as the model reads it, made by `prepare.mjs`. `npm run snapshot` in `app/` runs it and reads only
  books whose headline, insight or takeaway changed, about 1.5 seconds each. `npm test` fails if one is out of date.

The engine is ONNX Runtime Web (MIT), a development dependency of `app/`. `scripts/web-preview.mjs` puts everything together in `dist/match/`.

## How well it works

Tried on 22 December 2026 with fourteen texts: eight articles from The Conversation and six short notes of the kind people write. Claude judged
the pairs without seeing which method had chosen them. Of the five ideas each method put first, this many were worth showing:

| Method | Worth showing |
|---|---|
| Same words (the plugin's kind of search) | 19 of 70 |
| Word vectors (potion-base-8M, 30 MB) | 16 of 70 |
| both together | 21 of 70 |
| bge-small, gte-small, arctic-embed-s (34 MB) | 29 to 33 of 70 |
| all-MiniLM-L12-v2 (34 MB) | 36 or 37 of 70 |
| **all-MiniLM-L6-v2 (23 MB), as used here** | 34 of 70 |

What helped: taking away what all ideas have in common, reading the takeaway as well as the insight, and counting the closest passage together
with the whole text. The page calls ideas from 0.42 up "close" (23 of 33 were worth showing) and those from 0.36 "further away" (11 of 32).

Nothing a visitor brings is filtered or refused, whatever its length or subject: it is private (G, 23 December 2026). The page always shows the four closest
ideas, however far away. When none is close, the worker reads the text again without names and numbers, which drown the meaning of a news story, and keeps the better reading.

These are one reader's judgements of a small sample, so read them as a rough guide.
