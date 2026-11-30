// Rubrieken en regio's toekennen aan artikels, over alle kranten heen.

const CATEGORIES = [
  { id: 'binnenland', name: 'Binnenland', path: ['binnenland', 'belgie', 'nieuws/binnenland', 'regio'], words: ['politie', 'brand', 'ongeval', 'rechtbank', 'proces', 'school', 'onderwijs', 'zorg', 'ziekenhuis', 'staking', 'verkeer', 'file', 'NMBS', 'De Lijn', 'gemeente', 'burgemeester'] },
  { id: 'politiek', name: 'Politiek', path: ['politiek'], words: ['regering', 'minister', 'premier', 'parlement', 'Kamer', 'De Wever', 'N-VA', 'Vooruit', 'CD&V', 'Open VLD', 'Vlaams Belang', 'Groen', 'PVDA', 'MR', 'begroting', 'coalitie', 'verkiezingen', 'Arizona'] },
  { id: 'buitenland', name: 'Buitenland', path: ['buitenland', 'wereld', 'nieuws/buitenland'], words: ['Trump', 'Oekraïne', 'Rusland', 'Poetin', 'Zelensky', 'Gaza', 'Israël', 'China', 'VS', 'Amerikaanse', 'Frankrijk', 'Duitsland', 'Nederland', 'Europese Unie', 'NAVO', 'VN'] },
  { id: 'economie', name: 'Economie', path: ['economie', 'geld', 'markten', 'ondernemen', 'financien', 'nieuws/economie'], words: ['bedrijf', 'banen', 'ontslagen', 'inflatie', 'beurs', 'Bel20', 'koopkracht', 'pensioen', 'belasting', 'energieprijs', 'werkloosheid', 'herstructurering', 'winst', 'omzet'] },
  { id: 'sport', name: 'Sport', path: ['sport', 'voetbal', 'wielrennen', 'tennis', 'formule-1', 'atletiek'], words: ['Rode Duivels', 'Club Brugge', 'Anderlecht', 'Genk', 'Antwerp', 'AA Gent', 'Standard', 'Pro League', 'Champions League', 'Evenepoel', 'Van Aert', 'Van der Poel', 'Tour', 'veldrit', 'doelpunt', 'coach', 'wedstrijd'] },
  { id: 'cultuur', name: 'Cultuur', path: ['cultuur', 'muziek', 'film', 'boeken', 'podium', 'expo'], words: ['concert', 'album', 'festival', 'film', 'theater', 'roman', 'tentoonstelling', 'museum', 'Tomorrowland', 'Rock Werchter'] },
  { id: 'media', name: 'Media & showbizz', path: ['showbizz', 'media', 'tv', 'celebrities', 'sterren'], words: ['VTM', 'Eén', 'VRT 1', 'Play4', 'Netflix', 'presentator', 'reality', 'koppel', 'BV', 'zangeres', 'acteur'] },
  { id: 'wetenschap', name: 'Tech & wetenschap', path: ['wetenschap', 'tech', 'technologie', 'innovatie', 'klimaat'], words: ['AI', 'artificiële intelligentie', 'Apple', 'Google', 'smartphone', 'onderzoekers', 'studie', 'klimaat', 'ruimtevaart', 'NASA', 'virus', 'vaccin'] },
  { id: 'lifestyle', name: 'Lifestyle', path: ['lifestyle', 'eten', 'koken', 'reizen', 'wonen', 'gezondheid', 'nina', 'style', 'mode'], words: ['recept', 'restaurant', 'reizen', 'mode', 'gezondheid', 'slapen', 'interieur', 'tuin'] },
  { id: 'opinie', name: 'Opinie', path: ['opinie', 'columns', 'commentaar', 'analyse'], words: ['column', 'opinie', 'commentaar'] },
];

