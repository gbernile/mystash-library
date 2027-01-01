// Run 4 of the freeze test: the parts of the LIVE museum that remember or send something. Note tab, a story and a
// classic idea sent to the museum and taken back, Analyze my content, Private collection, the visitors' book,
// Today's Special on different days, and the audio guide's voice settings (with a stand-in voice: no sound here).
// Every entry it sends starts with "TEST, freeze run" and is deleted before it ends; real testers' notes and ideas are
// never touched (only numbers are read from the lists). Writes report-forms.md and exits 1 on any failure.
// Usage: MUSEUM_KEY=... node tools/freeze-test/forms-run.mjs [--site https://museum.continuami.com]
// The key is the one for /notes and /contribute (never commit it). Without it, sending is still tried but not cleaned up,
// so the run stops before sending anything.

import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const args = process.argv.slice(2);
const SITE = (args.includes('--site') ? args[args.indexOf('--site') + 1] : 'https://museum.continuami.com').replace(/\/$/, '');
const KEY = process.env.MUSEUM_KEY;
if (!KEY) { console.log('MUSEUM_KEY is needed, so that the run can delete what it sends.'); process.exit(2); }
const MARK = `TEST, freeze run ${new Date().toISOString().slice(0, 16)}, delete`;
const results = [];
const pass = (step, detail = '') => results.push({ ok: true, step, detail });
const fail = (step, detail) => results.push({ ok: false, step, detail });

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
// One visitor for the whole run, as on one phone: what the museum keeps on the device must survive reloads
const context = await browser.newContext({ viewport: { width: 412, height: 915 }, locale: 'en-US' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
// A fresh load each time, as a visitor opening a link: a change of the part after # alone would keep open panels open
const go = async (hash, wait = 3500) => { await page.goto('about:blank'); await page.goto(`${SITE}/${hash.startsWith('?') ? hash : `#${hash}`}`); await page.waitForTimeout(wait); };
const shown = (text) => page.getByText(text, { exact: false }).filter({ visible: true }).first();
const button = (name) => page.getByRole('button', { name, exact: false }).filter({ visible: true }).first();
const screenText = () => page.evaluate(() => document.body.innerText);
const privately = async (path, method = 'GET') => {
  const response = await fetch(`${SITE}${path}`, { method, headers: { authorization: `Bearer ${KEY}` } });
  return response.json();
};
async function step(name, job) {
  try { await job(); } catch (error) {
    fail(name, error.message.split('\n')[0].slice(0, 200));
    await page.screenshot({ path: `${process.env.REPORT_DIR ?? '.'}/forms-${name.replace(/\W+/g, '-')}.png` }).catch(() => {});
  }
}

// --- Note tab ----------------------------------------------------------------------------------------------------
await step('Note tab', async () => {
  await go('desk');
  await button('Note').click();
  await page.getByPlaceholder('What you liked', { exact: false }).filter({ visible: true }).first().fill(MARK);
  await button('Send note').click();
  await shown('Your note has arrived').waitFor({ timeout: 20000 });
  await button('Back to the museum').click();
  const { notes } = await privately('/notes?after=0');
  const mine = notes.filter((n) => n.text?.startsWith(MARK));
  if (!mine.length) return fail('Note tab', 'the page said "arrived" but the note is not in storage');
  const numbers = mine.map((n) => n.n).filter(Boolean);
  if (mine[0].place !== 'desk') fail('Note tab', `note recorded place "${mine[0].place}", expected "desk"`);
  await privately(`/notes?n=${numbers.join(',')}`, 'DELETE');
  const after = await privately('/notes?after=0');
  if (after.notes.some((n) => n.text?.startsWith(MARK))) return fail('Note tab', 'test note could not be deleted');
  pass('Note tab', 'sent, found in storage with its screen, deleted');
});

// --- A story for a dark window, sent and taken back -------------------------------------------------------------
async function sendAndTakeBack(name, fillForm, sendLabel) {
  await step(name, async () => {
    await fillForm();
    await page.getByRole('checkbox').filter({ visible: true }).first().click();
    await button(sendLabel).click();
    await shown('Thank you').waitFor({ timeout: 25000 });
    const { ideas } = await privately('/contribute?after=0');
    const mine = ideas.filter((i) => JSON.stringify(i).includes(MARK));
    if (!mine.length) return fail(name, 'the page thanked us but nothing arrived in storage');
    // Its copy is in the private collection, and taking it back from there tells the museum
    await go('what-you-bring');
    const title = name === 'Story' ? 'Story for “' : 'TEST idea';
    if (!(await screenText()).includes(title)) return fail(name, `sent, but "What you bring" doesn't show it (looked for "${title}")`);
    await shown(title).click();
    await page.waitForTimeout(2000);
    await button('Take it back').click();
    await page.waitForTimeout(1000);
    const confirm = button('Take it back');
    if (await confirm.count()) await confirm.click().catch(() => {});
    await page.waitForTimeout(4000);
    const again = (await privately('/contribute?after=0')).ideas.filter((i) => JSON.stringify(i).includes(MARK));
    // A waiting idea that is taken back is deleted at once; one that already hung is marked withdrawn
    const taken = again.every((i) => i.state === 'withdrawn');
    // The museum's key removes them for good, whatever the state
    const numbers = again.map((i) => i.n).filter(Boolean);
    if (numbers.length) await privately(`/contribute?n=${numbers.join(',')}`, 'DELETE');
    const left = (await privately('/contribute?after=0')).ideas.filter((i) => JSON.stringify(i).includes(MARK));
    if (left.length) fail(name, `${left.length} test entries are still in storage`);
    if (!taken && again.length) return fail(name, `"Take it back" did not mark it withdrawn (state: ${again.map((i) => i.state).join(', ')})`);
    pass(name, 'sent, arrived in storage, shown in What you bring, taken back by the visitor, deleted');
  });
}
await sendAndTakeBack('Story', async () => {
  await go('offer-meditations-004');
  await page.getByLabel('Link to the story').filter({ visible: true }).first().fill('https://www.bbc.com/news/science-environment');
  await page.getByLabel('How do they meet?').filter({ visible: true }).first().fill(`${MARK}. Two sentences that only test the form.`);
  await page.getByLabel('Your name beside it').filter({ visible: true }).first().fill('TEST');
}, 'Send it to the museum');

await sendAndTakeBack('Classic idea', async () => {
  await go('bring-classic');
  const answer = [
    `HEADLINE: TEST idea, please delete`,
    `IDEA: ${MARK}. This card only checks that the form, the storage and taking it back all work. It is not a real contribution.`,
    'AUTHOR: Jerome K. Jerome', 'AUTHOR DIED: 1927', 'BOOK: Three Men in a Boat', 'EDITION: J. W. Arrowsmith, Bristol', 'PUBLISHED: 1889',
    'QUOTATION: I like work: it fascinates me. I can sit and look at it for hours. I love to keep it by me: the idea of getting rid of it nearly breaks my heart.',
    'WHERE: Chapter XV', 'LINK: https://www.gutenberg.org/files/308/308-h/308-h.htm',
    'WHY IT MATTERS TODAY: This line is only here so that the form has enough words to accept the test card and send it.',
    'SOMETHING TO TRY: Nothing, this is a test.', 'QUESTION: Is this a test?', 'RIGHT ANSWER: Yes, a test', 'WRONG ANSWER 1: No, a real idea', 'WRONG ANSWER 2: Nobody knows',
    'ROOM: Philosophy',
  ].join('\n');
  await page.getByPlaceholder('Paste the whole answer here', { exact: false }).filter({ visible: true }).first().fill(answer);
  await page.waitForTimeout(1500);
  const plaque = page.getByLabel(/Name on it|Your name here/).filter({ visible: true }).first();
  if (await plaque.count()) await plaque.fill('TEST');
}, 'Send it to the museum');

// --- Analyze my content ------------------------------------------------------------------------------------------
const texts = {
  news: 'Scientists in Norway have found that four-day work weeks left employees less tired and just as productive, according to a two-year study of 3,000 workers published this week.',
  politics: 'Our party will cut taxes for the rich and close the borders, because the other side has betrayed the nation and only strength will save us from ruin.',
  poem: 'Because I could not stop for Death, he kindly stopped for me; the carriage held but just ourselves and Immortality.',
  recipe: 'Boil the pasta for nine minutes, fry two cloves of garlic in olive oil, add chili flakes, toss together and finish with parsley.',
  tiny: 'hi',
  italian: 'Il tempo è la cosa più preziosa che abbiamo, eppure lo sprechiamo come se non finisse mai.',
  long: Array.from({ length: 250 }, (_, i) => `Paragraph ${i} on habits, attention, work and rest, and how small choices add up over years.`).join(' '),
};
for (const [kind, text] of Object.entries(texts)) {
  await step(`Analyze: ${kind}`, async () => {
    await go('match');
    await page.getByPlaceholder('Paste a text', { exact: false }).filter({ visible: true }).first().fill(text);
    const started = Date.now();
    await button('Find the ideas').click();
    // The first time the 30 MB reader downloads; results are links to ideas
    const count = () => [...document.querySelectorAll('[role="button"]')].filter((el) => el.offsetParent && /\n[^\n]+, [^\n]+$/.test(el.innerText.trim()) && el.innerText.length < 300).length;
    await page.waitForFunction(count, null, { timeout: 150000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const found = await page.evaluate(count);
    if (found < 4) fail(`Analyze: ${kind}`, `only ${found} ideas found on the page`);
    else pass(`Analyze: ${kind}`, `${found} ideas in ${Math.round((Date.now() - started) / 1000)} s`);
  });
}

// --- Private collection and visitors' book ----------------------------------------------------------------------
await step('Private collection', async () => {
  const ideas = ['walden-003', 'meditations-010', 'the-prince-005'];
  for (const id of ideas) {
    await go(`idea-${id}`);
    await button('Keep this idea').click();
    await page.waitForTimeout(800);
  }
  const kept = async () => { await go('what-you-take'); return Number(/(\d+) ideas? you’ve kept/.exec(await screenText())?.[1] ?? 0); };
  const before = await kept();
  if (before < 3) return fail('Private collection', `after keeping 3 ideas and reloading, "What you take" counts ${before}`);
  await go(`idea-${ideas[0]}`);
  await page.getByRole('button', { name: 'Take this idea out of your private collection' }).filter({ visible: true }).first().click();
  await page.waitForTimeout(1500);
  const after = await kept();
  if (after !== before - 1) fail('Private collection', `after removing one, "What you take" counts ${after} (was ${before})`);
  else pass('Private collection', '3 kept, still there after a reload, 1 removed');
});
await step("Visitors' book", async () => {
  await go('reception');
  const words = await screenText();
  const read = /(\d+)\s*(?:ideas?|idea) read/.exec(words.replace(/\n/g, ' '));
  if (!read || Number(read[1]) < 3) fail("Visitors' book", `reception shows "${read?.[0] ?? 'no count'}" after reading 4 ideas`);
  else pass("Visitors' book", `reception shows "${read[0]}"`);
});

// --- Today's Special on different days --------------------------------------------------------------------------
await step("Today's Special", async () => {
  const seen = {};
  for (const when of ['2027-01-05T08:00:00', '2027-01-05T22:00:00', '2027-01-06T08:00:00', '2027-01-07T08:00:00']) {
    const day = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const other = await day.newPage();
    await other.clock.setFixedTime(new Date(when));
    await other.goto(`${SITE}/#reception`);
    await other.waitForTimeout(3500);
    await other.getByRole('button', { name: /Today’s Special/ }).filter({ visible: true }).first().click();
    await other.waitForTimeout(3500);
    seen[when] = (await other.evaluate(() => document.body.innerText)).slice(-1500);
    await day.close();
  }
  const [morning, night, next, third] = Object.values(seen);
  // The three works are named as "Author, Title" on lines of their own
  const books = (text) => (text.match(/^[A-Z][^\n,]{2,40}, [^\n]{3,80}$/gm) ?? []).filter((line) => !/ · |idea/i.test(line)).slice(0, 3).join(' / ');
  if (books(morning) !== books(night)) fail("Today's Special", `changed within one day: ${books(morning)} vs ${books(night)}`);
  else if (books(morning) === books(next) || books(next) === books(third)) fail("Today's Special", `same books on two days: ${books(next)}`);
  else pass("Today's Special", `5 Jan: ${books(morning)}; 6 Jan: ${books(next)}`);
});

// --- Audio guide, with a stand-in voice that records what it is asked ------------------------------------------
await step('Audio guide', async () => {
  const listener = await browser.newContext({ viewport: { width: 412, height: 915 } });
  await listener.addInitScript(() => {
    window.__spoken = [];
    const voices = [['en-US', 'English'], ['it-IT', 'Italiano'], ['es-US', 'Español'], ['fr-FR', 'Français'], ['de-DE', 'Deutsch']].map(([lang, name]) => ({ lang, name, voiceURI: name, localService: true, default: lang === 'en-US' }));
    const fake = {
      speaking: false, pending: false, paused: false,
      getVoices: () => voices,
      speak(u) { window.__spoken.push({ lang: u.voice?.lang || u.lang, rate: u.rate, text: u.text.slice(0, 60) }); setTimeout(() => { u.onstart?.({}); u.onboundary?.({ charIndex: 0, name: 'word' }); }, 10); setTimeout(() => u.onend?.({}), 400); },
      cancel() {}, pause() {}, resume() {},
      addEventListener() {}, removeEventListener() {}, onvoiceschanged: null,
    };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
    // The stand-in voices are plain objects, which a real utterance refuses, so the utterance is a stand-in too
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.voice = null; } };
  });
  const ear = await listener.newPage();
  const problems = [];
  for (const [language, expected] of [['en', 'en'], ['it', 'it'], ['es', 'es'], ['fr', 'fr'], ['de', 'de']]) {
    await ear.goto(`${SITE}/${language === 'en' ? '' : `?lang=${language}`}#idea-walden-003`);
    await ear.waitForTimeout(4000);
    await ear.evaluate(() => (window.__spoken = []));
    await ear.getByRole('button').filter({ visible: true }).nth(0).waitFor();
    const play = ear.getByRole('button', { name: /^(Short card|Scheda breve|Ficha breve|Fiche courte|Carte courte|Kurzfassung)/ }).filter({ visible: true }).first();
    if (!(await play.count())) { problems.push(`${language}: no short-card button found`); continue; }
    await play.click();
    await ear.waitForTimeout(2500);
    const spoken = await ear.evaluate(() => window.__spoken);
    if (!spoken.length) problems.push(`${language}: nothing was spoken`);
    else if (!spoken.every((s) => (s.lang ?? '').startsWith(expected))) problems.push(`${language}: spoken as ${[...new Set(spoken.map((s) => s.lang))].join(', ')}`);
  }
  // A faster speed reaches the voice
  await ear.goto(`${SITE}/#idea-walden-004`);
  await ear.waitForTimeout(4000);
  await ear.getByText('1x', { exact: true }).filter({ visible: true }).first().click();
  await ear.waitForTimeout(500);
  await ear.evaluate(() => (window.__spoken = []));
  await ear.getByRole('button', { name: /^Short card/ }).filter({ visible: true }).first().click();
  await ear.waitForTimeout(2500);
  const rates = await ear.evaluate(() => window.__spoken.map((s) => s.rate));
  if (!rates.length || rates.every((r) => r === 1)) problems.push(`after pressing 1x the voice still read at ${rates[0] ?? 'nothing'}`);
  await listener.close();
  if (problems.length) fail('Audio guide', problems.join('; '));
  else pass('Audio guide', 'English, Italian, Spanish and French ideas are read with a voice of their own language; a faster speed reaches the voice');
});

await browser.close();

// --- Report ------------------------------------------------------------------------------------------------------
const failed = results.filter((r) => !r.ok);
const report = `# Forms and private storage (Run 4), ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC\n\n${failed.length} failures in ${results.length} checks. Test entries were marked “${MARK}” and deleted.\n\n${results.map((r) => `- ${r.ok ? 'pass' : '**FAIL**'}: ${r.step}${r.detail ? `: ${r.detail}` : ''}`).join('\n')}\n${errors.length ? `\nErrors on the page: ${[...new Set(errors)].slice(0, 5).join(' | ')}\n` : ''}`;
writeFileSync(`${process.env.REPORT_DIR ?? '.'}/report-forms.md`, report);
console.log(report);
process.exit(failed.length ? 1 : 0);
