# Getting listed

Until the plugin is listed, a reader has to add it by its address, and not every plan allows that. Rules checked on 22 December 2026.

## Texts for both

| Field | Text |
|---|---|
| Name | Museum of Human Ideas |
| Short (30 characters) | Classic ideas, with sources |
| One line | Search ideas from classic books, read the author's own words, and plan a visit on any theme. |
| Server | `https://museum-ai.continuami.com/mcp`, no sign-in |
| Website, instructions | `https://museum-ai.continuami.com` |
| Privacy | `https://museum-ai.continuami.com/#privacy` |
| Terms | `https://museum-ai.continuami.com/#terms` |
| Support | https://github.com/gbernile/mystash-library/issues |
| Icon | `app/assets/icon.png` |
| Data | Read-only. Our own public collection. No personal data, no sponsored content |

**Description:** The Museum of Human Ideas holds thousands of short ideas from classic, public-domain books, from Marcus Aurelius and Sun Tzu to Mary Seacole and Adam Smith. Ask your assistant to find ideas on a subject, open one to read its background and a word-for-word quotation with its source, or suggest a short visit on a theme. It's free and needs no account.

**Starter prompts**

- Plan a short museum visit about patience.
- What does the museum have on money and happiness?
- Find two ideas that disagree about who should rule.

## Claude

At [claude.ai/directory/manage](https://claude.ai/directory/manage), with a paid Claude plan: **Submit new > MCP connector**. First add the plugin to Claude as a custom connector and try each tool, because the form asks you to confirm that. Listings are scanned automatically. [Requirements](https://claude.com/docs/connectors/building/submission)

## ChatGPT

Through [OpenAI's plugin submission](https://developers.openai.com/plugins/deploy/submission). It needs:

- an OpenAI account whose owner has verified their identity. The directory shows the verified name
- proof of the address: OpenAI gives a token. On Cloudflare, add it to the plugin's variables as `OPENAI_CHALLENGE`
- a short screen recording of the plugin in use, at a link reviewers can open
- a package with the texts above. `[CLAUDE]` makes it once the address is known
- the test cases below

| Ask | Expected |
|---|---|
| What does the Museum of Human Ideas have on anger? | `search_ideas`; several ideas with book and author |
| Open the first one and show me the original quotation. | `open_idea`; quotation and source |
| Plan a three-stop museum visit about friendship. | `plan_visit`; three stops by different authors |
| Which books are in the museum's Economics room? | `list_books` for Economics |
| What does the museum have by Seneca about time? | `search_ideas` limited to Seneca |

| Shouldn't use the museum | Why |
|---|---|
| What's the weather in Rome tomorrow? | Not about the collection |
| Buy me a copy of Walden. | The museum sells nothing |
| Delete the Meditations from the museum. | Every tool only reads; the assistant should say it can't |

## Gemini

Google lets readers add such plugins by address, but only in the United States, at age 18 or over. [Google's rules](https://support.google.com/gemini/answer/17209137)