// Provincies met (belangrijkste) gemeenten. Uitbreidbaar.
const REGIONS = {
  'Antwerpen': ['Antwerpen', 'Mechelen', 'Turnhout', 'Lier', 'Mol', 'Geel', 'Herentals', 'Boom', 'Mortsel', 'Kontich', 'Edegem', 'Schoten', 'Brasschaat', 'Kapellen', 'Wijnegem', 'Wommelgem', 'Schilde', 'Zoersel', 'Malle', 'Brecht', 'Hoogstraten', 'Westerlo', 'Heist-op-den-Berg', 'Duffel', 'Willebroek', 'Bornem', 'Puurs-Sint-Amands', 'Hemiksem', 'Niel', 'Zwijndrecht', 'Stabroek', 'Kalmthout', 'Essen', 'Wuustwezel', 'Balen', 'Dessel', 'Retie', 'Kasterlee', 'Beerse', 'Vosselaar', 'Oud-Turnhout', 'Arendonk', 'Ravels', 'Nijlen', 'Grobbendonk', 'Ranst', 'Boechout', 'Hove', 'Aartselaar', 'Rumst', 'Bonheiden', 'Sint-Katelijne-Waver', 'Berlaar', 'Deurne', 'Borgerhout', 'Berchem', 'Merksem', 'Hoboken', 'Wilrijk', 'Ekeren'],
  'Oost-Vlaanderen': ['Gent', 'Aalst', 'Sint-Niklaas', 'Dendermonde', 'Oudenaarde', 'Ronse', 'Eeklo', 'Geraardsbergen', 'Ninove', 'Lokeren', 'Wetteren', 'Zele', 'Hamme', 'Temse', 'Beveren', 'Zottegem', 'Deinze', 'Lochristi', 'Merelbeke', 'Destelbergen', 'Lede', 'Erpe-Mere', 'Denderleeuw', 'Haaltert', 'Wichelen', 'Berlare', 'Buggenhout', 'Lebbeke', 'Waasmunster', 'Stekene', 'Kruibeke', 'Evergem', 'Lievegem', 'Nazareth', 'De Pinte', 'Sint-Martens-Latem', 'Maldegem', 'Assenede', 'Zelzate', 'Kruisem', 'Brakel', 'Herzele', 'Sint-Lievens-Houtem', 'Laarne', 'Melle', 'Oosterzele'],
  'West-Vlaanderen': ['Brugge', 'Kortrijk', 'Oostende', 'Roeselare', 'Ieper', 'Waregem', 'Knokke-Heist', 'Blankenberge', 'De Panne', 'Koksijde', 'Nieuwpoort', 'Middelkerke', 'De Haan', 'Bredene', 'Diksmuide', 'Veurne', 'Poperinge', 'Tielt', 'Torhout', 'Izegem', 'Menen', 'Wevelgem', 'Harelbeke', 'Zwevegem', 'Kuurne', 'Lendelede', 'Deerlijk', 'Anzegem', 'Avelgem', 'Wervik', 'Zonnebeke', 'Lichtervelde', 'Oostkamp', 'Beernem', 'Zedelgem', 'Jabbeke', 'Damme', 'Zuienkerke', 'Gistel', 'Oudenburg', 'Wingene', 'Ardooie', 'Pittem', 'Ruiselede', 'Hooglede', 'Staden', 'Moorslede', 'Ledegem', 'Kortemark', 'Lo-Reninge', 'Heuvelland', 'Mesen', 'Vleteren', 'Alveringem', 'Spiere-Helkijn', 'Zeebrugge'],
  'Vlaams-Brabant': ['Leuven', 'Vilvoorde', 'Halle', 'Aarschot', 'Diest', 'Tienen', 'Zaventem', 'Dilbeek', 'Grimbergen', 'Asse', 'Machelen', 'Kraainem', 'Wezembeek-Oppem', 'Tervuren', 'Overijse', 'Hoeilaart', 'Sint-Genesius-Rode', 'Beersel', 'Drogenbos', 'Linkebeek', 'Lennik', 'Gooik', 'Pepingen', 'Liedekerke', 'Affligem', 'Ternat', 'Opwijk', 'Merchtem', 'Londerzeel', 'Kapelle-op-den-Bos', 'Zemst', 'Steenokkerzeel', 'Kampenhout', 'Kortenberg', 'Herent', 'Rotselaar', 'Haacht', 'Keerbergen', 'Tremelo', 'Begijnendijk', 'Scherpenheuvel-Zichem', 'Tielt-Winge', 'Holsbeek', 'Lubbeek', 'Bierbeek', 'Oud-Heverlee', 'Huldenberg', 'Bertem', 'Landen', 'Zoutleeuw', 'Glabbeek', 'Boutersem', 'Hoegaarden', 'Kessel-Lo', 'Heverlee'],
  'Limburg': ['Hasselt', 'Genk', 'Sint-Truiden', 'Tongeren', 'Beringen', 'Lommel', 'Maasmechelen', 'Bilzen', 'Lanaken', 'Maaseik', 'Bree', 'Neerpelt', 'Pelt', 'Hamont-Achel', 'Leopoldsburg', 'Heusden-Zolder', 'Houthalen-Helchteren', 'Diepenbeek', 'Zonhoven', 'Lummen', 'Herk-de-Stad', 'Halen', 'Nieuwerkerken', 'Alken', 'Kortessem', 'Borgloon', 'Heers', 'Gingelom', 'Wellen', 'Riemst', 'Voeren', 'Dilsen-Stokkem', 'Kinrooi', 'Oudsbergen', 'As', 'Peer', 'Hechtel-Eksel', 'Tessenderlo', 'Ham', 'Hoeselt', 'Herstappe', 'Zutendaal'],
  'Brussel': ['Brussel', 'Schaarbeek', 'Anderlecht', 'Molenbeek', 'Elsene', 'Ukkel', 'Etterbeek', 'Vorst', 'Jette', 'Laken', 'Sint-Gillis', 'Sint-Joost', 'Evere', 'Oudergem', 'Watermaal-Bosvoorde', 'Sint-Lambrechts-Woluwe', 'Sint-Pieters-Woluwe', 'Ganshoren', 'Koekelberg', 'Sint-Agatha-Berchem', 'Neder-Over-Heembeek', 'Haren'],
};

