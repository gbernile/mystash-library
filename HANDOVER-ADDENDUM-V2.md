# Handover Addendum v2: Warm Editorial Sanctuary UX & Progressive Depth ("Go Deeper")

**Date:** December 21, 2026  
**Applies To:** `MYSTASH-MASTER-HANDOVER.md` and `AGENT_NOTES.md` (already loaded in Project Knowledge)  
**Purpose:** Additive specification update—do **not** discard the base rules in `MYSTASH-MASTER-HANDOVER.md`. Everything below **extends** the UX, JSON schema (`schemaVersion: 3`), and Gate 0 alignment check with our finalized design choices.

---

## 1. What Changed in This Addendum
1. **Locked UX Aesthetic ("Warm Editorial Sanctuary"):** Replaces generic dark mode with a cohesive editorial palette, serif/sans typography pairing, "Today's 3-Minute Stash" daily ritual, and sequential **Hands-Free Commute Audio** mode.
2. **Progressive Depth ("Go Deeper" on Both Sides):** Keeps the primary card under 70 words for 60-second scanning, while adding two optional bottom sheets for readers who want depth:
   - **Idea Deep Dive Sheet (`Go Deeper`):** Displays the original public-domain passage (`sourceQuote` + `sourceCitation`), a 150–200 word contextual essay (`deepDive`), and—when BYOK AI is active—an interactive **"Ask AI About This Idea"** prompt.
   - **Live World Echo Deep Dive Sheet (`Explore This Echo`):** Displays the matched live article/video summary, up to **3 related live headlines/videos** matching the card's `keywords`, direct **Watch Video / Read Article** links, and—when BYOK AI is active—a **"Deep AI Breakdown"** comparing modern root causes to the classic author's framework + 2 reflection questions.
3. **Schema Upgrade (`schemaVersion: 3`):** Adds three mandatory fields (`sourceQuote`, `sourceCitation`, `deepDive`) to every card in `assets/starter-deck.json` and `decks/<book-slug>.json`.

---

## 2. Updated Role Additions (`[CLAUDE]` & `[GPT]`)
- **`[CLAUDE]` (Lead Mobile Engineer, UX/UI Architect, Repo Setup Lead & Catalog Owner):**
  - Implements the **Warm Editorial Sanctuary** theme (`#121212` warm charcoal canvas, `#1C1B18` card surface, `#F5F2EB` ivory primary text, `#B8B2A6` warm sand secondary text, `#D4A359` warm amber/gold accents; serif display headlines/quotes + clean sans-serif body).
  - Builds **"Today's 3-Minute Stash"** daily ritual ring, **Hands-Free Commute Audio** (sequential auto-advance `expo-speech` playback with gentle chime transitions), and both progressive **"Go Deeper"** bottom sheets (`Idea Deep Dive` + `Live World Echo Deep Dive`).
  - Sets `schemaVersion: 3` in `catalog.json`.
- **`[GPT]` (Lead Content Editor & Book Deck Generator):**
  - Includes `sourceQuote`, `sourceCitation`, and `deepDive` (150–200 words) on every card in `decks/<book-slug>.json` alongside the existing fields (`id`, `book`, `author`, `category`, `headline`, `insight`, `takeaway`, `keywords`, `bridgePrompt`, `quiz`).

---

## 3. Schema v3 Delta (New Mandatory Fields)
Add these three fields to every card object defined in Section 5 of `MYSTASH-MASTER-HANDOVER.md`:

```json
{
  "sourceQuote": "Exact 2-3 sentence passage from the public-domain translation.",
  "sourceCitation": "Book IV, Section 3 (George Long public-domain translation)",
  "deepDive": "A 150-200 word contextual mini-essay unpacking the historical background, philosophical nuance, and practical counterarguments so curious readers can explore beyond the 60-second card."
}
```

