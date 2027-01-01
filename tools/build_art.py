#!/usr/bin/env python3
"""Builds art/<book-id>.jpg, art/<book-id>-s.jpg and art/art.json.

One public-domain work from The Met's Open Access collection per book.
Usage: python3 tools/build_art.py [book-id ...]   (needs Pillow; downloads originals to ~/.cache/met)

Each row: book id -> Met object ID, crop (left, top, right, bottom as fractions),
centre of interest inside the crop (x, y), title, artist, date.
"""
import json, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parent.parent
CACHE = Path.home() / '.cache' / 'met'
F = (.02, .02, .98, .98)
# The card shows the work in a box about this wide for its height
HERO = .83

# Chosen with G's approved walk-through. `focus` here is already a CSS-style position.
APPROVED = {
    'meditations': (438417, F, (14, 50), 'Two Men Contemplating the Moon', 'Caspar David Friedrich', 'about 1825–30'),
    'enchiridion': (436105, (0.01, 0.02, 0.99, 0.98), (56, 50), 'The Death of Socrates', 'Jacques Louis David', '1787'),
    'walden': (11311, (0.02, 0.03, 0.98, 0.97), (30, 50), 'Lake George', 'John Frederick Kensett', '1869'),
    'shortness-of-life': (436839, (0.02, 0.015, 0.98, 0.985), (70, 22), 'The Penitent Magdalen', 'Georges de La Tour', 'about 1640'),
    'tao-te-ching': (40086, (0.185, 0.12, 0.885, 0.88), (40, 50), 'Scholar Viewing a Waterfall', 'Ma Yuan', 'early 1200s'),
    'analects': (39667, (0.085, 0.04, 0.91, 0.97), (50, 85), 'The Scholar Fu Sheng Transmitting the Book of Documents', 'Du Jin', '15th to 16th century'),
    'art-of-war': (45182, (0.03, 0.07, 0.97, 0.93), (50, 50), 'The Battle of Yashima', 'Tosa School', '17th century'),
    'the-prince': (435802, F, (50, 10), 'Portrait of a Young Man', 'Bronzino', '1530s'),
    'the-new-state': (11140, F, (48, 50), 'Snap the Whip', 'Winslow Homer', '1872'),
    'discourses-on-livy': (437244, (0.01, 0.015, 0.99, 0.985), (42, 50), 'Ancient Rome', 'Giovanni Paolo Panini', '1757'),
    'federalist-papers': (11417, F, (48, 50), 'Washington Crossing the Delaware', 'Emanuel Leutze', '1851'),
    'democracy-in-america': (10159, F, (62, 50), 'Fur Traders Descending the Missouri', 'George Caleb Bingham', '1845'),
    'newer-ideals-of-peace': (11145, F, (53, 50), 'The Veteran in a New Field', 'Winslow Homer', '1865'),
    'self-reliance': (10497, F, (12, 50), 'The Oxbow', 'Thomas Cole', '1836'),
    'how-to-live-24-hours': (437881, F, (40, 30), 'Young Woman with a Water Pitcher', 'Johannes Vermeer', 'about 1662'),
    'autobiography-benjamin-franklin': (436236, (0.285, 0.245, 0.715, 0.7), (50, 30), 'Benjamin Franklin', 'Joseph Siffred Duplessis', '1778'),
    'talks-to-teachers': (435888, F, (62, 40), 'Soap Bubbles', 'Jean Siméon Chardin', 'about 1733–34'),
    'wealth-of-nations': (459052, F, (50, 40), 'A Goldsmith in his Shop', 'Petrus Christus', '1449'),
    'capital-volume-1': (436095, F, (35, 50), 'The Third-Class Carriage', 'Honoré Daumier', 'about 1862–64'),
    'extraordinary-popular-delusions': (436838, F, (42, 50), 'The Fortune-Teller', 'Georges de La Tour', 'probably 1630s'),
    'aesops-fables': (438822, F, (48, 60), 'The Repast of the Lion', 'Henri Rousseau', 'about 1907'),
    'essays-bacon': (435904, F, (60, 50), 'Still Life with a Skull and a Writing Quill', 'Pieter Claesz', '1628'),
    'south': (10207, F, (50, 50), 'An Arctic Summer: Boring Through the Pack in Melville Bay', 'William Bradford', '1871'),
    'history-peloponnesian-war': (10482, F, (50, 50), 'The Parthenon', 'Frederic Edwin Church', '1871'),
    'origin-of-species': (11052, (0.03, 0.02, 0.97, 0.98), (50, 50), 'Hummingbird and Passionflowers', 'Martin Johnson Heade', 'about 1875–85'),
    'mutual-aid': (435809, F, (78, 60), 'The Harvesters', 'Pieter Bruegel the Elder', '1565'),
    'chemical-history-candle': (436209, (0.05, 0.2, 0.95, 0.98), (45, 40), 'An Evening School', 'Gerrit Dou', 'about 1655–57'),
}

