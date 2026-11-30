const assert = require('assert');
const { cluster } = require('../lib/cluster');
const { tag } = require('../lib/tags');
const mk = (id, source, title, description = '', h = 1) => tag({ id, source, title, description, link: `https://x.be/${id}`, image: '', date: Date.now() - h * 3600e3, feedCategories: [] });
const arts = [
  mk('a', 'vrt', 'Treinstaking legt verkeer plat: zo raak je vandaag op je werk', 'Spoorbonden staken bij NMBS en Infrabel.'),
  mk('b', 'hln', 'Spoorstaking: amper treinen in heel het land', 'NMBS rijdt alternatieve dienstregeling door staking van spoorbonden.'),
  mk('c', 'nb', 'Staking bij NMBS: dit moet je weten', 'Infrabel en NMBS verwachten zware hinder door spoorbonden.'),
  mk('d', 'ds', 'Regering-De Wever bereikt begrotingsakkoord', 'Na een lange nacht onderhandelen in de Wetstraat.'),
  mk('e', 'dm', 'Begrotingsakkoord De Wever: dit zit erin', 'De regering-De Wever raakte het eens na een lange nacht.'),
  mk('f', 'hln', 'Club Brugge wint van Anderlecht in topper', 'Club Brugge klopt Anderlecht.'),
  mk('g', 'gva', 'Brand in Mechelen: twintig bewoners geëvacueerd', 'In de Mechelse binnenstad.'),
];
const cs = cluster(arts);
for (const c of cs) console.log(c.items.join(','), c.category);
const { features, similarity } = require('../lib/cluster');
const F = Object.fromEntries(arts.map(a => [a.id, features(a)]));
for (const [x, y] of [['a','b'],['a','c'],['b','c'],['d','e'],['a','f'],['a','d'],['f','g'],['b','g']]) console.log(x, y, similarity(F[x], F[y]).toFixed(2));
const of = id => cs.find(c => c.items.includes(id)).items;
assert.ok(of('a').includes('b') || of('a').includes('c'), 'staking moet clusteren');
assert.ok(of('d').includes('e'), 'begroting moet clusteren');
assert.ok(!of('f').includes('a'), 'voetbal niet bij staking');
assert.deepStrictEqual(arts[6].places, ['Mechelen']);
assert.strictEqual(arts[5].category, 'sport');
console.log('ok');
