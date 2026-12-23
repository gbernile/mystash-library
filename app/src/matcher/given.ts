import { t } from '../i18n/index.ts';

/** What a visitor put in the box: their own words, a link to an article, or a link to something to watch or hear. */
export type Given = { kind: 'nothing' } | { kind: 'text'; text: string } | { kind: 'article' | 'recording'; url: string };

const RECORDINGS = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|spotify\.com|podcasts\.apple\.com|soundcloud\.com|tiktok\.com|twitch\.tv|dailymotion\.com|ted\.com)$/;

export function given(box: string): Given {
  const text = box.trim();
  if (!text) return { kind: 'nothing' };
  const link = /^(?:https?:\/\/|www\.)\S+$/i.test(text) && (/^http/i.test(text) ? text : `https://${text}`);
  if (link) {
    try {
      return { kind: RECORDINGS.test(new URL(link).hostname) || /\.(mp[34]|m4a|mov|wav|webm|ogg)$/i.test(new URL(link).pathname) ? 'recording' : 'article', url: link };
    } catch {
      // Not a link after all
    }
  }
  // Any length and any subject: what a visitor matches is private, and never filtered
  return { kind: 'text', text };
}

/** Measured on fourteen texts (match/README.md): about seven in ten ideas from CLOSE up are worth showing, and one in three between the two. */
export const CLOSE = 0.42;
export const FAR = 0.36;

/** Words that may mean somebody is in danger. The museum isn't the help they need, and says where to find it. */
const DANGER = [
  /\b(kill(ing)? myself|end(ing)? my (own )?life|suicid\w*|want(ed)? to die|better off dead|(hurt|harm|cut)(ing)? myself|don[’']?t want to (live|be alive))\b/i,
  // Italian, Spanish, French, German, Russian. \b knows only plain Latin letters, so these do without it where a word may end in another
  /\b(suicid|uccidermi|ammazzarmi|mi (uccido|ammazzo)|togliermi la vita|farla finita|voglio morire|vorrei (morire|essere mort)|non voglio più vivere|farmi del male|tagliarmi le vene)/i,
  /\b(suicid|matarme|me (mato|quiero matar)|quitarme la vida|acabar con mi vida|(quiero|quisiera) (morir|estar muert)|no quiero (vivir|seguir viviendo)|hacerme daño|cortarme las venas)/i,
  /(suicid|me tuer|me suicider|mettre fin à mes jours|en finir avec la vie|(veux|voudrais) mourir|(veux|voudrais) plus vivre|me faire du mal|me faire mal|m[’']ouvrir les veines)/i,
  /(selbstmord|suizid|mich umbringen|bringe mich um|mir das leben nehmen|(will|möchte) (sterben|tot sein)|will nicht mehr leben|mir (selbst )?(weh ?tun|etwas antun)|mich (selbst )?(verletzen|ritzen))/i,
  /(самоуби|суицид|покончить с собой|убить себя|убью себя|хочу умереть|не хочу (больше )?жить|навредить себе|порезать себя|режу себя|свести счеты с жизнью|свести счёты с жизнью)/i,
];
export const mayNeedHelp = (text: string) => DANGER.some((words) => words.test(text));

/** For a video or a recording: the visitor's own AI listens, and looks for ideas through the museum plugin. */
export function recordingMessage(url: string | undefined, plugin: boolean, webUrl?: string): string {
  const what = url ? `${t('Watch, listen to or read the transcript of this:')} ${url}` : t('Watch, listen to or read the transcript of the recording or video I’m attaching');
  return plugin
    ? [
        what,
        t('Pick out its three to five main points. For each, search the Museum of Human Ideas, which I’ve added to you as a plugin or connector, and choose the idea that fits best. Open it before you choose. Give me the idea, its book and its museum link, and one line on how it fits. Leave out weak matches.'),
        t('If you can’t open the recording or reach the museum, tell me, and don’t guess.'),
      ].join('\n\n')
    : [
        what,
        // English in every language: the museum's own reader (match/) understands nothing else yet
        t('Write out its main points in plain English, in 150 to 300 words, one short paragraph for each point. Use its own ideas and examples. I’ll paste your text into the Museum of Human Ideas{address}, which finds classic ideas that match it.', {
          address: webUrl ? ` (${webUrl})` : '',
        }),
        t('If you can’t open the recording, tell me, and don’t guess what it says.'),
      ].join('\n\n');
}
