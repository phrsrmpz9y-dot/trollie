/* Trollie: vapes, nicotine pouches, snus and tobacco. These get a risk level, never a food score.
   Sources: NHS, ASH, Cancer Research UK, IARC, GOV.UK, MHRA. Checked December 2026. */
(function (G) {
'use strict';

/* g is the colour: 0 green to 4 oxblood */
const LEVELS = { low: { g: 1, v: 'Low risk' }, mod: { g: 2, v: 'Moderate risk' }, high: { g: 3, v: 'High risk' }, max: { g: 4, v: 'Very high risk' } };
const TOBACCO_LAW = "Over-18s only until 31 December 2026. From 1 January 2027 it can't be sold to anyone born on or after 1 January 2009.";

const TYPES = {
  cigarettes: {
    name: 'Cigarettes', level: 'max', tobacco: true, unit: 'mg',
    sub: 'The most harmful way to take nicotine, because the tobacco is burned.',
    how: 'Tobacco leaf is cured, blended and shredded, often with sugars and moisture-keeping agents added, then rolled in paper. Most filters are cellulose acetate, a plastic.',
    effects: 'The smoke carries thousands of chemicals, dozens of which cause cancer. Smoking causes at least 15 types of cancer, plus heart disease, stroke and lung disease. The evidence is as strong as it gets.',
    law: TOBACCO_LAW, typical: ['Tobacco', 'Sugars', 'Humectants', 'Paper and filter']
  },
  smoking: {
    name: 'Smoking tobacco', level: 'max', tobacco: true, unit: 'mg',
    sub: "Rolling tobacco, cigars, pipe and shisha all burn or char tobacco. None is a safer way to smoke.",
    how: 'Tobacco leaf is cured, cut and kept moist with humectants. Shisha tobacco is also soaked in syrup or molasses and flavourings.',
    effects: 'Much the same harms as cigarettes: cancer, heart disease and lung disease. Rolling your own is no safer, and shisha adds carbon monoxide from the charcoal.',
    law: TOBACCO_LAW, typical: ['Tobacco', 'Humectants', 'Sugars']
  },
  heated: {
    name: 'Heated tobacco', level: 'high', tobacco: true, unit: 'mg',
    sub: "Heated rather than burned, but it's still tobacco, and independent long-term evidence is thin.",
    how: 'Tobacco is ground, mixed with glycerine and pressed into short sticks, which a device heats without setting them alight.',
    effects: 'Contains many of the same chemicals as cigarette smoke, including ones that cause cancer. Much of the research suggesting it is less harmful was paid for by tobacco companies.',
    law: TOBACCO_LAW, typical: ['Tobacco', 'Glycerine', 'Flavourings']
  },
  snus: {
    name: 'Snus', level: 'high', tobacco: true, unit: 'mg', banned: true,
    sub: 'Real snus contains tobacco. Likely less harmful than smoking, but not safe.',
    how: 'Ground tobacco is heat-treated, mixed with water, salt and an alkali that helps nicotine absorb, then packed into small pouches.',
    effects: "Highly addictive and can make gums recede. The World Health Organization's cancer agency classes smokeless tobacco as a cause of cancer. Swedish studies suggest snus is much less harmful than smoking.",
    law: "Selling snus has been banned in the UK since 1992. If it's on a shop shelf here, it's either illegal or actually a tobacco-free nicotine pouch.", typical: ['Tobacco', 'Salt', 'Acidity regulators', 'Flavourings']
  },
  smokeless: {
    name: 'Chewing tobacco or snuff', level: 'high', tobacco: true, unit: 'mg',
    sub: 'No smoke, but tobacco held in the mouth or nose still causes harm.',
    how: 'Tobacco leaf is cured and shredded or ground. Some kinds are mixed with slaked lime, areca nut, sweeteners or spices.',
    effects: 'Linked to cancers of the mouth, throat and pancreas. Products containing areca nut are especially strongly linked to mouth cancer.',
    law: TOBACCO_LAW, typical: ['Tobacco', 'Flavourings', 'Sweeteners']
  },
  vape: {
    name: 'Vape', level: 'mod', unit: 'mg/ml',
    sub: "Less harmful than smoking, but not harmless. If you don't smoke, there's no health reason to start.",
    how: 'Nicotine, usually extracted from tobacco leaf, is mixed with propylene glycol, vegetable glycerine and flavourings. Many use nicotine salts, made by adding an acid so strong liquid feels smoother.',
    effects: 'Can cause coughing, a dry mouth, throat irritation, headaches and feeling sick, and nicotine is addictive. Exposes you to far fewer toxins than smoking. Long-term effects are not known yet.',
    law: "Over-18s only. Nicotine vapes must be registered with the MHRA, hold no more than 20 mg/ml of nicotine and have a tank of 2 ml or less. Single-use vapes have been banned from sale since June 2025.", typical: ['Nicotine', 'Propylene glycol', 'Vegetable glycerine', 'Flavourings']
  },
  pouch: {
    name: 'Nicotine pouch', level: 'mod', unit: 'mg per pouch',
    sub: "Tobacco-free, so not real snus. Likely less harmful than smoking, but addictive and not well studied.",
    how: 'Nicotine is mixed with plant fibre, salt, sweeteners, flavourings and an alkali that helps it absorb through the gum, then sealed in a small fleece pouch.',
    effects: 'Can cause feeling sick, dizziness, headaches and sore gums, especially in strong ones. Long-term effects on the mouth and heart are not well studied, and much of the research is industry-funded.',
    law: 'Over-18s only since 29 October 2026. There is currently no UK limit on how strong they can be.', typical: ['Nicotine', 'Plant fibre', 'Acidity regulators', 'Sweeteners', 'Flavourings']
  },
  nrt: {
    name: 'Stop-smoking medicine', level: 'low', unit: 'mg',
    sub: 'A licensed medicine, such as patches, gum or lozenges, made to help people stop smoking.',
    how: 'Made to medicine standards, with a measured dose of nicotine released slowly through the skin, mouth or nose.',
    effects: 'Can cause skin or mouth irritation, hiccups or trouble sleeping. Follow the leaflet, and check with a pharmacist if you are pregnant or have a heart condition.',
    law: 'A licensed medicine sold in pharmacies and shops.', typical: ['Nicotine']
  }
};
const ORDER = ['vape', 'pouch', 'snus', 'cigarettes', 'smoking', 'heated', 'smokeless', 'nrt'];

/* [pattern, title, what, how, effects, concern 0-3] */
const PARTS = [
  ['nicotine', 'Nicotine', 'The addictive part. It acts on the brain within seconds when inhaled and within minutes through the gum.', 'Usually extracted from tobacco leaf; some is made synthetically.', "Raises heart rate and blood pressure, and is highly addictive. It isn't what causes smoking-related cancer. Swallowing e-liquid or pouches can poison children and pets.", 2],
  ['tobacco', 'Tobacco', 'Cured leaf of the tobacco plant, and a natural source of nicotine.', 'Leaves are dried and aged for weeks or months, which also forms tobacco-specific nitrosamines.', 'Those nitrosamines cause cancer. Burning the leaf creates thousands more chemicals.', 3],
  ['propylene glycol|\\bpg\\b', 'Propylene glycol', 'A thin, clear liquid that carries flavour and gives a throat hit.', 'Made from petroleum-derived propylene.', 'Approved for use in food, but breathing it in is less studied. Can irritate the throat.', 1],
  ['glycerin|glycerol|\\bvg\\b', 'Vegetable glycerine', 'A thick, slightly sweet liquid that makes the cloud or keeps tobacco moist.', 'Made by splitting plant oils such as palm or soya.', 'Harmless to eat. Overheating it can create irritants such as acrolein.', 1],
  ['menthol', 'Menthol', 'A cooling compound that masks harshness.', 'Extracted from mint oil or made synthetically.', 'Makes nicotine easier to take in deeply. Banned in UK cigarettes since 2020.', 2],
  ['cooling agent|ws-?23|ws-?3\\b', 'Cooling agent', 'A synthetic chemical that feels icy without tasting of mint.', 'Made synthetically.', 'Little research on breathing it in.', 2],
  ['benzoic acid|salicylic acid|levulinic acid', 'Nicotine salt acid', 'Turns nicotine into a salt, which feels smoother at high strength.', 'Made synthetically.', 'Makes strong nicotine easier to inhale.', 2],
  ['flavou?r|aroma', 'Flavourings', 'A blend of compounds, often not listed one by one.', 'Made by flavour companies from natural or synthetic sources.', 'Tested for eating, not for breathing in. Diacetyl is banned in UK nicotine vapes.', 2],
  ['sucralose|acesulfame|aspartame|saccharin|sweetener|xylitol|maltitol', 'Sweeteners', 'Cover the bitterness of nicotine.', 'Mostly made synthetically.', 'Debated long-term effects when eaten. Heated sucralose can break down into irritants.', 1],
  ['cellulose|plant fib|filler|stabili[sz]er|maltodextrin', 'Plant fibre', 'The white filler that gives a pouch its bulk.', 'Purified from wood pulp or other plants.', 'Low concern.', 0],
  ['sodium (hydrogen )?(bi)?carbonate|acidity regulator|ph adjuster|e ?50\\d', 'Acidity regulators', 'Make the mix alkaline.', 'Simple mineral salts.', 'Help more nicotine pass through the gum, and can sting.', 1],
  ['humectant', 'Humectants', 'Keep tobacco moist.', 'Usually glycerine or propylene glycol.', 'Create irritants such as acrolein when burned.', 1],
  ['sugar|molasses|honey|syrup', 'Sugars', 'Make smoke taste milder.', 'Added to the leaf as a syrup.', 'Burning sugar creates acetaldehyde, which is thought to add to addiction.', 2],
  ['paper and filter', 'Paper and filter', 'The wrapper and tip.', 'The paper is wood or flax pulp. Most filters are cellulose acetate, a plastic.', 'Filters do not make cigarettes safer, and they litter microplastics.', 1],
  ['\\bsalt\\b|sodium chloride', 'Salt', 'Adds taste and draws out moisture.', 'Mined or evaporated from seawater.', 'Can sting sore gums.', 0],
  ['vitamin e acetate|tocopheryl acetate', 'Vitamin E acetate', 'An oil sometimes used to thin illicit vapes.', 'Made synthetically.', 'Strongly linked to the severe lung injuries seen in the US in 2019. It should never be in a vape.', 3]
].map(e => ({ rx: new RegExp(e[0], 'i'), title: e[1], what: e[2], how: e[3], effects: e[4], tier: e[5] }));
const part = text => PARTS.find(e => e.rx.test(text)) || null;

/* ---------- working out what it is ---------- */
const CATS = [
  [/nicotine-(pouch|sachet)/, 'pouch'], [/snus/, 'snus'], [/^en:(electronic-cigarette|e-cigarette|e-?liquid|vape|vaping)/, 'vape'],
  [/heated-tobacco|heat-not-burn/, 'heated'], [/(chewing|smokeless)-tobacco|snuff/, 'smokeless'], [/nicotine-(gum|patch|lozenge|replacement)/, 'nrt'],
  [/^en:(rolling-tobacco|cigars?$|cigarillos?|pipe-tobacco|shisha|hookah)/, 'smoking'], [/^en:cigarettes?$/, 'cigarettes'], [/^en:tobacco/, 'smoking']
];
const CLEAR = [ // safe to trust even in the food database
  [/nicotine (pouch|sachet)|\b(nordic spirit|zyn|velo)\b.*\b(mg|pouch|slim|mini|nicotine)\b/i, 'pouch'], [/\bsnus\b/i, 'snus'],
  [/\be-?liquid\b|\bvap(e|es|ing)\b|e-cigarette|electronic cigarette|\bnic(otine)? salts?\b/i, 'vape'],
  [/rolling tobacco|pipe tobacco|shisha tobacco|\bcigarillos?\b/i, 'smoking'], [/chewing tobacco|\bgutk(h)?a\b/i, 'smokeless'],
  [/nicotine (gum|patch|lozenge|inhal|mouth ?spray)|\b(nicorette|niquitin|nicotinell)\b/i, 'nrt']
];
const BRANDS = [ // only in the general products database, where a brand can't be a biscuit
  [/\b(zyn|velo|nordic spirit|killa|pablo|helwit|fumi|ubbs|siberia)\b/i, 'pouch'],
  [/\b(elf ?bar|elfliq|lost mary|vuse|juul|ske crystal|crystal bar|hayati|ivg|geek ?bar|vaporesso|voopoo|innokin|veev)\b/i, 'vape'],
  [/\b(heets|terea|iqos|glo neo|levia)\b/i, 'heated'],
  [/\b(amber leaf|golden virginia|cutters choice|al fakher)\b/i, 'smoking'],
  [/\b(marlboro|benson (&|and) hedges|lambert (&|and) butler|silk cut|lucky strike|rothmans|pall mall|john player)\b|\bcigarettes?\b/i, 'cigarettes']
];
/* raw database product -> type, or '' when it isn't a nicotine product */
function classify(p, general) {
  const cats = p.categories_hierarchy || p.categories_tags || [];
  const text = [p.product_name_en, p.product_name, p.generic_name_en, p.generic_name, p.brands].filter(Boolean).join(' ');
  for (const [rx, t] of CATS) if (cats.some(c => /^\w\w:/.test(c) && rx.test(c))) return t;
  const eaten = p.nutriments && (p.nutriments['energy-kcal_100g'] > 0 || p.nutriments['sugars_100g'] > 0);
  if (!eaten) for (const [rx, t] of CLEAR) if (rx.test(text)) return t;
  if (general) for (const [rx, t] of BRANDS) if (rx.test(text)) return t;
  return '';
}
const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) && x >= 0 ? x : null; };
/* pull a strength out of a name like "Blue Razz 20mg" or "2% nicotine" */
function readStrength(text, type) {
  let m = /(\d+(?:[.,]\d+)?)\s*mg/i.exec(text);
  if (m) return n(m[1]);
  if (type === 'vape' && (m = /(\d(?:[.,]\d+)?)\s*%/.exec(text))) return Math.round(n(m[1]) * 100) / 10;
  if (type === 'vape' && /nicotine[- ]free|zero nicotine|no nicotine/i.test(text)) return 0;
  return null;
}
/* P is a normalised product; d holds whatever is known about it */
function make(P, type, d) {
  d = d || {};
  const t = TYPES[type] ? type : 'vape';
  const text = P.name + ' ' + P.qty;
  let mg = n(d.mg); if (mg == null) mg = readStrength(text, t);
  let ml = n(d.ml); if (ml == null && t === 'vape') { const m = /(\d+(?:[.,]\d+)?)\s*ml\b/i.exec(text.replace(/mg\s*\/\s*ml/ig, '')); ml = m ? n(m[1]) : null; }
  P.nic = { type: t, mg, perGram: !!d.perGram, ml, tank: n(d.tank), count: n(d.count), flavour: String(d.flavour || '').slice(0, 60), disposable: d.disposable === true };
  return P;
}
const fmt = v => String(Math.round(v * 10) / 10);