- `sourceQuote`: **2–3 sentences.** Verbatim excerpt from the public-domain text/translation.
- `sourceCitation`: Book/chapter/section reference + translator name if applicable.
- `deepDive`: **150–200 words.** Richer historical and practical breakdown for readers who tap **"Go Deeper"**.

---

## 4. Upgraded 10-Card Starter Deck (`assets/starter-deck.json` — Schema v3)
`[CLAUDE]` uses this upgraded 10-card JSON array as the bundled offline starter deck; `[GPT]` uses these exact IDs/slugs as the baseline when expanding these books.

```json
[
  {
    "id": "meditations-001",
    "book": "Meditations",
    "author": "Marcus Aurelius",
    "category": "Philosophy",
    "headline": "Control Your Mind, Not External Events",
    "insight": "You have absolute power over your own mind, but zero control over outside events. Realizing this gives you immediate strength. Other people's actions, traffic, weather, and past mistakes cannot actually harm your character unless you choose to let your own judgments turn them into suffering.",
    "takeaway": "When something frustrates you today, pause and separate the raw event from the story you are telling yourself about it.",
    "sourceQuote": "You have power over your mind—not outside events. Realize this, and you will find strength. The happiness of your life depends upon the quality of your thoughts.",
    "sourceCitation": "Book IV & Book VII (George Long public-domain translation)",
    "deepDive": "Marcus Aurelius wrote these reminders to himself while commanding Roman legions along the Danube frontier amid plague, political betrayal, and constant war. As emperor, he held more external authority than almost anyone on Earth, yet he repeatedly observed that external outcomes—battles, weather, public opinion, and mortality—still remained beyond his command. Stoicism does not ask you to become passive or indifferent; rather, it redirects all your energy away from emotional resistance toward the only territory you truly govern: your intentions, integrity, and interpretation of events. When you stop demanding that the world obey your script, anxiety drops and clear action becomes possible.",
    "keywords": ["control", "crisis", "anxiety", "market", "uncertainty"],
    "bridgePrompt": "Notice how today's headline tests the timeless boundary between external events we cannot control and how we choose to respond:",
    "quiz": {
      "question": "According to Marcus Aurelius, where does true personal strength come from?",
      "options": [
        "Recognizing you control your mind rather than external events",
        "Predicting and preventing outside problems before they happen",
        "Ignoring all responsibilities and isolating yourself from society"
      ],
      "answerIndex": 0
    }
  },
  {
    "id": "meditations-002",
    "book": "Meditations",
    "author": "Marcus Aurelius",
    "category": "Philosophy",
    "headline": "Expect Difficult People Every Morning",
    "insight": "Start every morning by reminding yourself that you will meet people who are meddling, ungrateful, arrogant, or selfish. They act this way because they do not know better, not to spite you personally. Expecting human flaws in advance removes shock and keeps your patience intact.",
    "takeaway": "Before checking messages each morning, mentally rehearse staying calm when someone behaves unreasonably.",
    "sourceQuote": "Begin the morning by saying to thyself, I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.",
    "sourceCitation": "Book II, Section 1 (George Long translation)",
    "deepDive": "Most daily anger comes not from other people's bad behavior, but from the element of surprise—our unspoken assumption that everyone around us ought to act fairly, rationally, and courteously. Marcus Aurelius treated human selfishness like winter cold or summer heat: a predictable feature of nature rather than a personal insult. By pre-rehearsing friction before leaving his tent each dawn, he robbed difficult courtiers and generals of their power to derail his composure. Notice the second half of his logic too: we share the same human nature, so retaliating with bitterness only injures your own character while failing to educate the other person.",
    "keywords": ["conflict", "anger", "patience", "politics", "dispute"],
    "bridgePrompt": "See how this 2,000-year-old Stoic reminder applies to the human friction behind today's story:",
    "quiz": {
      "question": "Why does Marcus Aurelius recommend expecting difficult people each morning?",
      "options": [
        "So you can avoid speaking to anyone all day",
        "Because anticipating human flaws prevents shock and preserves patience",
        "To prepare clever arguments to win every disagreement"
      ],
      "answerIndex": 1
    }
  },
  {
    "id": "art-of-war-001",
    "book": "The Art of War",
    "author": "Sun Tzu",
    "category": "Strategy",
    "headline": "Win Before the Battle Even Begins",
    "insight": "Supreme excellence is not winning a hundred victories in a hundred battles; it is subduing the enemy without fighting at all. Exhausting your energy in head-on clashes destroys both sides. Smart strategists shape conditions, alliances, and positioning early so conflict becomes unnecessary.",
    "takeaway": "Look for a way to solve your toughest current work bottleneck through better preparation rather than brute-force effort.",
    "sourceQuote": "Hence to fight and conquer in all your battles is not supreme excellence; supreme excellence consists in breaking the enemy's resistance without fighting.",
    "sourceCitation": "Chapter III, Attack by Stratagem (Lionel Giles translation)",
    "deepDive": "Writing during China's turbulent Warring States period, Sun Tzu saw firsthand how prolonged siege warfare bankrupted kingdoms even when they technically won. His core insight flips conventional heroics upside down: if you have to rely on an all-out collision to succeed, your earlier strategy already failed. True mastery happens upstream—through information gathering, diplomatic alignment, supply preparation, and removing an opponent's incentives to fight. In modern business, negotiation, and personal life, the equivalent is designing systems and agreements where mutual benefit or clear positioning makes exhausting tug-of-wars obsolete.",
    "keywords": ["strategy", "negotiation", "alliance", "competition", "diplomacy"],
    "bridgePrompt": "Watch how modern positioning and early preparation play out in this real-world story:",
    "quiz": {
      "question": "What does Sun Tzu define as supreme excellence in strategy?",
      "options": [
        "Winning every head-on battle regardless of casualties",
        "Achieving your objective without needing to fight at all",
        "Attacking immediately before gathering any information"
      ],
      "answerIndex": 1
    }
  },
  {
    "id": "art-of-war-002",
    "book": "The Art of War",
    "author": "Sun Tzu",
    "category": "Strategy",
    "headline": "Appear Weak When You Are Strong",
    "insight": "All warfare and high-stakes competition rely on managing perception. When you are capable, feign inability; when you are active, appear inactive. Making a rival overconfident causes them to drop their guard and reveal their true priorities while you conserve energy.",
    "takeaway": "In negotiations, listen twice as much as you speak instead of revealing all your leverage upfront.",
    "sourceQuote": "All warfare is based on deception. Hence, when able to attack, we must seem unable; when using our forces, we must seem inactive; when we are near, we must make the enemy believe we are far away.",
    "sourceCitation": "Chapter I, Laying Plans (Lionel Giles translation)",
    "deepDive": "Human ego constantly tempts us to broadcast our strengths, plans, and preparations too early so others feel impressed or intimidated. Sun Tzu warns that signaling strength simply teaches your counterpart where to reinforce their defenses. Strategic restraint—keeping your intentions quiet, letting counterparts underestimate your readiness, and observing how they behave when they think they hold the upper hand—creates asymmetric insight. Even outside adversarial settings, resisting the urge to boast about uncompleted projects keeps your focus on execution rather than premature validation.",
    "keywords": ["rival", "secret", "leverage", "surprise", "power"],
    "bridgePrompt": "Notice how perception and strategic restraint shape high-stakes outcomes in today's news:",
    "quiz": {
      "question": "What happens when you appear less capable than you actually are?",
      "options": [
        "Competitors become overconfident and lower their guard",
        "You automatically forfeit your strategic position",
        "Your own team loses all discipline"
      ],
      "answerIndex": 0
    }
  },
  {
    "id": "enchiridion-001",
    "book": "The Enchiridion",
    "author": "Epictetus",
    "category": "Philosophy",
    "headline": "Events Never Upset You, Opinions Do",
    "insight": "People are not disturbed by things themselves, but by the judgments they attach to those things. Death, rejection, or financial loss only feel unbearable because we label them as catastrophes. The moment you drop the dramatic label, the emotional panic loses its fuel.",
    "takeaway": "Catch yourself using words like 'ruined' or 'disaster' today and replace them with neutral, factual descriptions.",
    "sourceQuote": "Men are disturbed not by things, but by the views which they take of things. Thus death is nothing terrible, else it would have appeared so to Socrates. But the terror consists in our notion of death, that it is terrible.",
    "sourceCitation": "Enchiridion, Section 5 (Elizabeth Carter translation)",
    "deepDive": "Born into slavery in Phrygia and physically disabled for life, Epictetus tested his philosophy under brutal conditions before teaching in Rome and Greece. His central breakthrough—later adapted directly into modern Cognitive Behavioral Therapy (CBT)—is that an invisible cognitive step sits between every external event and our emotional reaction. Two people can experience the exact same market drop, job rejection, or public criticism; one spirals into despair while the other treats it as useful data. The event is identical, proving the suffering lives inside the interpretation rather than the occurrence.",
    "keywords": ["panic", "fear", "crash", "loss", "emotion"],
    "bridgePrompt": "Observe how public reaction and dramatic framing amplify the real-world event in this story:",
    "quiz": {
      "question": "What actually causes emotional disturbance according to Epictetus?",
      "options": [
        "The physical event itself",
        "Bad luck caused by external forces",
        "Our own judgments and labels attached to events"
      ],
      "answerIndex": 2
    }
  },
  {
    "id": "enchiridion-002",
    "book": "The Enchiridion",
    "author": "Epictetus",
    "category": "Psychology",
    "headline": "Don't Demand Reality Fit Your Wishes",
    "insight": "Do not demand that events happen as you wish, but wish that they happen as they actually do happen, and your life will flow smoothly. Fighting reality after it has already occurred wastes energy on wishing the past were different instead of adapting to what is in front of you.",
    "takeaway": "When a plan falls apart today, immediately ask 'What is my best next move now?' instead of complaining.",
    "sourceQuote": "Seek not that the things which happen should happen as you wish; but wish the things which happen to be as they are, and you will have a tranquil flow of life.",
    "sourceCitation": "Enchiridion, Section 8 (Elizabeth Carter translation)",
    "deepDive": "We rarely get stressed by facts alone; we get stressed by the gap between what happened and what we insisted *should* have happened. Epictetus points out that wishing a canceled flight, an economic downturn, or a sudden illness had not occurred is like arguing with gravity—it changes nothing while draining the mental clarity needed to navigate what comes next. Accepting reality immediately does not mean liking it or giving up on improvement; it simply means starting your problem-solving from the real board in front of you rather than an imaginary one.",
    "keywords": ["change", "adapt", "disruption", "shift", "recovery"],
    "bridgePrompt": "See how adapting to sudden disruption instead of resisting it plays out in today's headline:",
    "quiz": {
      "question": "How does Epictetus suggest we relate to unexpected events?",
      "options": [
        "Accept reality as it unfolds and adapt to it",
        "Refuse to compromise until the world matches your plan",
        "Avoid making any plans or goals altogether"
      ],
      "answerIndex": 0
    }
  },
  {
    "id": "self-reliance-001",
    "book": "Self-Reliance",
    "author": "Ralph Waldo Emerson",
    "category": "Psychology",
    "headline": "Envy Is Ignorance and Imitation Is Suicide",
    "insight": "Every person eventually reaches a point in their education where they realize that envy is ignorance and imitation is suicide. Copying someone else's path means abandoning the unique strengths only you possess. No kernel of nourishing corn can come to you except through your own effort.",
    "takeaway": "Stop copying a peer's routine this week and double down on one skill that feels natural to you.",
    "sourceQuote": "There is a time in every man's education when he arrives at the conviction that envy is ignorance; that imitation is suicide; that he must take himself for better, for worse, as his portion.",
    "sourceCitation": "Self-Reliance, Essays: First Series (1841)",
    "deepDive": "Writing in 1841 as American thinkers sought an independent cultural voice beyond European tradition, Emerson issued a timeless warning against herd conformity. When you envy someone else's career or copy their exact playbook, you are comparing your unedited behind-the-scenes reality to their highlight reel—and guaranteeing yourself second-place status at being them. Because your temperament, curiosity, and life experience cannot be duplicated, your highest leverage comes from trusting your own intuition and cultivating the specific craft only you can execute authentically.",
    "keywords": ["innovation", "original", "creator", "startup", "identity"],
    "bridgePrompt": "Look at how original thinking vs. copying the crowd shows up in this modern story:",
    "quiz": {
      "question": "What does Emerson warn happens when you imitate others?",
      "options": [
        "You accelerate your personal mastery",
        "You abandon your own unique potential and strengths",
        "You automatically earn society's lasting respect"
      ],
      "answerIndex": 1
    }
  },
  {
    "id": "self-reliance-002",
    "book": "Self-Reliance",
    "author": "Ralph Waldo Emerson",
    "category": "Philosophy",
    "headline": "Foolish Consistency Is a Small Mind's Hobgoblin",
    "insight": "A foolish consistency is the hobgoblin of little minds, adored by small-minded politicians and philosophers. Never trap yourself into defending an outdated opinion just because you said it yesterday. Speak what you think truthfully today, even if it contradicts everything you believed last year.",
    "takeaway": "Admit openly when new evidence changes your mind about an old belief.",
    "sourceQuote": "A foolish consistency is the hobgoblin of little minds, adored by little statesmen and philosophers and divines. With consistency a great soul has simply nothing to do.",
    "sourceCitation": "Self-Reliance, Essays: First Series (1841)",
    "deepDive": "Notice Emerson's careful qualifier: he attacks *foolish* consistency—the ego-driven habit of clinging to yesterday's statement just to appear infallible to onlookers. In fast-changing fields like science, investing, leadership, and personal growth, refusing to update your view when new facts arrive is not integrity; it is intellectual cowardice. Genuine character stays consistent in honesty and curiosity, which inevitably produces evolving conclusions as you learn more about the world.",
    "keywords": ["policy", "debate", "evidence", "science", "decision"],
    "bridgePrompt": "Notice how updating outdated assumptions in light of new evidence shapes today's world:",
    "quiz": {
      "question": "Why does Emerson criticize 'foolish consistency'?",
      "options": [
        "Because changing your mind based on new truth is a sign of growth",
        "Because reliable habits are useless in daily life",
        "Because you should never keep promises to friends"
      ],
      "answerIndex": 0
    }
  },
  {
    "id": "walden-001",
    "book": "Walden",
    "author": "Henry David Thoreau",
    "category": "Philosophy",
    "headline": "The Price of Anything Is Your Life",
    "insight": "The true cost of anything is the amount of life you are required to exchange for it, immediately or in the long run. Before buying a luxury item or chasing a status symbol, calculate how many hours of your finite freedom you had to trade to earn that money.",
    "takeaway": "Before making your next non-essential purchase, divide its price by your hourly wage to see its true cost in hours.",
    "sourceQuote": "The cost of a thing is the amount of what I will call life which is required to be exchanged for it, immediately or in the long run.",
    "sourceCitation": "Walden, Chapter 1: Economy (1854)",
    "deepDive": "In 1845, Henry David Thoreau built a small cabin near Walden Pond in Massachusetts to test how little material consumption a person actually needs to live richly. Watching neighbors work exhausting, joyless jobs just to pay off larger houses and finer clothes, Thoreau reframed personal finance around life-energy rather than dollars. Every upgrade carries hidden maintenance costs in stress, upkeep, and locked-in obligation. When you price purchases in hours of irreplaceable freedom instead of currency, lifestyle inflation loses its spell.",
    "keywords": ["economy", "spending", "consumer", "wealth", "work"],
    "bridgePrompt": "Reflect on what modern money, work, and consumer habits truly cost in human time through this story:",
    "quiz": {
      "question": "How does Thoreau measure the real cost of any purchase?",
      "options": [
        "By comparing prices across multiple merchants",
        "By the amount of your life and time exchanged for it",
        "By how much resale value the item holds"
      ],
      "answerIndex": 1
    }
  },
  {
    "id": "shortness-of-life-001",
    "book": "On the Shortness of Life",
    "author": "Seneca",
    "category": "Philosophy",
    "headline": "Guard Your Time More Fiercely Than Money",
    "insight": "People are tight-fisted with their money and property, yet they casually hand over their time—the one resource where greed is actually a virtue. Anyone can demand an hour of your attention and you give it away without thinking, even though lost time can never be earned back.",
    "takeaway": "Decline one low-value meeting or obligation this week to protect an uninterrupted hour for yourself.",
    "sourceQuote": "People are frugal in guarding their personal property; but as soon as it comes to squandering time they are most wasteful of the one thing in which it is right to be stingy.",
    "sourceCitation": "On the Shortness of Life (De Brevitate Vitae), Section 3",
    "deepDive": "Written around 49 AD by the Roman statesman and philosopher Seneca, this essay argues that life is plenty long if invested deliberately, yet feels tragically brief because we let distractions, social obligations, and endless busyness nibble it away. Seneca observed that if someone tried to take a slice of your land or bank balance, you would fight fiercely—yet we allow strangers, trivial arguments, and idle entertainment to confiscate hours of our finite lifespan without protest. Treating your calendar with the same protective scrutiny as your bank account transforms how you live.",
    "keywords": ["attention", "screen", "burnout", "productivity", "time"],
    "bridgePrompt": "See how the modern battle for human attention mirrors Seneca's warning in today's story:",
    "quiz": {
      "question": "What paradox does Seneca point out about how people treat time?",
      "options": [
        "People hoard money carefully while giving away irreplaceable time freely",
        "People value free time far more than financial wealth",
        "Time is unlimited so generosity with it costs nothing"
      ],
      "answerIndex": 0
    }
  }
]
```

