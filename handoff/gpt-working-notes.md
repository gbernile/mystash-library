# GPT working notes for Wave 3 — 23 December 2026

Operational lessons only; read the current roadmap, source README, queue and audit.

## Getting the actual text

- Python `urllib.request.Request` with a browser User-Agent and ~100-second timeout worked for most books. For PG number N, download `https://www.gutenberg.org/cache/epub/N/pgN.txt` as **bytes**, plus `.../pgN-images.html`. Use the ebook page's actual download links if these fail. Verify the header, translator, edition and completeness; don't trust the filename.
- For SE, append `/text/single-page` to the approved ebook URL. Parse its body with lxml: preserve block/stanza breaks and inline text/tails, remove navigation/noteref apparatus, retain Uncopyright. Save HTML separately. Index paragraphs by chapter/section and real HTML id/name anchors, separately per volume.
- Failures: audio-only links, missing TXT (PDF/TeX/HTML only), modern introductory material hidden within otherwise old works, alternate printings/translations, inaccessible scans. For PDF-only, compare extracted text against the page; don't fabricate a plain-text download. PG #26222 (Imitation) was audio; #1653 was the approved same translation. SE and PG spelling differs: never cross-check one edition against another as proof. For scans, OCR alone is insufficient. Report unavailable or withheld text; don't silently replace editions or trim a download.

## Parallel work

Four concurrent slots worked: lead plus three drafting agents. Pre-fetch sources/indexes, give each agent one book, its exact queue row, scope, source files and overlapping deck ideas. Agents write individual files only; lead reviews and commits each completed book while others draft. Reassign immediately after completion. Plan 10–20 new decks per run (sometimes fewer); 37 rewrites fitted one long, interrupted run. Larger new-book batches required continuation. Write drafts in small chunks; long tool calls sometimes aborted when another agent finished. Save local validation/commit logs continuously; on interruption inspect main and resume unfinished slugs, not old assumptions.

## GitHub transport

Use GitHub connector; shell git credentials aren't guaranteed. Read HEAD via `github_fetch_commit(repo_full_name, commit_sha:"main")`. Other write tools use `repository_full_name`. For one file use `github_create_file(branch:"main")`; updates require fresh blob SHA. Atomic deck + source bundle: `github_create_blob` for each file; `github_create_tree(base_tree_sha: HEAD or its tree SHA, tree_elements:[{path, mode:"100644", type:"blob", sha}])` (use existing tree, never empty); `github_create_commit(parent_sha:HEAD, tree_sha:newTree, message:...)`; `github_update_ref(branch_name:"main", sha:newCommit, expected_sha:HEAD, force:false)`. Serialize pushes; on stale HEAD rebuild tree and commit onto new HEAD, never force.

For large text (Gibbon ~9.7MB), `base64 -w0` original bytes into a temporary file; read bounded chunks (e.g. dd, generous max_output_tokens) into one JS string, verify length, then create_blob encoding:"base64" once. Never concatenate separately padded base64 blocks or truncated output. Compare returned blob SHA with `git hash-object`, verify SHA-256 metadata, refetch remote file/blob. Retry transient errors; 403 requires access/patch handoff, not invented remote SHAs.

## Review and pitfalls

Before committing, exact-search every quote in both normalized TXT and HTML; normalize only permitted artifacts, not words or punctuation; verify chapter and real anchor. Run checker (or its `check_card` function locally without checkout) plus semantic review, global duplicate headline/ID checks and TF-IDF nearest-neighbor screening of headline/insight/keywords. Read every question, all options, marked answer and quote **after** shuffling; Mencius and several rewrite decks had displaced keys or no correct option. Balance non-cyclic positions; measure character lengths (max/min ≤1.15; uniquely longest correct ~⅓, report ties separately). Check word counts, paragraph breaks, American spelling, varied verb-led actions and respectful historical context. Earlier Echo over-restriction lost neutral practical cards; some quotes stopped mid-sentence.

Batch 3: 37/37, 930 cards staged; no inherited wrong keys confirmed; handoff e1f6fff. Claude audit/registration pending, no missing drafts. Repeating answer-position sequences flagged; full repository-wide checker not run locally. Stop until authorized.
