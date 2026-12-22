import type { Story, StorySource } from './types';

/**
 * Invented stories in the style of real feeds. Browsers block news feeds from other sites,
 * so the web version uses these to show how the window works.
 */
const samples: [title: string, summary: string][] = [
  ['A four-day week trial reports its first results', 'Companies say productivity held steady while workers gained time for rest, family and hobbies. Managers changed routines and cut meetings.'],
  ['A town switches off its streetlights and looks up', 'Residents gathered for a night of astronomy and stargazing. Volunteers lent telescopes, and children wrote down their first observations of the sky.'],
  ['More people are choosing to repair what they own', 'Repair cafés are growing as households rethink consumption, spending and waste. Craftsmanship and practical skills are back in demand.'],
  ['A baker closes her busiest shop to make one good loaf', 'She says independence and quality mattered more than growth. Her craftsmanship has won a loyal community.'],
  ['Two rivals settle before the trial begins', 'After months of negotiation, both sides chose compromise over competition. Lawyers credit patience and careful preparation.'],
  ['One missing part stops a whole factory', 'The delay shows how specialization and trade tie supply chains together. Production restarts next week.'],
  ['Neighbours build a playground in a weekend', 'Cooperation among volunteers turned an empty lot into a shared space. The community supplied labour, materials and planning.'],
  ['Researchers publish the results that didn’t work', 'A new journal shares failed experiments so others can learn. Editors say evidence, humility and correction are the heart of science.'],
  ['A toy nobody wanted in spring sells out by winter', 'Economists see crowds, imitation and speculation at work as prices climb on resale markets.'],
  ['A school replaces lectures with questions', 'Teachers say curiosity and dialogue improve learning. Students lead the inquiry and give each other feedback.'],
  ['A city lets residents vote on part of its budget', 'Participation doubled this year. Officials say public deliberation has improved trust and accountability.'],
  ['The library that lends out people instead of books', 'Visitors borrow a stranger for a conversation. Organisers say listening builds empathy, understanding and friendship.'],
  ['A mapmaker redraws the coast after forty years', 'New measurement methods show how slowly erosion has reshaped the shore. Geology students joined the survey for the observation work.'],
  ['Chess clubs fill up again', 'Players talk about concentration, strategy and planning. Teachers praise the patience it asks for.'],
  ['An orchestra plays without a conductor', 'Musicians rely on coordination, listening and trust. Rehearsals take longer, but the teamwork shows in performance.'],
  ['A museum returns to pen and paper labels', 'Curators found that plain language and clarity helped visitors with attention and memory more than screens did.'],
  ['Small lenders grow by knowing their customers', 'Banking on reputation and relationships, they keep credit simple. Analysts point to trust and careful judgment.'],
  ['A village keeps its bakery open by sharing the shifts', 'Reciprocity and generosity keep the ovens warm. Members agree on obligations in a monthly meeting.'],
  ['Teenagers teach their grandparents to spot false photos', 'Lessons cover evidence, sources, verification and doubt. Both generations report better communication.'],
  ['A glacier diary passes from mother to daughter', 'Two generations of observation, records and measurement tell a story about climate and patience.'],
  ['The slow return of the handwritten letter', 'Writers describe reflection, attention and gratitude. Post offices report new interest in correspondence and writing.'],
  ['Gardeners swap seeds and stories', 'The exchange protects biodiversity and local knowledge. Newcomers get advice on soil, plants and seasons.'],
  ['A shipyard trains its first apprentices in a decade', 'Training pairs experience with fresh skills. Older workers call mentoring a duty and a pleasure.'],
  ['Why a small team turned down a big offer', 'The founders put purpose and autonomy before wealth. They set clear priorities and kept control of the design.'],
  ['Birdsong recordings help a forest’s caretakers', 'Ecology students use classification and long observation to track species. The data improve conservation decisions.'],
  ['A new bridge opens after a decade of patience', 'Engineers credit planning, testing and revision. Infrastructure officials praise coordination between towns.'],
];

export const sampleStories: StorySource = {
  load: async () =>
    samples.map(([title, summary], i) => ({ id: `sample-${i + 1}`, title, summary, source: 'Sample story', sample: true })),
};