---

## 5. Updated Gate 0 Kickoff Prompts (Use These Since Base Files Are Already Loaded)
- **Send to Claude Max (`Opus 4.6` — attach `HANDOVER-ADDENDUM-V2.md`):**  
  *"Read `HANDOVER-ADDENDUM-V2.md` alongside the `MYSTASH-MASTER-HANDOVER.md` and `AGENT_NOTES.md` already in this Project. Before writing any code, creating `gbernile/mystash-library`, creating `catalog.json`, or giving me any commands, explain back to me your complete understanding of the overall MyStash project—including the Warm Editorial Sanctuary UX, Today's 3-Minute Stash, Hands-Free Commute Audio, progressive 'Go Deeper' sheets on both the classic idea and the Live World Echo, the on-device RSS matcher + beginner-friendly BYOK AI mode with Google AI Studio free-tier onboarding, your specific role, and how you will coordinate with ChatGPT Pro through `gbernile/mystash-library`. Wait for my go-ahead before doing anything."*
- **Send to ChatGPT Pro (`GPT-5.2 Thinking` — attach `HANDOVER-ADDENDUM-V2.md`):**  
  *"Read `HANDOVER-ADDENDUM-V2.md` alongside the `MYSTASH-MASTER-HANDOVER.md` and `AGENT_NOTES.md` already in this Project. Before generating any JSON decks or files, explain back to me your complete understanding of the overall MyStash project, the updated Schema v3 fields (`sourceQuote`, `sourceCitation`, `deepDive`, `keywords`, `bridgePrompt`), your specific role creating book decks in `/decks/` and logging updates in `AGENT_NOTES.md` with `https://raw.githubusercontent.com/gbernile/mystash-library/main/decks/<book-slug>.json` so Claude can update `catalog.json`, and how you will coordinate with Claude Max. Wait for my go-ahead before doing anything."*