/* what the result screen shows */
function assess(P) {
  const N = P.nic, T = TYPES[N.type], lines = [], caps = [], notes = [];
  let lv = LEVELS[T.level], sub = T.sub;
  lines.push(['Type', T.name]);
  const none = N.type === 'vape' && N.mg === 0;
  if (none) sub = 'No nicotine, so not addictive in the same way, but you are still breathing in heated flavourings.';
  if (N.mg != null && !T.banned || N.mg > 0) {
    const unit = N.perGram ? 'mg/g' : T.unit;
    const over = N.type === 'vape' && N.mg > 20;
    const strong = N.type === 'pouch' && !N.perGram ? (N.mg > 12 ? 2 : N.mg > 6 ? 1 : 0) : 0;
    lines.push(['Nicotine', none ? 'None' : fmt(N.mg) + ' ' + unit, over || strong === 2]);
    if (over) { caps.push(['Over the UK limit', 'bad']); notes.push('The UK limit for e-liquid is 20 mg/ml, so this is not legal to sell here.'); }
    if (strong) { caps.push([strong === 2 ? 'Very strong' : 'Strong', strong === 2 ? 'bad' : 'warn']); }
    if (N.type === 'vape' && !none && N.ml) lines.push(['Nicotine in total', fmt(N.mg * N.ml) + ' mg']);
    if (N.type === 'pouch' && !N.perGram && N.count) lines.push(['Nicotine in the tin', fmt(N.mg * N.count) + ' mg']);
  } else if (N.type === 'vape' || N.type === 'pouch') lines.push(['Nicotine', 'Not known']);
  if (N.ml) lines.push(['Liquid', fmt(N.ml) + ' ml']);
  if (N.tank > 2) { caps.push(['Tank over 2 ml', 'bad']); notes.push('UK rules cap vape tanks at 2 ml.'); }
  if (N.count) lines.push(['In the pack', fmt(N.count)]);
  if (N.flavour) lines.push(['Flavour', N.flavour]);
  lines.push(['Tobacco', T.tobacco ? 'Yes' : 'No', T.tobacco]);
  if (N.disposable && N.type === 'vape') { caps.push(['Single-use: banned from sale', 'bad']); notes.push('Single-use vapes have been banned from sale in the UK since June 2025.'); }
  if (T.banned) caps.push(['Illegal to sell in the UK', 'bad']);
  if (!none && N.type !== 'nrt') caps.push(['Addictive', 'warn']);
  if (N.type === 'vape' && (N.mg > 20 || N.tank > 2)) { lv = LEVELS.high; sub = "Breaks UK limits, so it can't have been registered here. There's no knowing what's really in it."; }
  return { T, lv, sub, lines, caps, notes };
}

G.NIC = { TYPES, ORDER, PARTS, part, classify, make, assess, readStrength };
})(typeof window !== 'undefined' ? window : globalThis);
