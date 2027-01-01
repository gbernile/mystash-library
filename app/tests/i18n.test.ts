import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

import { bestVoice, hasVoice, languagesOf, partsOf, quoteLanguage, scriptFor, sentences } from '../src/audio/script.ts';
import { byline, debatesIn, talksIn, type Talk } from '../src/content/talks.ts';
import { named, namesIn, translate, translateHall, translationIn, type Translation } from '../src/content/translated.ts';
import type { Book, Card } from '../src/content/types.ts';
import { classicMessage, readAnswer, ROOM_NAMES, samePassage } from '../src/contribute/draft.ts';
import { deskMessageFor, deskNewsOpener, messageFor, openersFor } from '../src/guide/question.ts';
import de from '../src/i18n/de.ts';
import es from '../src/i18n/es.ts';
import fr from '../src/i18n/fr.ts';
import { formFor, language, number, plural, setLanguage, t, type Dictionary, type Language } from '../src/i18n/index.ts';
import it from '../src/i18n/it.ts';
import { chooseLanguage, LANGUAGES, languageIn, offeredIn } from '../src/i18n/languages.ts';
import ru from '../src/i18n/ru.ts';
import { mayNeedHelp } from '../src/matcher/given.ts';

const SRC = new URL('../src/', import.meta.url);
const library = (path: string) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));
const catalog = library('catalog.json');

/** Runs something in another language, and comes back to English. */
function inLanguage<T>(which: Language, run: () => T): T {
  setLanguage(which);
  try {
    return run();
  } finally {
    setLanguage('en');
  }
}