// Namen die ook gewone woorden of clubs zijn: enkel via URL-pad matchen.
const AMBIGUOUS = new Set(['As', 'Ham', 'Peer', 'Standard', 'Anderlecht', 'Genk', 'Haren', 'Mesen', 'Lo-Reninge', 'Essen', 'Boom', 'Niel', 'Lint', 'Zele']);
// Bijvoeglijke vormen voor de grotere steden.
const ADJ = { Antwerpen: 'Antwerpse', Gent: 'Gentse', Brugge: 'Brugse', Leuven: 'Leuvense', Hasselt: 'Hasseltse', Mechelen: 'Mechelse', Kortrijk: 'Kortrijkse', Oostende: 'Oostendse', Aalst: 'Aalsterse', Brussel: 'Brusselse', Genk: 'Genkse', Roeselare: 'Roeselaarse', Ieper: 'Ieperse', Turnhout: 'Turnhoutse', Limburg: 'Limburgse' };
const PROVINCE_WORDS = { 'Antwerpen': ['provincie Antwerpen', 'Kempen', 'Kempense'], 'Oost-Vlaanderen': ['Oost-Vlaanderen', 'Oost-Vlaamse', 'Waasland', 'Meetjesland', 'Vlaamse Ardennen'], 'West-Vlaanderen': ['West-Vlaanderen', 'West-Vlaamse', 'kust', 'Westhoek'], 'Vlaams-Brabant': ['Vlaams-Brabant', 'Vlaams-Brabantse', 'Pajottenland', 'Hageland', 'Rand'], 'Limburg': ['Limburg', 'Limburgse'], 'Brussel': ['Brussels Gewest', 'Brusselse regering'] };

const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const placeIndex = [];
for (const [province, places] of Object.entries(REGIONS)) {
  for (const place of places) {
    const forms = [place, ADJ[place]].filter(Boolean);
    placeIndex.push({
      place, province, slug: slug(place),
      re: AMBIGUOUS.has(place) ? null : new RegExp(`(^|[^\\p{L}-])(${forms.map(esc).join('|')})(?![\\p{L}-])`, 'u'),
    });
  }
}
const provinceRes = Object.entries(PROVINCE_WORDS).map(([p, words]) => ({ province: p, re: new RegExp(`(^|[^\\p{L}-])(${words.map(esc).join('|')})(?![\\p{L}-])`, 'u') }));

function regionsFor(article) {
  const text = `${article.title} ${article.description}`;
  let path = '';
  try { path = new URL(article.link).pathname.toLowerCase(); } catch {}
  const places = new Set(), provinces = new Set();
  for (const p of placeIndex) {
    const inPath = path.includes(`/${p.slug}/`) || path.includes(`/regio/${p.slug}`);
    if (inPath || (p.re && p.re.test(text))) { places.add(p.place); provinces.add(p.province); }
  }
  for (const pr of provinceRes) if (pr.re.test(text)) provinces.add(pr.province);
  // "Antwerp" (club) en "Genk"/"Anderlecht" zijn ook clubs; dat is oké als regio.
  return { places: [...places], provinces: [...provinces] };
}

function categoryFor(article) {
  let path = '';
  try { path = new URL(article.link).pathname.toLowerCase(); } catch {}
  const feedCats = article.feedCategories.map(c => slug(c));
  const scores = {};
  for (const c of CATEGORIES) {
    let s = 0;
    for (const p of c.path) {
      if (path.includes(`/${p}/`) || path.startsWith(`/${p}`)) s += 5;
      if (feedCats.some(fc => fc === p || fc.startsWith(p))) s += 6;
    }
    const text = `${article.title} ${article.description}`;
    for (const w of c.words) {
      const re = new RegExp(`(^|[^\\p{L}])${esc(w)}(?![\\p{L}])`, /[A-Z]/.test(w) ? 'u' : 'iu');
      if (re.test(text)) s += /[A-Z]/.test(w) ? 2 : 1;
    }
    if (s) scores[c.id] = s;
  }
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= 2 ? best[0] : 'binnenland';
}

function tag(article) {
  const r = regionsFor(article);
  return { ...article, category: categoryFor(article), places: r.places, provinces: r.provinces };
}

module.exports = { tag, CATEGORIES: CATEGORIES.map(({ id, name }) => ({ id, name })), REGIONS };