# Provisional pairings by Claude, 2026-12-22, waiting for G's review.
PROVISIONAL = {
    'confessions-augustine': (471903, F, (.5, .5), 'Scenes from the Life of Saint Augustine of Hippo', 'Master of Saint Augustine', 'about 1490'),
    'age-of-reason': (437326, (.04, .07, .945, .93), (.8, .5), 'Blind Orion Searching for the Rising Sun', 'Nicolas Poussin', '1658'),
    'on-liberty': (436947, F, (.5, .4), 'Boating', 'Édouard Manet', '1874'),
    'nicomachean-ethics': (437394, F, (.5, .4), 'Aristotle with a Bust of Homer', 'Rembrandt', '1653'),
    'discourse-on-method': (437530, F, (.5, .3), 'Portrait of a Man, Possibly an Architect or Geographer', 'Peter Paul Rubens', '1597'),
    'friendship-and-old-age': (10813, F, (.5, .5), 'The Chess Players', 'Thomas Eakins', '1876'),
    'enquiry-human-understanding': (435868, F, (.5, .5), 'The Card Players', 'Paul Cézanne', '1890–92'),
    'confessions-al-ghazzali': (436482, F, (.6, .75), 'Prayer in the Mosque', 'Jean-Léon Gérôme', 'by 1874'),
    'guide-for-the-perplexed': (436418, F, (.7, .5), 'Jerusalem from the Mount of Olives', 'Charles-Théodore Frère', 'by 1880'),
    'consolation-of-philosophy': (436485, F, (.5, .5), 'Vanitas Still Life', 'Jacques de Gheyn II', '1603'),
    'the-republic': (437470, F, (.5, .6), 'The Mouth of a Cave', 'Hubert Robert', '1784'),
    'vindication-rights-of-woman': (437903, F, (.5, .4), 'Marie Joséphine Charlotte du Val d’Ognes', 'Marie Denise Villers', '1801'),
    'the-kural': (37864, (.13, .16, .87, .83), (.7, .5), 'Page from an Indian manuscript', 'Unidentified artist', '1680–90'),
    'dhammapada': (42163, (0, 0, 1, .95), (.5, .4), 'Buddha, probably Amitabha', 'Unidentified artist', 'early 600s'),
    'utilitarianism': (437658, F, (.4, .5), 'Study for “A Sunday on La Grande Jatte”', 'Georges Seurat', '1884'),
    'epicurus': (436965, F, (.55, .5), 'The Monet Family in Their Garden at Argenteuil', 'Édouard Manet', '1874'),
    'bhagavad-gita': (37846, (.06, .08, .94, .92), (.65, .6), 'Page from an Indian manuscript', 'Sa Nana', 'about 1520–30'),
    'apology': (436260, F, (.5, .35), 'Study Head of an Old Man with a White Beard', 'Anthony van Dyck', 'about 1617–20'),
    'zhuangzi': (40393, (.28, .12, .97, .9), (.32, .5), 'The Pleasures of Fishes', 'Zhou Dongqing', '1291'),
    'the-kybalion': (437153, F, (.5, .3), 'Oedipus and the Sphinx', 'Gustave Moreau', '1864'),
    'communist-manifesto': (438820, F, (.42, .5), 'Young Ladies of the Village', 'Gustave Courbet', '1851–52'),
    'man-versus-the-state': (11132, (.045, .07, .955, .94), (.36, .5), 'The Pioneer', 'Winslow Homer', '1900'),
    'on-war': (437052, F, (.6, .5), '1807, Friedland', 'Ernest Meissonier', 'about 1861–75'),
    'humbugs-of-the-world': (437654, F, (.55, .5), 'Circus Sideshow', 'Georges Seurat', '1887–88'),
    'cyropaedia': (452111, (.1, .07, .8, .82), (.5, .5), 'The Feast of Sada, from the Shahnama of Shah Tahmasp', 'Sultan Muhammad', 'about 1525'),
    'politics': (437468, F, (.45, .5), 'The Portico of a Country Mansion', 'Hubert Robert', '1773'),
    'reflections-revolution-france': (438099, F, (.5, .5), 'The Public Viewing David’s “Coronation” at the Louvre', 'Louis Léopold Boilly', '1810'),
    'leviathan': (437854, F, (.36, .5), 'Whalers', 'Joseph Mallord William Turner', 'about 1845'),
    'two-treatises-government': (437549, F, (.5, .5), 'Wheat Fields', 'Jacob van Ruisdael', 'about 1670'),
    'english-constitution': (435922, F, (.55, .5), 'Salisbury Cathedral from the Bishop’s Grounds', 'John Constable', 'about 1825'),
    'as-a-man-thinketh': (437378, F, (.5, .35), 'Bouquet in a Chinese Vase', 'Odilon Redon', 'about 1912–14'),
    'self-help': (10819, F, (.52, .5), 'The Champion Single Sculls (Max Schmitt in a Single Scull)', 'Thomas Eakins', '1871'),
    'mind-in-the-making': (10827, F, (.5, .15), 'The Thinker: Portrait of Louis N. Kenton', 'Thomas Eakins', '1900'),
    'psychology-briefer-course': (436009, F, (.5, .5), 'A Brook in a Clearing', 'Gustave Courbet', 'probably 1862'),
    'varieties-religious-experience': (435621, F, (.62, .4), 'Joan of Arc', 'Jules Bastien-Lepage', '1879'),
    'some-thoughts-concerning-education': (436545, F, (.5, .4), 'Manuel Osorio Manrique de Zuñiga', 'Francisco de Goya', '1787–88'),
    'illusions': (10993, F, (.5, .4), 'The Artist’s Letter Rack', 'William Michael Harnett', '1879'),
    'dream-psychology': (435683, F, (.5, .5), 'Island of the Dead', 'Arnold Böcklin', '1880'),
    'economic-sophisms': (437310, F, (.5, .5), 'The Boulevard Montmartre on a Winter Morning', 'Camille Pissarro', '1897'),
    'what-is-property': (437097, F, (.5, .5), 'Haystacks: Autumn', 'Jean-François Millet', 'about 1874'),
    'art-of-money-getting': (436722, F, (.5, .35), 'Man Weighing Gold', 'Adriaen Isenbrant', 'about 1515–20'),
    'theory-leisure-class': (438887, F, (.4, .5), 'In Full Sunlight', 'James Tissot', 'about 1881'),
    'theory-moral-sentiments': (436579, F, (.5, .5), 'Broken Eggs', 'Jean-Baptiste Greuze', '1756'),
    'unto-this-last': (437853, F, (.55, .5), 'Venice, from the Porch of Madonna della Salute', 'Joseph Mallord William Turner', 'about 1835'),
    'lombard-street': (10994, F, (.45, .5), 'The Banker’s Table', 'William Michael Harnett', '1877'),
    'principles-scientific-management': (436118, F, (.3, .5), 'The Forge', 'Léonard Defrance', '1700s'),
    'condition-working-class': (436091, F, (.5, .4), 'The Laundress', 'Honoré Daumier', '1860s'),
    'progress-and-poverty': (10154, F, (.6, .5), 'The Rocky Mountains, Lander’s Peak', 'Albert Bierstadt', '1863'),
    'principles-political-economy-taxation': (11395, F, (.6, .5), 'The Golden State Entering New York Harbor', 'Fitz Henry Lane', '1854'),
    'principle-of-population': (679844, (.02, .02, .97, .95), (.35, .5), 'Fish Market', 'Joachim Beuckelaer', '1568'),
    'political-economy-mill': (11259, F, (.55, .5), 'Corn Husking at Nantucket', 'Eastman Johnson', 'about 1875'),
    'the-prophet': (435907, F, (.5, .5), 'Sunrise', 'Claude Lorrain', 'possibly 1646–47'),
    'flatland': (13889, (.03, .03, .97, .97), (.5, .5), 'Star of Bethlehem Quilt', 'Unidentified maker', 'about 1845'),
    'a-christmas-carol': (11258, F, (.5, .7), 'Christmas-Time, The Blodgett Family', 'Eastman Johnson', '1864'),
    'book-of-tea': (39664, (.02, .04, .98, .96), (.5, .5), 'Irises at Yatsuhashi (Eight Bridges)', 'Ogata Kōrin', 'after 1709'),
    'devils-dictionary': (436622, F, (.5, .3), 'Merrymakers at Shrovetide', 'Frans Hals', 'about 1616–17'),
    'essays-montaigne': (437158, F, (.45, .3), 'Portrait of a Man', 'Moretto da Brescia', 'about 1520–25'),
    'a-confession': (436533, F, (.5, .5), 'Shoes', 'Vincent van Gogh', '1888'),
    'happy-prince': (54613, F, (.5, .5), 'Swallows by a Waterfall', 'Kawanabe Kyōsai', 'about 1887'),
    'importance-of-being-earnest': (438098, F, (.45, .3), 'Tea', 'James Tissot', '1872'),
    'short-fiction-o-henry': (10471, F, (.5, .5), 'Alice Gerson in Prospect Park', 'William Merritt Chase', '1886'),
    'the-odyssey': (435908, F, (.55, .5), 'The Trojan Women Setting Fire to Their Fleet', 'Claude Lorrain', 'about 1643'),
    'poetics': (437926, F, (.5, .5), 'Mezzetin', 'Antoine Watteau', 'about 1718–20'),
    'narrative-frederick-douglass': (282066, (.235, .2, .775, .755), (.5, .4), 'Frederick Douglass', 'Unidentified photographer', 'about 1855'),
    'plutarch-lives': (437788, (.02, .17, .98, .97), (.5, .4), 'The Triumph of Marius', 'Giovanni Battista Tiepolo', '1729'),
    'up-from-slavery': (11116, F, (.5, .5), 'Dressing for the Carnival', 'Winslow Homer', '1877'),
    'personal-memoirs-grant': (11133, F, (.75, .5), 'Prisoners from the Front', 'Winslow Homer', '1866'),
    'histories-herodotus': (10480, F, (.3, .5), 'The Aegean Sea', 'Frederic Edwin Church', 'about 1877'),
    'lives-of-the-caesars': (248851, (.05, .08, .95, .9), (.5, .35), 'Portrait bust of the emperor Gaius, known as Caligula', 'Roman sculptor', '37–41 CE'),
    'wonderful-adventures-mary-seacole': (11131, F, (.6, .4), 'Palm Tree, Nassau', 'Winslow Homer', '1898'),
    'interesting-narrative-equiano': (11122, F, (.5, .5), 'The Gulf Stream', 'Winslow Homer', '1899'),
    'twenty-years-hull-house': (436526, F, (.68, .5), 'First Steps, after Millet', 'Vincent van Gogh', '1890'),
    'my-life-china-america': (14265, F, (.5, .5), 'Canton Waterfront (The Hongs at Canton)', 'Unidentified artist', '1847–56'),
    'narrative-nancy-prince': (11396, F, (.4, .5), 'Stage Fort across Gloucester Harbor', 'Fitz Henry Lane', '1862'),
    'voyage-of-beagle': (10481, F, (.72, .5), 'Heart of the Andes', 'Frederic Edwin Church', '1859'),
    'science-and-hypothesis': (10062, F, (.5, .7), 'In the Laboratory', 'Henry Alexander', 'about 1885–87'),
    'fairy-land-of-science': (48982, (.03, .06, .97, .94), (.4, .5), 'Morning Glories', 'Suzuki Kiitsu', 'early 1800s'),
    'space-time-gravitation': (266895, F, (.5, .5), 'The Lyra Nebula', 'Paul and Prosper Henry', 'about 1885'),
    'six-lectures-light': (10946, F, (.5, .5), 'A Gorge in the Mountains (Kauterskill Clove)', 'Sanford Robinson Gifford', '1862'),
    'expression-of-emotions': (236688, F, (.5, .4), 'A Hypocrite and a Slanderer', 'Franz Xaver Messerschmidt', 'about 1770–83'),
    'sidereal-messenger': (263167, (.04, .05, .94, .95), (.45, .5), 'The Moon', 'John Adams Whipple and James Wallace Black', '1857–60'),
    'science-and-education': (436840, (.1, .07, .92, .93), (.5, .4), 'Self-Portrait with Two Pupils', 'Adélaïde Labille-Guiard', '1785'),
    'natural-history-selborne': (435923, F, (.55, .5), 'Stoke-by-Nayland', 'John Constable', 'about 1810–11'),
    'forms-of-water': (11130, F, (.35, .5), 'Northeaster', 'Winslow Homer', '1895'),
    # Wave 2, first batch
    'on-benefits': (437422, F, (.45, .3), 'Charity', 'Guido Reni', 'about 1630'),
    'king-james-bible': (436205, F, (.5, .7), 'Landscape with Moses and the Burning Bush', 'Domenichino', '1610–16'),
    # Calligraphy only: no pictures of people for the Koran
    'quran-rodwell': (454662, (.07, .13, .86, .87), (.5, .5), 'Folio from the “Blue Qur’an”', 'Unidentified calligrapher', '800s to mid-900s'),
    'upanishads-paramananda': (75909, (.13, .1, .85, .9), (.5, .5), 'Palampore (bed cover) with a flowering tree', 'Unidentified maker', 'early 1700s'),
    'physics-and-politics': (436782, F, (.5, .5), 'Capriccio with St. Paul’s and Old London Bridge', 'Antonio Joli', 'about 1745'),
    'human-machine-bennett': (451402, (.08, .04, .94, .97), (.5, .5), 'The Elephant Clock', 'Unidentified artist, from a book by al-Jazari', '1315'),
    'happiness-hilty': (436882, F, (.55, .45), 'The Grape Harvest', 'Léon-Augustin Lhermitte', '1884'),
    'the-pleasures-of-life': (437301, F, (.45, .5), 'The Public Garden at Pontoise', 'Camille Pissarro', '1874'),
    'dance-of-life': (438817, F, (.4, .5), 'The Dance Class', 'Edgar Degas', '1874'),
    'pushing-to-the-front': (10158, F, (.6, .4), 'Sunrise on the Matterhorn', 'Albert Bierstadt', 'after 1875'),
    'what-social-classes-owe-to-each-other': (21126, F, (.5, .4), 'Young Husband: First Marketing', 'Lilly Martin Spencer', '1854'),
    'conquest-of-bread': (437082, F, (.6, .5), 'The Baker’s Cart', 'Jean Michelin', '1656'),
    'gospel-of-wealth': (438815, F, (.45, .4), 'Madame Georges Charpentier and Her Children', 'Auguste Renoir', '1878'),
    'history-standard-oil': (437309, F, (.65, .5), 'Steamboats in the Port of Rouen', 'Camille Pissarro', '1896'),
    'harmonies-political-economy': (437680, F, (.3, .5), 'The Bridge at Villeneuve-la-Garenne', 'Alfred Sisley', '1872'),
    'woman-and-labour': (436932, F, (.38, .5), 'The Lacemaker', 'Nicolaes Maes', 'about 1656'),
    'political-economy-jevons': (436012, F, (.5, .5), 'The Fishing Boat', 'Gustave Courbet', '1865'),
    'economy-machinery-manufactures': (13180, F, (.75, .5), 'The Factory Village', 'Julian Alden Weir', '1897'),
    'thrift-smiles': (437656, F, (.45, .5), 'The Gardener', 'Georges Seurat', '1882–83'),
    'art-of-writing': (10828, F, (.45, .5), 'The Writing Master', 'Thomas Eakins', '1882'),
    # Wave 2, second batch
    'light-of-asia': (75274, (.03, .03, .97, .85), (.5, .3), 'Shakyamuni Buddha', 'Unidentified artist', 'mid-1600s'),
    'sayings-of-mencius': (45636, (.165, .04, .84, .98), (.5, .75), 'Woods and Valleys of Mount Yu', 'Ni Zan', '1372'),
    'city-of-god': (436575, F, (.6, .4), 'View of Toledo', 'El Greco', 'about 1599–1600'),
    'ethics-spinoza': (437980, F, (.5, .4), 'Cypresses', 'Vincent van Gogh', '1889'),
    'critique-pure-reason': (438490, (.03, .03, .97, .97), (.5, .4), 'Interior of the Oude Kerk, Delft', 'Emanuel de Witte', 'probably 1650'),
    'thus-spake-zarathustra': (12786, (.04, .05, .96, .72), (.62, .5), 'Winter Sunrise, Monadnock', 'Abbott Handerson Thayer', '1917'),
    'gospel-of-buddha': (38965, (.2, .06, .85, .87), (.5, .3), 'Standing Buddha', 'Unidentified artist', 'late 500s to early 600s'),
    'gitanjali': (37874, (.268, .29, .738, .77), (.5, .5), 'Page from an Indian manuscript', 'Unidentified artist', 'about 1760'),
    'wisdom-of-life-schopenhauer': (435991, F, (.5, .3), 'A Woman Reading', 'Camille Corot', '1869 and 1870'),
    # The sitter was enslaved, like Epictetus, and later freed
    'discourses-epictetus': (437869, F, (.5, .3), 'Juan de Pareja', 'Diego Velázquez', '1650'),
    # Peter's lie to save himself: Kant's own test case for duty
    'fundamental-principles-morals': (437986, F, (.6, .5), 'The Denial of Saint Peter', 'Caravaggio', '1610'),
    'imitation-of-christ': (459087, F, (.5, .35), 'Christ Carrying the Cross', 'El Greco', 'about 1577–87'),
    'diamond-sutra-beal': (40516, F, (.45, .5), 'Reading a Sutra by Moonlight', 'Unidentified artist', 'about 1332'),
    'advancement-of-learning': (436253, F, (.6, .4), 'Lucas van Uffel', 'Anthony van Dyck', 'about 1622'),
    'beyond-good-and-evil': (436905, F, (.5, .55), 'The Meeting', 'Pietro Longhi', '1746'),
    'will-to-believe': (11127, F, (.45, .5), 'Moonlight, Wood Island Light', 'Winslow Homer', '1894'),
    'iliad': (226955, (.04, .06, .96, .94), (.5, .5), 'Agamemnon Musters the Greek Troops at Aulis', 'Willem de Kempeneer', '1535–48'),
    'ramayana-griffith': (37947, (.03, .05, .97, .95), (.65, .5), 'Scene from the Siege of Lanka', 'Manaku', 'about 1725'),
    'bushido-nitobe': (53195, (.13, .16, .88, .82), (.5, .5), 'Battle at Rokuhara', 'Unidentified artist', 'early 1300s'),
    'japanese-fairy-tales': (45361, (.03, .02, .94, .98), (.5, .5), 'The Tale of the Bamboo Cutter', 'Unidentified artist', 'late 1600s'),
    # Wave 2, third batch
    'shah-nameh-atkinson': (452112, (.12, .2, .7, .78), (.5, .4), 'Tahmuras Defeats the Divs', 'Sultan Muhammad', 'about 1525'),
    'arabian-nights-lane-vol-1': (448479, (.18, .33, .765, .86), (.5, .5), 'Fireworks on the Night of Shab-i Barat', 'Unidentified artist', 'mid-1700s'),
    'divine-comedy': (436512, F, (.5, .4), 'Paradise', 'Giovanni di Paolo', '1445'),
    'don-quixote': (436092, (.03, .05, .97, .95), (.75, .5), 'Don Quixote and the Dead Mule', 'Honoré Daumier', 'after 1864'),
    'hamlet': (13209, (.04, .02, .96, .75), (.5, .25), 'Arrangement in Black, No. 3: Sir Henry Irving as Philip II of Spain', 'James McNeill Whistler', '1876, reworked 1885'),
    'faust-part-one': (436015, F, (.5, .35), 'Louis Gueymard as Robert le Diable', 'Gustave Courbet', '1857'),
    'war-and-peace': (436188, F, (.5, .5), 'The Defense of Champigny', 'Édouard Detaille', '1879'),
    'wuthering-heights': (435997, F, (.5, .4), 'The Storm', 'Pierre-Auguste Cot', '1880'),
    'moby-dick': (10554, F, (.55, .5), 'Watson and the Shark', 'John Singleton Copley', 'about 1778'),
    'soul-of-the-indian': (10180, F, (.4, .5), 'An Indian Encampment', 'Ralph Albert Blakelock', 'about 1880–1900'),
    'native-life-south-africa': (319572, F, (.5, .5), 'Collar (Ingqosha)', 'Xhosa or Mfengu artist', 'about 1870'),
    'conjure-woman': (11287, F, (.45, .5), 'On to Liberty', 'Theodor Kaufmann', '1867'),
    'jekyll-and-hyde': (441933, F, (.65, .5), 'Moonlight, Strandgade 30', 'Vilhelm Hammershøi', '1900–1906'),
    'folk-stories-southern-nigeria': (316594, (.2, .1, .8, .8), (.5, .4), 'Lidded Vessel', 'Yoruba artist', '1600s to 1700s'),
    'indian-fairy-tales': (37923, (.1, .06, .86, .93), (.5, .5), 'Page from an Indian manuscript', 'Unidentified artist', 'about 1800'),
    'decameron': (437256, F, (.55, .5), 'Concert Champêtre', 'Jean-Baptiste Joseph Pater', 'about 1734'),
    'rubaiyat': (446160, (.165, .13, .92, .94), (.5, .4), 'Prince in a Garden Courtyard', 'Unidentified artist', '1525–30'),
    'candide': (436177, (.04, .04, .96, .96), (.4, .5), 'George Sand’s Garden at Nohant', 'Eugène Delacroix', 'about 1842–43'),
    'gullivers-travels': (10209, F, (.5, .5), 'Shipwreck off Nantucket', 'William Bradford', 'about 1860–61'),
    # The story is told aboard a ship caught in the Arctic ice
    'frankenstein': (13452, F, (.4, .5), 'An Incident of Whaling', 'William Bradford', '1880s'),
    'pride-and-prejudice': (435753, F, (.5, .35), 'The Proposal', 'William Bouguereau', '1872'),
    'middlemarch': (436652, F, (.6, .5), 'Entrance to a Village', 'Meyndert Hobbema', 'about 1665'),
    'silas-marner': (435771, F, (.5, .5), 'The Spinner', 'Quirijn van Brekelenkam', '1653'),
    'representative-government': (435839, F, (.55, .5), 'Piazza San Marco', 'Canaletto', 'late 1720s'),
    # One of Carlyle's own heroes
    'heroes-hero-worship': (436047, F, (.5, .4), 'Martin Luther', 'Lucas Cranach the Elder', 'probably 1532'),
    'civil-disobedience': (11160, F, (.5, .35), 'The Last Moments of John Brown', 'Thomas Hovenden', '1882–84'),
    # Pissarro was an anarchist himself
    'anarchism-and-other-essays': (437304, F, (.6, .5), 'Two Young Peasant Women', 'Camille Pissarro', '1891–92'),
    'influence-of-sea-power': (10431, F, (.4, .5), 'The Constitution and the Guerriere', 'Thomas Chambers', 'about 1845'),
    'common-sense-paine': (12823, (.05, .05, .95, .95), (.5, .35), 'George Washington before the Battle of Trenton', 'John Trumbull', 'about 1792–94'),
    # Paine dedicated the first part of the book to Washington
    'rights-of-man': (16584, (.03, .03, .97, .97), (.5, .35), 'George Washington', 'Gilbert Stuart', 'begun 1795'),
    'subjection-of-women': (436875, (.05, .04, .95, .96), (.5, .45), 'The Interior of a Woman Painter’s Studio', 'Marie Victoire Lemoine', '1789'),
    'utopia-more': (436647, F, (.6, .5), 'The Huis ten Bosch at The Hague and Its Formal Garden', 'Jan van der Heyden', 'about 1668–70'),
    'vindication-rights-of-men': (436995, F, (.5, .5), 'Beggars at a Doorway', 'Master of the Béguins', 'about 1650–60'),
    'laws-of-thought': (444458, (.02, .02, .98, .98), (.5, .5), 'Star-Shaped Tile', 'Unidentified artist', '1265'),
    'history-of-mathematics-ball': (444408, (.18, .08, .9, .88), (.5, .5), 'Astrolabe of ‘Umar ibn Yusuf', '‘Umar ibn Yusuf', '1291'),
    'opticks-newton': (439844, (.04, .03, .96, .97), (.65, .35), 'Heroic Landscape with Rainbow', 'Joseph Anton Koch', '1824'),
    'evolution-modern-medicine': (437208, F, (.5, .7), 'Portrait of a Surgeon', 'Netherlandish painter', '1569'),
    'genuine-works-hippocrates-vol-1': (468268, (.34, .02, .66, .9), (.5, .5), 'Sarcophagus with a Greek Physician', 'Unidentified artist', 'early 300s'),
    'preliminary-discourse-natural-philosophy': (436106, F, (.5, .35), 'Antoine Laurent Lavoisier and Marie Anne Lavoisier', 'Jacques Louis David', '1788'),
    'principia-newton': (193606, (.15, .15, .85, .93), (.5, .45), 'Celestial globe with clockwork', 'Gerhard Emmoser', '1579'),
    # Faraday showed that lightning and laboratory electricity are the same thing
    'experimental-researches-electricity-vol-1': (11050, F, (.5, .5), 'Approaching Thunder Storm', 'Martin Johnson Heade', '1859'),
    'principles-of-geology': (12052, F, (.6, .5), 'Bringing Down Marble from the Quarries to Carrara', 'John Singer Sargent', '1911'),
    'history-astronomy-clerke': (446297, (.06, .24, .92, .93), (.5, .5), 'The Bears, from the Book of the Images of the Fixed Stars', '‘Abd al-Rahman al-Sufi', 'late 1400s'),
    'radio-active-substances': (437190, F, (.75, .5), 'The Farrier', 'Aert van der Neer', '1650s'),
    'anatomy-of-melancholy': (435981, F, (.5, .35), 'Reverie', 'Camille Corot', '1857 or later'),
    'principles-of-psychology-james': (436519, F, (.5, .35), 'Before the Mirror', 'Pierre-Paul-Léon Glaize', '1873'),
    # Wallace paid his way by collecting insects
    'malay-archipelago': (436976, F, (.5, .5), 'Still Life with Poppy, Insects, and Reptiles', 'Otto Marseus van Schrieck', 'about 1670'),
    # Bacon's title page shows ships sailing out beyond the known world
    'novum-organum': (436084, F, (.65, .5), 'Boats on the Seacoast at Étaples', 'Charles-François Daubigny', '1871'),
    'tesla-inventions-researches': (11136, F, (.4, .5), 'Searchlight on Harbor Entrance, Santiago de Cuba', 'Winslow Homer', '1902'),
    'descent-of-man': (36459, F, (.5, .7), 'Peahen and Hibiscus', 'Bian Lu', 'mid-1300s'),
    'motion-heart-blood': (435598, F, (.5, .35), 'Portrait of a Man, Possibly a Botanist', 'David Bailly', '1641'),
    'popular-lectures-scientific-subjects-2': (437880, F, (.5, .4), 'Young Woman with a Lute', 'Johannes Vermeer', 'about 1662–63'),
    'preliminary-dissertation-mechanisms-heavens': (437790, (.03, .02, .97, .98), (.5, .5), 'Allegory of the Planets and Continents', 'Giovanni Battista Tiepolo', '1752'),
    'geographical-distribution-animals': (11081, F, (.6, .5), 'Peaceable Kingdom', 'Edward Hicks', 'about 1830–32'),
    'the-crowd': (10353, (.02, .02, .98, .93), (.5, .75), 'Wall Street, Half Past Two, October 13, 1857', 'James H. Cafferty and Charles G. Rosenberg', '1857'),
    # Huxley compares ethics to a garden kept up against wild nature
    'evolution-and-ethics': (437096, (.04, .04, .96, .96), (.5, .5), 'Garden Scene', 'Jean-François Millet', '1854'),
    'record-buddhistic-kingdoms': (45238, (.15, .22, .84, .94), (.5, .3), 'Portrait of Jion Daishi (Guiji)', 'Unidentified artist', '1300s'),
    'history-civilization-england': (437643, F, (.6, .5), 'The Building of Westminster Bridge', 'Samuel Scott', '1700s'),
    'decline-and-fall-roman-empire': (437472, F, (.72, .5), 'Arches in Ruins', 'Hubert Robert', '1700s'),
    # Keckley was a dressmaker
    'behind-the-scenes-keckley': (10468, F, (.4, .4), 'For the Little One', 'William Merritt Chase', 'about 1896'),
    # Pepys ran the navy's office
    'diary-pepys': (435842, F, (.5, .5), 'A State Yacht and Other Craft in Calm Water', 'Jan van de Cappelle', 'about 1660'),
    'history-mary-prince': (11124, F, (.4, .5), 'Hurricane, Bahamas', 'Winslow Homer', '1898'),
    'higher-education-women': (16580, F, (.5, .6), 'Art Students', 'Louis Lang', 'about 1871'),
    # Made by the people whose destruction the book reports
    'brief-account-destruction-indies': (312602, (.08, .03, .92, .97), (.5, .4), 'Zemí Cohoba Stand', 'Taíno artist', 'about 1000'),
    'conquest-of-mexico': (307635, (.1, .1, .9, .92), (.5, .5), 'Coiled Serpent', 'Mexica artist', '1325–1521'),
    'germania-tacitus': (438816, F, (.5, .5), 'The Forest in Winter at Sunset', 'Théodore Rousseau', 'about 1846–67'),
    # Polybius saw Carthage fall
    'histories-polybius': (437795, (.03, .11, .97, .8), (.6, .5), 'The Capture of Carthage', 'Giovanni Battista Tiepolo', '1725–29'),
    'anabasis-xenophon': (436005, F, (.6, .5), 'The Calm Sea', 'Gustave Courbet', '1869'),
    'travels-marco-polo': (436596, F, (.5, .5), 'Venice from the Bacino di San Marco', 'Francesco Guardi', 'about 1765–75'),
    # Reynolds was Johnson's friend, and Boswell dedicated the book to him
    'life-of-johnson-vol-1': (437447, F, (.5, .3), 'Captain George K. H. Coussmaker', 'Joshua Reynolds', '1782'),
    # Jacobs escaped to the North by sea
    'incidents-life-slave-girl': (11325, F, (.5, .5), 'Sunset on the Sea', 'John Frederick Kensett', '1872'),
    # Wave 3, #223-260: placeholders until the painting pass over all 333 books
    'mind-its-education': (10805, F, (.68, .6), 'Red School House', 'George Henry Durrie', '1858'),
    'how-to-study': (437193, F, (.5, .4), 'The Reader', 'Eglon van der Neer', '17th century'),
    'human-nature-social-order': (11263, F, (.55, .6), 'The Hatch Family', 'Eastman Johnson', '1870–71'),
    'art-conversation': (435772, F, (.5, .5), 'Sentimental Conversation', 'Quirijn van Brekelenkam', 'early 1660s'),
    'freedom-life': (10065, F, (.7, .3), 'Repose', 'John White Alexander', '1895'),
    'mental-efficiency': (436821, F, (.5, .5), 'Girl Building a House of Cards', 'Thomas Frye', 'mid-18th century'),
    'psychology-industrial-efficiency': (11397, (.16, .12, .84, .88), (.5, .5), 'The Basket Maker', 'Louis Lang', '1853'),
    'human-nature-politics': (10241, (.04, .04, .96, .94), (.5, .5), 'To Decide the Question', 'John George Brown', '1897'),
    'psychology-salesmanship': (10843, F, (.5, .5), 'The New Bonnet', 'Francis William Edmonds', '1858'),
    'book-of-courtier': (437262, F, (.5, .5), 'Henry Frederick, Prince of Wales, with Sir John Harington', 'Robert Peake the Elder', '1603'),
    'democracy-leadership': (437948, (.1, .1, .9, .9), (.5, .5), 'Allegory of Government: Wisdom Defeating Discord', 'Jacob de Wit', '18th century'),
    'democracy-social-ethics': (10976, F, (.5, .5), 'The Crossing Sweeper', 'Seymour Joseph Guy', '1860s'),
    'essentials-economic-theory': (459108, F, (.5, .5), 'The Harvest, Pontoise', 'Camille Pissarro', '1881'),
    'fields-factories-workshops': (437547, F, (.5, .5), 'Grainfields', 'Jacob van Ruisdael', 'mid- or late 1660s'),
    'perry-political-economy': (437585, F, (.6, .5), 'Market by the Seashore', 'Salomon van Ruysdael', '1637'),
    'trade-union-woman': (435774, F, (.5, .5), 'A Peasant Girl Knitting', 'Jules Breton', 'about 1870'),
    'alphabet-economic-science': (437793, (.1, .28, .9, .82), (.5, .2), 'Allegorical Figure Representing Arithmetic', 'Girolamo Mengozzi and Giovanni Battista Tiepolo', '1760'),
    'women-and-economics': (436531, F, (.5, .5), 'Peasant Woman Cooking by a Fireplace', 'Vincent van Gogh', '1885'),
    'roscher-political-economy': (11232, F, (.4, .5), 'Peace and Plenty', 'George Inness', '1865'),
    'sweated-industry': (436174, F, (.5, .5), 'A Woman Ironing', 'Edgar Degas', '1873'),
    'experiments-government': (437806, (.15, .13, .85, .87), (.5, .3), 'Allegorical Figure Representing Prudence', 'Giovanni Battista Tiepolo', '1760'),
    'promise-american-life': (11042, F, (.75, .5), 'View of the Bay and City of New York from Weehawken', 'Robert Havell Jr.', '1840'),
    'american-republic-brownson': (11302, F, (.48, .5), 'Washington Reviewing the Western Army at Fort Cumberland, Maryland', 'Frederick Kemmelmeyer', 'after 1795'),
    'liberalism-hobhouse': (11235, F, (.6, .5), 'Sunrise', 'George Inness', '1887'),
    'indian-unrest': (446266, (.19, .2, .83, .79), (.5, .5), 'Jahangir Watching an Elephant Fight', 'Farrukh Chela', 'about 1605'),
    'india-for-indians': (264534, (.03, .03, .96, .97), (.5, .5), 'View of the Taj Mahal from the Jamuna, Agra', 'Unknown photographer', '1860s–70s'),
    'new-freedom': (10501, F, (.8, .5), 'View on the Catskill—Early Autumn', 'Thomas Cole', '1836–37'),
    'disillusionment-russia': (435843, F, (.5, .5), 'Winter Scene', 'Jan van de Cappelle', '17th century'),
    'evolution-modern-capitalism': (10087, F, (.6, .5), 'New York Harbor with Brooklyn Bridge', 'G. Baker', 'after 1869'),
    'principles-political-oeconomy': (435673, F, (.4, .5), 'The Outer Harbor of Brest', 'Henri Joseph van Blarenberghe', '1773'),
    'tariff-in-our-times': (10521, F, (.32, .5), 'New York from the Harbor Showing the Battery and Castle Garden', 'Alfred Copestick', '1858'),
    'money-trade-considered': (436230, F, (.6, .5), 'Card Players in a Drawing Room', 'Pierre Louis Dumesnil the Younger', 'about 1756–59'),
    'other-peoples-money': (436888, F, (.5, .5), 'Allegory of Avarice', 'Jacopo Ligozzi', '16th century'),
    'banking-scott': (11407, F, (.5, .35), 'Joseph W. Drexel', 'Jacob Hart Lazarus', '1877'),
    'basic-facts-economics': (437079, (.03, .05, .92, .95), (.6, .5), 'Landscape with a Plowed Field and a Village', 'Georges Michel', 'probably after 1827'),
    'unsolved-riddle-social-justice': (437456, F, (.5, .5), 'Breton Fishermen and Their Families', 'Théodule-Augustin Ribot', 'possibly about 1880–85'),
    'socialism-utopian-scientific': (437347, F, (.5, .5), 'Ludus pro patria (Patriotic Games)', 'Pierre Puvis de Chavannes', 'about 1883–89'),
    # Wave 3, #261-333 without 312, 323 and 332: placeholders until the painting pass over all 333 books
    'government-england': (436431, F, (.5, .5), 'Charles Rousseau Burney (1747–1819)', 'Thomas Gainsborough', 'about 1780'),
    'on-compromise': (11851, F, (.5, .5), 'High Bridge, New York', 'Henry Ward Ranger', '1905'),
    'political-obligation': (11083, F, (.42, .5), 'View of Poestenkill, New York', 'Joseph H. Hidley', 'about 1870'),
    'areopagitica': (459088, F, (.5, .5), 'Saint Jerome as Scholar', 'El Greco', 'about 1610'),
    'theologico-political-treatise': (436558, F, (.7, .5), 'View of Haarlem and the Haarlemmer Meer', 'Jan van Goyen', '1646'),
    'art-of-controversy': (436884, F, (.45, .5), 'The Chess Players', 'Liberale da Verona', 'about 1475'),
    'origin-political-parties': (11215, F, (.5, .4), 'Martin Van Buren', 'Henry Inman', 'about 1837–38'),
    'story-of-the-mind': (436532, (.04, .03, .96, .95), (.5, .5), 'Self-Portrait with a Straw Hat', 'Vincent van Gogh', '1887'),
    'laughter-bergson': (437749, F, (.5, .5), 'Merry Company on a Terrace', 'Jan Steen', 'about 1670'),
    'practical-education': (13178, (.05, .05, .95, .95), (.5, .5), 'Connecticut Village (Going to School)', 'Julian Alden Weir', 'after 1891'),
    'parents-children-mason': (10077, F, (.72, .5), 'The Children of Nathan Starr', 'Ambrose Andrews', '1835'),
    'counsels-and-maxims': (437397, F, (.5, .5), 'Self-Portrait', 'Rembrandt', '1660'),
    'reflections-moral-maxims': (436323, F, (.5, .35), 'Marie Emilie Coignet de Courson (1716–1806) with a Dog', 'Jean Honoré Fragonard', 'about 1769'),
    'letters-to-his-son': (10522, F, (.5, .5), 'Daniel Crommelin Verplanck', 'John Singleton Copley', '1771'),
    'conduct-of-life': (10150, F, (.45, .5), 'Merced River, Yosemite Valley', 'Albert Bierstadt', '1866'),
    'education-daughters': (459112, F, (.5, .5), 'Two Young Girls at the Piano', 'Auguste Renoir', '1892'),
    'conquest-fear': (11126, F, (.35, .5), 'Maine Coast', 'Winslow Homer', '1896'),
    'quest-simple-life': (437299, F, (.45, .5), 'Jalais Hill, Pontoise', 'Camille Pissarro', '1867'),
    'creative-unity': (448183, (.12, .11, .88, .89), (.5, .5), 'Krishna Holds Up Mount Govardhan to Shelter the Villagers of Braj', 'Unidentified artist', 'about 1590–95'),
    'secrets-self': (446892, (.37, .22, .82, .74), (.5, .5), 'Dancing Dervishes', 'Bihzad', 'about 1480'),
    'jnana-yoga-vivekananda': (446563, (.2, .15, .8, .87), (.5, .5), 'A Muslim Pilgrim Learns a Lesson in Piety from a Brahman', 'Basawan', '1597–98'),
    'judaism-abrahams': (368232, (.03, .03, .97, .95), (.5, .5), 'The Jewish Family Sitting Around the Stove', 'Johann Christoph Erhard', '1817'),
    'jewish-theology': (435962, F, (.35, .5), 'Hagar in the Wilderness', 'Camille Corot', '1835'),
    'practical-mysticism': (435600, F, (.5, .5), 'Saint John on Patmos', 'Hans Baldung', 'about 1511'),
    'religion-samurai': (42343, (.08, .18, .92, .88), (.35, .5), 'Zen Encounter (Niaoke Daolin and Bai Juyi)', 'Kenkō Shōkei', '16th century'),
    'improvement-human-reason': (446562, (.09, .06, .91, .94), (.5, .5), "Bahram Gur Sees a Herd of Deer Mesmerized by Dilaram’s Music", 'Miskin', '1597–98'),
    'life-teresa-avila': (437971, F, (.5, .45), 'The Young Virgin', 'Francisco de Zurbarán', 'about 1632–33'),
    'lectures-ingersoll': (12929, F, (.5, .5), 'Liberty', 'Unidentified artist', 'about 1800'),
    'development-metaphysics-persia': (451725, (.35, .24, .86, .78), (.5, .5), 'The Concourse of the Birds', 'Habiballah of Sava', 'about 1600'),
    'religions-ancient-china': (44698, (.11, .06, .89, .94), (.5, .5), 'Star Deities of the Northern and Central Dippers', 'Unidentified artist', '1454'),
    'religion-ancient-egypt': (548436, (.03, .04, .97, .96), (.6, .5), 'Userhat Adoring Deities of the West, Tomb of Userhat', 'Norman de Garis Davies', '1900s, after a painting of about 1299–1290 BCE'),
    'story-living-machine': (435882, F, (.5, .5), 'Still Life with Apples and a Pot of Primroses', 'Paul Cézanne', 'about 1890'),
    'story-germ-life': (437053, F, (.6, .5), 'The Afternoon Meal (La Merienda)', 'Luis Meléndez', 'about 1772'),
    'winners-life-race': (456949, (.03, .05, .97, .95), (.72, .5), 'Great Indian Fruit Bat', 'Bhawani Das', 'about 1777–82'),
    'life-fly': (382608, (.07, .05, .93, .95), (.5, .5), 'Still Life with Flowers, a Snail and Insects', 'Joris Hoefnagel', '1589'),
    'naturalist-river-amazons': (334930, (.03, .03, .97, .97), (.72, .4), 'Studies of Fruits, Insects and Shells', 'Attributed to Georg Flegel', 'late 1500s to early 1600s'),
    'story-of-hills': (10151, F, (.5, .5), 'Mountain Scene', 'Albert Bierstadt', '1880–90'),
    'botany-for-ladies': (436121, F, (.5, .5), 'A Woman Seated beside a Vase of Flowers (Madame Paul Valpinçon?)', 'Edgar Degas', '1865'),
    'birds-and-man': (11051, F, (.5, .5), 'Hummingbird and Apple Blossoms', 'Martin Johnson Heade', '1875'),
    'sea-shore-furneaux': (11117, F, (.65, .5), 'Eagle Head, Manchester, Massachusetts (High Tide)', 'Winslow Homer', '1870'),
    'common-objects-country': (10790, F, (.5, .5), 'In the Woods', 'Asher Brown Durand', '1855'),
    'evolutionist-at-large': (436528, F, (.5, .5), 'Irises', 'Vincent van Gogh', '1890'),
    'diversions-naturalist': (13124, F, (.5, .5), 'Interior View of the Metropolitan Museum of Art when in Fourteenth Street', 'Frank Waller', '1881'),
    'history-jews-deutsch': (10879, F, (.42, .5), 'Egyptian Scene (possibly Moses and Zipporah)', 'Erastus Salisbury Field', '1865–80'),
    'moors-in-spain': (10508, F, (.55, .5), 'The Hill of the Alhambra, Granada', 'Samuel Colman', '1865'),
    'ancient-egypt-rawlinson': (12061, F, (.7, .5), 'Cliffs at Deir el Bahri, Egypt', 'John Singer Sargent', '1890–91'),
    'india-through-ages': (446161, (.08, .06, .92, .94), (.5, .5), 'Akbar Hunting', 'Unidentified artist', 'late 16th century'),
    'history-japanese-people': (45753, F, (.5, .5), 'Street Scenes in Kyoto', 'Unidentified artist', 'late 17th century'),
    'history-negro-race-america': (337070, (.03, .02, .97, .8), (.5, .5), 'Frank Johnson, Leader of the Brass Band of the 128th Regiment in Saratoga, with His Wife, Helen', 'Auguste Edouart', '1842–44'),
    'south-american-republics': (437271, F, (.5, .5), 'Our Lady of Guápulo', 'Cuzco painter', '18th century'),
    'emancipation-south-america': (437074, F, (.68, .5), 'A Cavalry Engagement', 'Adam Frans van der Meulen', '17th century'),
    'canadian-dominion': (10149, F, (.4, .5), 'Canadian Rockies (Lake Louise)', 'Albert Bierstadt', 'about 1889'),
    'long-white-cloud': (11374, F, (.45, .5), 'Girls Carrying a Canoe, Vaiala in Samoa', 'John La Farge', '1891'),
    'story-ireland': (383807, F, (.7, .5), "Valentia, Ireland: From the Harbor, opposite Knight’s-town", 'Robert Charles Dudley', '1865–66'),
    'warfare-science-theology': (437282, F, (.5, .5), 'Man with a Celestial Globe', 'Nicolaes Eliasz Pickenoy', '1624'),
    'eighty-years-and-more': (10820, (.05, .05, .95, .95), (.5, .5), 'Mrs. Mary Arthur', 'Thomas Eakins', '1900'),
    'life-florence-nightingale': (12029, (.03, .04, .97, .96), (.55, .5), 'Camp with Ambulance', 'John Singer Sargent', '1918'),
    'letters-from-egypt': (12074, F, (.5, .5), 'Egyptians Raising Water from the Nile', 'John Singer Sargent', '1890–91'),
    'travels-west-africa': (11131, F, (.5, .5), 'Palm Tree, Nassau', 'Winslow Homer', '1898'),
    'australian-in-china': (49156, F, (.5, .5), "The Kangxi Emperor’s Southern Inspection Tour, Scroll Three: Ji’nan to Mount Tai", 'Wang Hui', '1698'),
    'noli-me-tangere': (436548, F, (.5, .55), 'Majas on a Balcony', 'Goya', 'about 1800–1810'),
    'home-and-world': (37854, (.04, .03, .96, .97), (.5, .5), 'Page from an Indian Manuscript', 'Unidentified artist', 'about 1680'),
    'story-african-farm': (10777, F, (.4, .5), 'Landscape with Shepherd', 'Robert S. Duncanson', '1852'),
    'north-and-south': (437302, F, (.7, .5), 'Barges at Pontoise', 'Camille Pissarro', '1876'),
    'bliss-other-stories': (436527, F, (.5, .5), 'The Flowering Orchard', 'Vincent van Gogh', '1888'),
    'anne-green-gables': (12446, F, (.45, .5), 'Two Girls on a Lawn', 'John Singer Sargent', 'about 1889'),
    'great-expectations': (11317, F, (.7, .5), 'October in the Marshes', 'John Frederick Kensett', '1872'),
    'little-women': (11775, F, (.5, .5), 'The Daughters of Daniel T. MacFarlan', 'Theodore E. Pine', '1857'),
    'jane-eyre': (10247, F, (.5, .5), 'Portrait of a Young Woman', 'Mather Brown', '1801'),
    'picture-dorian-gray': (13211, F, (.5, .25), 'Arrangement in Flesh Colour and Black: Portrait of Theodore Duret', 'James McNeill Whistler', '1883'),
    # The four January books (#251, 312, 323, 332), added 1 January 2027: placeholders until the painting pass
    'economic-consequences-peace': (436535, F, (.5, .5), 'Wheat Field with Cypresses', 'Vincent van Gogh', '1889'),
    'short-history-world-wells': (45434, F, (.35, .5), 'Under the Wave off Kanagawa (The Great Wave)', 'Katsushika Hokusai', 'about 1830–32'),
    'time-machine': (437127, F, (.5, .35), 'Bridge over a Pond of Water Lilies', 'Claude Monet', '1899'),
    'crime-and-punishment': (437984, F, (.5, .35), 'La Berceuse (Woman Rocking a Cradle)', 'Vincent van Gogh', '1889'),
}