// Every call of t(), phrase() and plural() in the app, and the words on screen that go through none of them
const used = { phrases: new Set<string>(), counted: new Set<string>() };
const loose: string[] = [];
/** What a visitor sees or hears. Ways of drawing, such as style and accessibilityRole, aren't here. */
const SHOWN = new Set(['label', 'missing', 'title', 'line', 'hint', 'placeholder', 'accessibilityLabel', 'handed', 'description', 'heading', 'note', 'thanks', 'caption']);
/** Names that are the same in every language, and what only the makers' eyes meet. */
const NOT_WORDS = new Set(['Aa', 'x', '%', 'https://']);
/** Not the outline of an icon, nor a color. */
const wordy = (text: string) => /\p{L}/u.test(text) && !/^(M[\d.-]|rgba?\()/.test(text) && !NOT_WORDS.has(text.trim());

for (const file of (readdirSync(SRC, { recursive: true }) as string[]).filter((name) => /\.tsx?$/.test(name) && !name.startsWith('i18n'))) {
  const source = ts.createSourceFile(file, readFileSync(new URL(file, SRC), 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const literals = (node: ts.Node): string[] =>
    ts.isStringLiteralLike(node) ? [node.text] : ts.isConditionalExpression(node) ? [...literals(node.whenTrue), ...literals(node.whenFalse)] : ts.isParenthesizedExpression(node) ? literals(node.expression) : [];
  /** Text that reaches the screen as it stands: a plain string, or the plain part of a longer one. */
  const plain = (node: ts.Node): string[] => {
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.flatMap((span) => [span.literal.text, ...plain(span.expression)])];
    if (ts.isConditionalExpression(node)) return [...plain(node.whenTrue), ...plain(node.whenFalse)];
    if (ts.isParenthesizedExpression(node)) return plain(node.expression);
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) return [...(node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? [] : plain(node.left)), ...plain(node.right)];
    return [];
  };
  const note = (node: ts.Node, texts: string[]) => {
    for (const text of texts.filter(wordy)) loose.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${text.trim()}`);
  };
  /** The function whose argument a string is, through any ? : around it. */
  const caller = (node: ts.Node): string => (ts.isCallExpression(node.parent) ? node.parent.expression.getText() : ts.isConditionalExpression(node.parent) || ts.isParenthesizedExpression(node.parent) ? caller(node.parent) : '');
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText();
      const [first, second, third] = node.arguments;
      if ((name === 't' || name === 'phrase') && first) literals(first).forEach((text) => used.phrases.add(text));
      if (name === 'plural' && second && third) {
        assert.ok(ts.isStringLiteralLike(second) && ts.isStringLiteralLike(third), `${file}: ${node.getText()}`);
        used.counted.add(third.text);
      }
    }
    if (ts.isJsxText(node)) note(node, [node.text]);
    if (ts.isJsxExpression(node) && node.expression && !ts.isJsxAttribute(node.parent)) note(node, plain(node.expression));
    if (ts.isJsxAttribute(node) && SHOWN.has(node.name.getText()) && node.initializer) note(node, plain(ts.isJsxExpression(node.initializer) ? node.initializer.expression! : node.initializer));
    if (ts.isPropertyAssignment(node) && SHOWN.has(node.name.getText()) && file.endsWith('x')) note(node, plain(node.initializer));
    // A sentence anywhere else, such as one that a function passes on. What a thrown Error says is for the makers
    if (ts.isStringLiteralLike(node) && !ts.isNewExpression(node.parent) && !/^(t|phrase|plural)$/.test(caller(node)) && /^\p{Lu}\S*( \S*[\p{Ll}\d]\S*){2,}$/u.test(node.text)) note(node, [node.text]);
    ts.forEachChild(node, visit);
  };
  visit(source);
}
// Rooms and their parts are names in the catalogue, translated where they are shown
const names = [...new Set<string>([...ROOM_NAMES, ...Object.values(catalog.sections as Record<string, string[]>).flat()])];
names.forEach((name) => used.phrases.add(name));

const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();

test('no words reach the screen without going through t()', () => {
  assert.deepEqual(loose, []);
});

test('Italian, Spanish, French and German have every phrase of the museum', () => {
  assert.ok(used.phrases.size > 400 && used.counted.size > 20);
  for (const dictionary of [it, es, fr, de]) assert.deepEqual([...used.phrases, ...used.counted].filter((key) => !(key in dictionary)), []);
});

test('no dictionary has a phrase the museum doesn’t use, or loses a part of one', () => {
  const dictionaries: Partial<Record<Language, Dictionary>> = { it, es, ru, fr, de };
  for (const [which, dictionary] of Object.entries(dictionaries) as [Language, Dictionary][]) {
    for (const [key, words] of Object.entries(dictionary)) {
      assert.ok(used.phrases.has(key) || used.counted.has(key), `${which} has an unknown phrase: ${key}`);
      assert.ok(used.counted.has(key) ? typeof words === 'object' || used.phrases.has(key) : typeof words === 'string', `${which} counts wrongly: ${key}`);
      if (typeof words === 'string') assert.deepEqual(placeholders(words), placeholders(key), `${which}: ${key}`);
      else {
        for (const n of [1, 2, 5]) assert.ok(words[formFor(which, n)], `${which} has no form for ${n}: ${key}`);
        for (const form of Object.values(words)) assert.ok(placeholders(form).every((part) => placeholders(key).includes(part)), `${which}: ${key}`);
      }
      for (const text of typeof words === 'string' ? [words] : Object.values(words)) {
        assert.ok(text.trim(), `${which} is empty: ${key}`);
        assert.doesNotMatch(text, /['"]/, `${which} has straight quotation marks: ${key}`);
      }
    }
  }
});

test('every language counts by its own rules, and what is missing stays English', () => {
  assert.deepEqual([1, 2, 5, 11, 21, 22, 112, 0].map((n) => formFor('ru', n)), ['one', 'few', 'many', 'many', 'one', 'few', 'many', 'many']);
  assert.deepEqual([0, 1, 2].map((n) => formFor('fr', n)), ['one', 'one', 'other']);
  assert.deepEqual([0, 1, 2].map((n) => formFor('it', n)), ['other', 'one', 'other']);
  assert.equal(t('Idea {n} of {count}', { n: 1, count: 30 }), 'Idea 1 of 30');
  assert.deepEqual([1, 2].map((n) => plural(n, '{n} idea', '{n} ideas')), ['1 idea', '2 ideas']);
  inLanguage('it', () => {
    assert.deepEqual([1, 2].map((n) => plural(n, '{n} idea', '{n} ideas')), ['1 idea', '2 idee']);
    assert.equal(t('Nobody wrote this down'), 'Nobody wrote this down');
    assert.equal(number(1.25), '1,25');
  });
  assert.equal(language(), 'en');
});

test('the museum speaks the language of the address, then the visitor’s choice, then the device’s, among those on offer', () => {
  assert.deepEqual(offeredIn({}), ['en']);
  assert.deepEqual(offeredIn({ languages: 'it' }), ['en']);
  assert.deepEqual(offeredIn({ languages: ['it', 'en', 'xx', 3] }), ['en', 'it']);
  assert.deepEqual(['it-IT', 'IT', 'es_MX', 'es-419', 'en-GB', 'pt-BR', 'c', undefined].map(languageIn), ['it', 'it', 'es', 'es', 'en', undefined, undefined, undefined]);
  const only = offeredIn({});
  const both = offeredIn({ languages: ['en', 'it'] });
  assert.equal(chooseLanguage({ offered: only, device: 'it-IT' }), 'en');
  assert.equal(chooseLanguage({ offered: only, chosen: 'it', device: 'it-IT' }), 'en');
  assert.equal(chooseLanguage({ offered: only, address: 'it', chosen: 'en' }), 'it');
  assert.equal(chooseLanguage({ offered: both, device: 'it-IT' }), 'it');
  assert.equal(chooseLanguage({ offered: both, chosen: 'en', device: 'it-IT' }), 'en');
  assert.equal(chooseLanguage({ offered: both, device: 'fr-FR' }), 'en');
  assert.equal(chooseLanguage({ offered: both, address: 'nonsense', device: 'it' }), 'it');
  // The build makes a folder for each of them
  assert.ok(readFileSync(new URL('../scripts/web-preview.mjs', import.meta.url), 'utf8').includes(`const LANGUAGES = [${LANGUAGES.filter((one) => one !== 'en').map((one) => `'${one}'`).join(', ')}];`));
});

const english = {
  id: 'walden-001', book: 'Walden', author: 'Thoreau', category: 'Philosophy', headline: 'H', insight: 'I.', takeaway: 'T.', sourceQuote: 'The words.', sourceCitation: 'Chapter 1', deepDive: 'D.',
  keywords: [], bridgePrompt: 'B?', echoEnabled: true, quiz: { question: 'Q?', options: ['a', 'b', 'c'], answerIndex: 2 },
} as Card;
const words = { headline: 'Titolo', insight: 'Idea.', takeaway: 'Prova.', sourceQuote: 'Le parole.', sourceCitation: 'Capitolo 1', deepDive: 'Oltre.', bridgePrompt: 'Domanda?', question: 'Quale?', options: ['x', 'y', 'z'] };
const file = (card: object): Translation => ({ language: 'it', book: 'walden', title: 'Walden', author: 'Henry David Thoreau', cards: { 'walden-001': card } });

test('a translation lies over the English idea, and the English quotation stays at hand', () => {
  const [card] = translate([english], file(words));
  assert.deepEqual([card!.headline, card!.sourceQuote, card!.original, card!.language], ['Titolo', 'Le parole.', 'The words.', 'it']);
  assert.deepEqual(card!.quiz, { question: 'Quale?', options: ['x', 'y', 'z'], answerIndex: 2 });
  assert.deepEqual([card!.id, card!.category, card!.echoEnabled], ['walden-001', 'Philosophy', true]);
  // Written in this language: the English passage shows until the author's own words are here
  const { sourceQuote: _, ...own } = words;
  const [bare] = translate([english], file(own));
  assert.deepEqual([bare!.sourceQuote, bare!.original, bare!.language], ['The words.', undefined, 'it']);
  // The author's own words, with their own place in the book, need no translation
  const [written] = translate([english], file({ ...own, ownQuote: 'Parole mie.', ownCitation: 'Capitolo I' }));
  assert.deepEqual([written!.sourceQuote, written!.sourceCitation, written!.original, written!.ownWords, quoteLanguage(written!)], ['Parole mie.', 'Capitolo I', undefined, true, 'it']);
  assert.equal(quoteLanguage(bare!), 'en');
  // Fewer options than in English could point at a wrong answer
  assert.deepEqual(translate([english], file({ ...words, options: ['x', 'y'] }))[0]!.quiz, english.quiz);
  // Half an idea is no idea, and an idea that isn't there yet stays as it is
  assert.deepEqual(translate([english], file({ headline: 'Titolo' })), [english]);
  assert.deepEqual(translate([{ ...english, id: 'walden-002' }], file(words))[0]!.language, undefined);
});

test('only a whole file for the right book counts as its translation', () => {
  const text = JSON.stringify(file(words));
  assert.ok(translationIn(text, 'it', 'walden'));
  assert.equal(translationIn(text, 'fr', 'walden'), null);
  assert.equal(translationIn(text, 'it', 'iliad'), null);
  for (const damaged of [null, '', '{"language":"it"', '[]', '<html>']) assert.equal(translationIn(damaged, 'it', 'walden'), null);
  const known = namesIn({ language: 'it', books: { republic: { title: 'La repubblica: dialogo', author: 'Platone' }, bad: { title: '' } } });
  assert.deepEqual([...known.keys()], ['republic']);
  for (const damaged of [null, [], { books: 3 }, 'x']) assert.equal(namesIn(damaged).size, 0);
  const book = { id: 'republic', title: 'The Republic', author: 'Plato' } as Book;
  assert.deepEqual(named(book, known), { id: 'republic', title: 'La repubblica: dialogo', author: 'Platone', shortTitle: 'La repubblica', english: { title: 'The Republic', author: 'Plato' } });
  assert.equal(named(book).english, undefined);
});

test('every translated book in the library fits its English ideas', () => {
  for (const which of LANGUAGES.filter((one) => one !== 'en')) {
    let index;
    try {
      index = namesIn(library(`decks/${which}/index.json`));
    } catch {
      continue; // Not begun yet
    }
    for (const id of index.keys()) {
      if (!catalog.books.some((book: Book) => book.id === id)) continue;
      const translation = translationIn(readFileSync(new URL(`../../decks/${which}/${id}.json`, import.meta.url), 'utf8'), which, id);
      assert.ok(translation, `${which}/${id}`);
      const cards = translate(library(`decks/${id}.json`), translation);
      for (const card of cards) {
        assert.equal(card.language, which, card.id);
        // Read aloud, nothing is lost and no piece is too long for a browser's voice
        const lines = partsOf(card).flatMap((part) => part.lines.map((line) => line.text));
        const flat = (text: string) => text.split(/\s+/).filter(Boolean).join(' ');
        assert.ok(flat(lines.join(' ')).includes(flat(card.sourceQuote)) && lines.every((line) => line.length <= 260), card.id);
      }
    }
  }
});

test('the hall is translated by book, by debate and by film', () => {
  const film = { channel: 'TED', why: 'Because.', idea: 1 };
  const debate = { question: 'Why?', room: 'Philosophy', title: 'A', channel: 'B', why: 'Because.', youtube: 'abc-DEF_123', ideas: ['walden-001'] };
  const hall = { talks: talksIn({ talks: { walden: { ...film, title: 'Stillness', ted: 'a' }, iliad: { ...film, title: 'War', ted: 'b' } } }), debates: debatesIn({ debates: { one: debate, two: { ...debate, youtube: 'xyz-DEF_123' } } }) };
  const shown = translateHall(hall, { talks: { walden: { why: 'Perché sì.', ted: '../x' } }, debates: { one: { question: 'Perché?' }, 'xyz-DEF_123': { question: 'Come?', why: '' } } });
  assert.deepEqual([shown.talks.get('walden')!.why, shown.talks.get('walden')!.title, shown.talks.get('walden')!.ted], ['Perché sì.', 'Stillness', 'a']);
  assert.equal(shown.talks.get('iliad')!.why, 'Because.');
  assert.deepEqual(shown.debates.map(({ question, why }) => [question, why]), [['Perché?', 'Because.'], ['Come?', 'Because.']]);
  for (const damaged of [null, [], { talks: 3 }, 'x']) assert.deepEqual(translateHall(hall, damaged), hall);
  assert.doesNotMatch(byline(hall.talks.get('walden') as Talk), /English/);
  assert.match(inLanguage('it', () => byline(hall.talks.get('walden') as Talk)), /in inglese$/);
});

test('a voice is found for each language, and never one that speaks another', () => {
  const voice = (name: string, tag: string, quality = 'Default') => ({ identifier: name, name, language: tag, quality });
  const voices = [voice('Mónica', 'es-ES', 'Enhanced'), voice('Eddy (Italiano)', 'it-IT'), voice('Alice', 'it-IT'), voice('Paulina', 'es-MX'), voice('Sam', 'en-US')];
  assert.equal(bestVoice(voices, 'it')?.name, 'Alice');
  assert.equal(bestVoice(voices, 'es')?.name, 'Paulina');
  assert.equal(bestVoice([...voices, voice('Lupe', 'es_US')], 'es')?.name, 'Lupe');
  assert.equal(bestVoice(voices.slice(0, 1), 'es')?.name, 'Mónica');
  assert.equal(bestVoice(voices, 'ru'), undefined);
  assert.deepEqual([hasVoice(voices, 'it'), hasVoice(voices, 'de')], [true, false]);
});

test('a translated idea is read in its language, and an English quotation in English', () => {
  const { sourceQuote: _, ...own } = words;
  const [whole] = translate([english], file(words));
  const [bare] = translate([english], file(own));
  const book = { author: 'Thoreau', shortTitle: 'Walden' };
  inLanguage('it', () => {
    assert.deepEqual(scriptFor(whole!, book, true), ['Titolo.', 'Thoreau, Walden.', 'Idea.', 'Prova.', 'Dal libro: «Le parole.»', 'Oltre.']);
    assert.deepEqual(scriptFor(bare!, book, true).at(4), 'From the book: “The words.”');
    const at = languagesOf(bare!);
    assert.deepEqual([0, 1, 2, 3, 4, 5].map(at), ['it', 'it', 'it', 'it', 'en', 'it']);
    assert.equal(languagesOf(whole!)(4), 'it');
    assert.equal(languagesOf(english)(2), 'en');
  });
  assert.deepEqual(sentences('È vero. «Perché?» chiese. Il sig. Rossi tacque… Élite! J. S. Mill.'), ['È vero.', '«Perché?» chiese.', 'Il sig. Rossi tacque…', 'Élite!', 'J. S. Mill.']);
  assert.deepEqual(sentences('« Vraiment ? » Il rit. Ёлка упала. Он ушёл.'), ['« Vraiment ? »', 'Il rit.', 'Ёлка упала.', 'Он ушёл.']);
});

test('an AI is asked to answer in the visitor’s language, with the original words beside the translation', () => {
  const [card] = translate([english], file(words));
  const book = { title: 'Walden', author: 'Thoreau' } as Book;
  assert.match(messageFor('Why?', { card: english, book }), /Please answer in plain, modern English, in about 120 words\. Quote only the words above, and say/);
  inLanguage('it', () => {
    for (const plugin of [true, false]) {
      const asked = messageFor(openersFor({ atWindow: true, plugin })[0]!, { card: card!, book, plugin, webUrl: 'https://example.com' });
      for (const part of ['italiano', 'The words.', 'Le parole.', 'non inventare']) assert.ok(asked.includes(part), part);
      assert.doesNotMatch(asked, /\b(the|you|idea’s)\b(?! words)/);
      assert.match(deskMessageFor(deskNewsOpener(plugin), { ideas: [{ card: card!, book }], plugin, news: true }), /italiano/);
    }
  });
  // Before a dictionary is written, the request already names the language
  assert.match(inLanguage('de', () => messageFor('Warum?', { card: english, book })), /German|Deutsch/);
});

test('a contributor’s AI answers in Italian under the English marks, and the card is still read', () => {
  inLanguage('it', () => {
    const asked = classicMessage('Montaigne sull’amicizia', false);
    for (const mark of ['HEADLINE: (', 'WHY IT MATTERS TODAY: (', 'WRONG ANSWER 2: (', 'Philosophy, Strategy', 'italiano']) assert.ok(asked.includes(mark), mark);
    const read = readAnswer('HEADLINE: L’amicizia non ha ragioni\nWHY IT MATTERS TODAY: Prima.\n\nSeconda: ancora.\nROOM: Filosofia');
    assert.deepEqual(read, { headline: 'L’amicizia non ha ragioni', today: 'Prima.\n\nSeconda: ancora.', room: 'Philosophy' });
  });
  const quote = 'Because it was he, because it was I, and for no other reason at all.';
  const [card] = translate([{ ...english, sourceQuote: quote }], file({ ...words, sourceQuote: 'Perché era lui, perché ero io, e per nessun’altra ragione al mondo.' }));
  for (const brought of [quote, card!.sourceQuote]) assert.equal(samePassage(brought, [card!])?.id, 'walden-001');
});

test('words of danger are noticed in every language', () => {
  for (const text of ['A volte voglio morire', 'Ho pensato al suicidio', 'ya no quiero vivir', 'je veux mourir', 'ich will nicht mehr leben', 'я не хочу жить']) assert.ok(mayNeedHelp(text), text);
  for (const text of ['La morte di Socrate', 'El precio de una vida', 'La fin de la guerre', 'Das Leben der Bienen', 'Жизнь и труд']) assert.ok(!mayNeedHelp(text), text);
});