def original(object_id):
    path = CACHE / f'{object_id}.jpg'
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        url = f'https://storage.googleapis.com/gcs-public-data--met/{object_id}/0.jpg'
        with urllib.request.urlopen(url) as r:
            path.write_bytes(r.read())
    return path


def position(centre, size, box):
    """Turns a centre of interest into the CSS-style position (percent) that shows it."""
    slack = size - box
    if slack <= 0:
        return 50
    return round(100 * min(1, max(0, (centre * size - box / 2) / slack)))


def build(item):
    book, (object_id, crop, focus, title, artist, date), approved = item
    im = Image.open(original(object_id))
    im.draft('RGB', (2600, 2600))
    im = im.convert('RGB')
    w, h = im.size
    im = im.crop((int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)))
    ratio = im.width / im.height
    # The card fills a tall box, so size by height: about 1,000 px is enough for a phone
    for suffix, height, quality in (('', 1000, 80), ('-s', None, 78)):
        width = 520 if height is None else round(height * max(ratio, HERO))
        width = min(width, im.width)
        im.resize((width, round(width / ratio)), Image.LANCZOS).save(
            ROOT / 'art' / f'{book}{suffix}.jpg', quality=quality, progressive=True)
    if not approved:
        if ratio > HERO:
            focus = (position(focus[0], ratio, HERO), 50)
        else:
            focus = (50, position(focus[1], 1 / ratio, 1 / HERO))
    return book, {'title': title, 'artist': artist, 'date': date, 'source': 'The Metropolitan Museum of Art, New York',
                  'objectId': object_id, 'ratio': round(ratio, 3), 'focus': list(focus), 'approved': approved}


if __name__ == '__main__':
    only = set(sys.argv[1:])
    todo = [(b, v, True) for b, v in APPROVED.items()] + [(b, v, False) for b, v in PROVISIONAL.items()]
    todo = [t for t in todo if not only or t[0] in only]
    manifest = ROOT / 'art' / 'art.json'
    works = json.loads(manifest.read_text())['works'] if manifest.exists() else {}
    with ProcessPoolExecutor() as pool:
        works.update(pool.map(build, todo))
    books = [b['id'] for b in json.loads((ROOT / 'catalog.json').read_text())['books']]
    print('no work yet:', [b for b in books if b not in works])
    # Pictures may be ready before their books are in the catalogue
    order = books + [b for b in {**APPROVED, **PROVISIONAL} if b not in books]
    manifest.write_text(json.dumps({'schemaVersion': 1, 'works': {b: works[b] for b in order if b in works}},
                                   ensure_ascii=False, indent=1) + '\n')
