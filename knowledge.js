/* Trollie: built-in food knowledge and scoring.
   Tiers: 0 harmless, 1 low concern, 2 moderate, 3 high concern. */
(function (G) {
'use strict';

const WHY = {
  sc: "Southampton colour: UK packs must warn it may affect children's activity and attention.",
  em: "Emulsifier: studies link some emulsifiers to gut microbiome disruption and inflammation.",
  sw: "Artificial sweetener: long-term effects on appetite and gut bacteria are still debated.",
  dye: "Synthetic dye with no nutritional purpose.",
  ph: "Added phosphate: high intakes are linked to heart and kidney strain.",
  fe: "Flavour enhancer: makes food more moreish; a classic sign of ultra-processing.",
  th: "Plant-based thickener, low risk.",
  nat: "Natural or harmless at food levels.",
  pr: "Preservative: generally tolerated, but a sign of a long shelf life.",
  st: "Starch chemically modified for texture; considered safe.",
  par: "Paraben preservative: some parabens show hormone-like activity.",
  al: "Contains aluminium, which builds up in the body; intake limits are often exceeded in children.",
  sa: "Sugar alcohol: can cause bloating and a laxative effect in larger amounts.",
  ox: "Synthetic antioxidant; evidence on safety is mixed.",
  ce: "Cellulose-based thickener or filler; low concern.",
  lo: "Low concern at normal levels."
};

// code|tier|names (slash separated)|why key or text ('same' repeats the line above)
const RAW = `E100|0|curcumin|nat
E101|0|riboflavin|nat
E102|3|tartrazine|sc
E104|3|quinoline yellow|sc
E110|3|sunset yellow|sc
E120|1|carmine/cochineal/carminic acid|Red colour made from crushed cochineal insects; can trigger allergies.
E122|3|carmoisine/azorubine|sc
E123|3|amaranth|Synthetic red dye banned in the US.
E124|3|ponceau 4r|sc
E127|3|erythrosine|Synthetic red that the US FDA moved to ban from food in 2025.
E129|3|allura red|sc
E131|2|patent blue|dye
E132|2|indigo carmine|dye
E133|2|brilliant blue|dye
E140|0|chlorophyll|nat
E141|0|copper chlorophyllin/copper complexes of chlorophyll|nat
E142|2|green s|dye
E150a|0|plain caramel|nat
E150b|1|caustic sulphite caramel|Caramel colour made with sulphites.
E150c|2|ammonia caramel|Ammonia caramel colour; can contain the by-product 4-MEI, a possible carcinogen.
E150d|2|sulphite ammonia caramel|same
E151|2|brilliant black|dye
E153|1|vegetable carbon|Black colour made from charred plant material.
E155|2|brown ht|dye
E160a|0|beta-carotene/carotenes/mixed carotenes|nat
E160b|1|annatto/bixin/norbixin|Natural colour from achiote seeds; can trigger allergic reactions.
E160c|0|paprika extract|nat
E160d|0|lycopene|nat
E161b|0|lutein|nat
E162|0|beetroot red|nat
E163|0|anthocyanins|nat
E170|0|calcium carbonate|nat
E171|3|titanium dioxide|Whitener banned from food in the EU since 2022 over DNA-damage concerns; still allowed in the UK.
E172|0|iron oxides|nat
E173|2|aluminium|al
E200|1|sorbic acid|pr
E202|1|potassium sorbate|pr
E203|1|calcium sorbate|pr
E210|2|benzoic acid|Preservative that can form benzene alongside vitamin C; may worsen hyperactivity.
E211|2|sodium benzoate|same
E212|2|potassium benzoate|same
E213|2|calcium benzoate|same
E214|2|ethyl p-hydroxybenzoate|par
E215|2|sodium ethyl p-hydroxybenzoate|par
E218|2|methyl p-hydroxybenzoate|par
E219|2|sodium methyl p-hydroxybenzoate|par
E220|2|sulphur dioxide|Sulphite: can trigger asthma and reactions in sensitive people.
E221|2|sodium sulphite|same
E222|2|sodium bisulphite|same
E223|2|sodium metabisulphite|same
E224|2|potassium metabisulphite|same
E226|2|calcium sulphite|same
E228|2|potassium bisulphite|same
E234|1|nisin|Natural antimicrobial made by fermentation.
E235|1|natamycin|Antifungal used on cheese and sausage skins.
E239|2|hexamethylene tetramine|Preservative that releases formaldehyde; only allowed in a few cheeses.
E249|3|potassium nitrite|Curing salt that forms nitrosamines, linked to bowel cancer in processed meat.
E250|3|sodium nitrite|same
E251|3|sodium nitrate|same
E252|3|potassium nitrate|same
E260|0|acetic acid|nat
E261|0|potassium acetate|nat
E262|0|sodium acetate/sodium acetates/sodium diacetate|nat
E263|0|calcium acetate|nat
E270|0|lactic acid|nat
E280|1|propionic acid|pr
E281|1|sodium propionate|pr
E282|1|calcium propionate|Bread preservative; some reports link it to irritability in children.
E290|0|carbon dioxide|nat
E296|0|malic acid|nat
E297|0|fumaric acid|nat
E300|0|ascorbic acid|nat
E301|0|sodium ascorbate|nat
E302|0|calcium ascorbate|nat
E304|0|ascorbyl palmitate|nat
E306|0|tocopherol/tocopherols/tocopherol-rich extract|nat
E307|0|alpha-tocopherol|nat
E310|2|propyl gallate|ox
E319|2|tbhq/tertiary-butylhydroquinone|ox
E320|3|butylated hydroxyanisole/bha|Synthetic antioxidant classed as a possible carcinogen (IARC 2B).
E321|2|butylated hydroxytoluene/bht|ox
E322|0|lecithin/lecithins|Usually a by-product of soya or sunflower oil refining; harmless.
E325|0|sodium lactate|nat
E326|0|potassium lactate|nat
E327|0|calcium lactate|nat
E330|0|citric acid|nat
E331|0|sodium citrate/sodium citrates|nat
E332|0|potassium citrate/potassium citrates|nat
E333|0|calcium citrate/calcium citrates|nat
E334|0|tartaric acid|nat
E335|0|sodium tartrate|nat
E336|0|potassium tartrate/cream of tartar|nat
E338|2|phosphoric acid|Cola acid linked to lower bone density and tooth erosion at high intakes.
E339|2|sodium phosphate/sodium phosphates|ph
E340|2|potassium phosphate/potassium phosphates|ph
E341|1|calcium phosphate/calcium phosphates|Phosphate salt mostly used as a mineral or anti-caking agent.
E343|2|magnesium phosphate|ph
E385|2|calcium disodium edta/edta|Synthetic preservative that binds minerals.
E392|0|rosemary extract/extract of rosemary|nat
E400|0|alginic acid|th
E401|0|sodium alginate|th
E404|0|calcium alginate|th
E405|1|propylene glycol alginate|lo
E406|0|agar|th
E407|2|carrageenan|Seaweed thickener linked to gut inflammation in animal studies.
E407a|2|processed eucheuma seaweed|same
E410|0|locust bean gum/carob gum|th
E412|0|guar gum|th
E413|0|tragacanth|th
E414|0|gum arabic/acacia gum|th
E415|0|xanthan gum|Made by fermenting sugar with bacteria; harmless.
E417|0|tara gum|th
E418|0|gellan gum|th
E420|1|sorbitol|sa
E421|1|mannitol|sa
E422|0|glycerol/glycerine/glycerin|nat
E425|1|konjac|Fibre thickener; konjac jelly sweets have been a choking risk.
E432|2|polysorbate 20|em
E433|2|polysorbate 80|em
E435|2|polysorbate 60|em
E436|2|polysorbate 65|em
E440|0|pectin/pectins|th
E442|1|ammonium phosphatides|lo
E450|2|diphosphates/disodium diphosphate|ph
E451|2|triphosphates|ph
E452|2|polyphosphates|ph
E460|1|cellulose|ce
E461|1|methyl cellulose|ce
E463|1|hydroxypropyl cellulose|ce
E464|1|hydroxypropyl methyl cellulose|ce
E466|2|carboxymethyl cellulose/cellulose gum|em
E470a|1|sodium, potassium and calcium salts of fatty acids|lo
E471|2|mono- and diglycerides/mono and diglycerides/mono - and diglycerides|em
E472a|1|acetic acid esters of mono|lo
E472b|1|lactic acid esters of mono|lo
E472c|1|citric acid esters of mono|lo
E472e|2|datem/mono- and diacetyl tartaric acid esters|em
E473|1|sucrose esters of fatty acids|lo
E475|1|polyglycerol esters of fatty acids|lo
E476|2|polyglycerol polyricinoleate/pgpr|em
E477|1|propane-1,2-diol esters|lo
E481|2|sodium stearoyl-2-lactylate/sodium stearoyl lactylate|em
E482|1|calcium stearoyl-2-lactylate|lo
E491|1|sorbitan monostearate|lo
E492|1|sorbitan tristearate|lo
E500|0|sodium bicarbonate/sodium carbonates/sodium hydrogen carbonate|nat
E501|0|potassium carbonates|nat
E503|0|ammonium carbonates/ammonium bicarbonate/ammonium hydrogen carbonate|nat
E504|0|magnesium carbonate|nat
E507|0|hydrochloric acid|nat
E508|0|potassium chloride|nat
E509|0|calcium chloride|nat
E511|0|magnesium chloride|nat
E516|0|calcium sulphate|nat
E520|2|aluminium sulphate|al
E524|0|sodium hydroxide|nat
E541|2|sodium aluminium phosphate|al
E551|1|silicon dioxide/silica|Anti-caking agent; nano-sized forms are under review.
E552|1|calcium silicate|lo
E553b|1|talc|lo
E554|2|sodium aluminium silicate|al
E555|2|potassium aluminium silicate|al
E556|2|calcium aluminium silicate|al
E559|2|aluminium silicate/kaolin|al
E570|0|fatty acids/stearic acid|nat
E575|0|glucono-delta-lactone|nat
E578|0|calcium gluconate|nat
E620|1|glutamic acid|fe
E621|1|monosodium glutamate/msg|fe
E622|1|monopotassium glutamate|fe
E627|1|disodium guanylate|fe
E631|1|disodium inosinate|fe
E635|1|disodium 5'-ribonucleotides/disodium ribonucleotides/ribonucleotides|fe
E640|0|glycine|nat
E900|1|dimethylpolysiloxane/dimethicone|Silicone anti-foaming agent used in frying oil.
E901|0|beeswax|nat
E903|0|carnauba wax|nat
E904|0|shellac|Glaze made from a resin secreted by lac insects; not vegan.
E905|1|microcrystalline wax/paraffin|Petroleum-derived wax coating.
E920|1|l-cysteine|Dough softener often made from duck feathers or pig bristles; synthetic versions exist.
E927b|1|carbamide|lo
E938|0|argon|nat
E941|0|nitrogen|nat
E942|0|nitrous oxide|nat
E948|0|oxygen|nat
E950|2|acesulfame k/acesulfame potassium/acesulfame|sw
E951|2|aspartame|Sweetener classed 'possibly carcinogenic' by the WHO's cancer agency in 2023.
E952|2|cyclamate/cyclamic acid|Sweetener banned in the US since 1970.
E953|1|isomalt|sa
E954|2|saccharin|sw
E955|2|sucralose|Sweetener; studies suggest it can alter gut bacteria and breaks down when baked.
E957|1|thaumatin|Protein sweetener from a West African fruit.
E959|1|neohesperidine dc|sw
E960|1|steviol glycosides/stevia|Plant-derived sweetener, low concern.
E961|2|neotame|sw
E962|2|aspartame-acesulfame salt|sw
E965|1|maltitol|sa
E966|1|lactitol|sa
E967|1|xylitol|Sugar alcohol; laxative in larger amounts and toxic to dogs.
E968|2|erythritol|Sweetener a 2023 study linked to higher blood-clotting risk.
E969|2|advantame|sw
E999|1|quillaia extract|lo
E1103|0|invertase|nat
E1200|1|polydextrose|Synthetic fibre bulking agent; laxative in larger amounts.
E1404|1|oxidised starch|st
E1410|1|monostarch phosphate|st
E1412|1|distarch phosphate|st
E1413|1|phosphated distarch phosphate|st
E1414|1|acetylated distarch phosphate|st
E1420|1|acetylated starch|st
E1422|1|acetylated distarch adipate|st
E1440|1|hydroxypropyl starch|st
E1442|1|hydroxypropyl distarch phosphate|st
E1450|1|starch sodium octenyl succinate|st
E1505|1|triethyl citrate|lo
E1518|1|glyceryl triacetate/triacetin|lo
E1520|1|propylene glycol|Solvent used to carry flavourings.`;

const ADD = {}, ALIASES = [];
let lastWhy = '';
const rxEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const line of RAW.split('\n')) {
  const [code, tier, names, w] = line.split('|');
  const why = w === 'same' ? lastWhy : (WHY[w] || w);
  lastWhy = why;
  const list = names.split('/');
  ADD[code] = { code, tier: +tier, name: list[0], why };
  for (const n of list) if (n.length > 3) ALIASES.push([n, code, new RegExp('(^|[^a-z])' + rxEsc(n) + '(?![a-z])', 'i')]);
}
ALIASES.sort((a, b) => b[0].length - a[0].length);
const SWEET = new Set(['E420','E421','E950','E951','E952','E953','E954','E955','E957','E959','E960','E961','E962','E965','E966','E967','E968','E969']);

/* Ingredients that are made in an unusual way or worth knowing about.
   [pattern, title, tier, how it's made, concern, kind] */
const SEEDS = '(?:rapeseed|canola|colza|sunflower|soya|soy|soybean|corn|maize|cottonseed|safflower|grape ?seed|rice bran|groundnut|peanut)';
const SEED_WORD = new RegExp('\\b' + SEEDS + '\\b', 'i');
const SEED_DIRECT = new RegExp('\\b' + SEEDS + '(?: ?(?:seeds?|beans?|kernel|germ))? (?:oils?|fats?)\\b', 'i');
const OTHER_OIL = /\b(palm|coconut|olive|shea|cocoa|avocado|sal|illipe|mango kernel)\b/i;
/* "sunflower oil", "vegetable oils (rapeseed, palm)", or a "vegetable oil" that doesn't say which (nearly always a seed oil) */
function hasSeedOil(t) {
  if (SEED_DIRECT.test(t)) return true;
  for (const m of t.matchAll(/\b(?:oils?|fats?|margarine)\b[^(\[,;]{0,30}[(\[]([^)\]]*)/gi)) if (SEED_WORD.test(m[1])) return true;
  for (const m of t.matchAll(/\b(?:vegetable (?:oils?|fats?)|margarine)\b([^,;]{0,60})/gi)) if (SEED_WORD.test(m[1]) || !OTHER_OIL.test(m[1] + ' ' + t.slice(Math.max(0, m.index - 14), m.index))) return true;
  return false;
}
const SEED_TAG = /^en:(rapeseed|canola|colza|sunflower|soya|soy|soya-bean|soybean|corn|maize|cottonseed|cotton-seed|safflower|grape-?seed|rice-bran|groundnut|peanut)(-seed|-kernel|-germ)?-oils?$/;

const LIB = [
  ['mechanically (separated|recovered)', 'Mechanically separated meat', 3, 'Leftover carcasses are pushed through a sieve under high pressure to strip off the remaining meat as a paste.', 'Lower-quality meat with more fat and fine bone fragments; a hallmark of the cheapest processed meat.', 'upf'],
  ['partially hydrogenated|hydrogenated', 'Hydrogenated fat', 3, 'Liquid oil is heated with hydrogen gas and a nickel catalyst until it turns solid.', 'Partial hydrogenation creates trans fats, which are strongly linked to heart disease.', 'upf'],
  ['interesterified', 'Interesterified fat', 2, 'Fats are rearranged with chemicals or enzymes to change how they melt, as a replacement for hydrogenated fat.', 'Long-term health effects have not been well studied.', 'upf'],
  ['smoke flavou?r(ing)?s?|liquid smoke', 'Smoke flavouring', 3, 'Smoke from burning wood is condensed, purified and turned into a liquid or powder.', 'The EU is phasing several out after its food safety authority could not rule out that they damage DNA.', 'upf'],
  ['flavourings?|flavorings?|natural flavou?rs?|flavou?r extract', 'Flavourings', 1, 'Made by flavour companies from natural or synthetic sources; one "flavouring" can be a blend of dozens of compounds.', 'Designed to make food more moreish. "Natural" only describes where the compounds came from.', 'upf'],
  ['glucose[- ]fructose syrup|fructose[- ]glucose syrup|high[- ]fructose corn syrup|isoglucose', 'Glucose-fructose syrup', 2, 'Corn or wheat starch is broken down with enzymes into glucose, then part of it is converted into fructose.', 'Cheap liquid sugar; high intakes are linked to fatty liver and weight gain.', 'upf'],
  ['maltodextrin', 'Maltodextrin', 2, 'Starch is cooked with acids or enzymes into a fine, quick-dissolving powder.', 'Raises blood sugar faster than table sugar; mainly used as a cheap filler.', 'upf'],
  ['modified (maize |potato |tapioca |corn |wheat |rice )?(starch|cornflour|cornstarch)', 'Modified starch', 1, 'Starch is treated with heat, acids, enzymes or chemicals so it thickens and holds up in processing.', 'Considered safe, but a sign of industrial processing.', 'upf'],
  ['protein isolate|(soya|soy|pea|milk|whey|wheat|rice) protein( concentrate)?|milk protein concentrate|textured (vegetable|soya|soy) protein', 'Protein isolate', 1, 'Protein is separated out with water, acid or alkali washes and dried. Soya is often defatted with the solvent hexane first.', 'Low concern, but a marker of ultra-processed food.', 'upf'],
  ['hydrolysed (vegetable |soya |soy |wheat |maize )?protein', 'Hydrolysed protein', 2, 'Protein is broken down, often by boiling it in hydrochloric acid, to release savoury free glutamate.', 'Acid processing can leave traces of 3-MCPD, a possible carcinogen. Levels are regulated in the UK.', 'upf'],
  ['yeast extract', 'Yeast extract', 1, 'Yeast cells are broken open with heat or enzymes and their contents concentrated into a paste or powder.', 'Natural source of glutamate used as a flavour boost; may bother people sensitive to MSG.', 'upf'],
  ['palm(?! (?:sugar|syrup|hearts?))( kernel)?( (oil|fat|stearin|olein))?', 'Palm oil', 2, 'Pressed from oil palm fruit, then refined, bleached and deodorised at high heat.', 'High in saturated fat. High-heat refining can create glycidyl esters, which are potentially harmful. Plantations drive deforestation.', 'oil'],
  ['seed-oil', 'Seed oil', 3, 'Usually extracted with the solvent hexane, then bleached and deodorised at high heat. Cold-pressed oils skip this.', "Marked down hard because you want to avoid it. The research is kinder: trials mostly find these oils lower cholesterol compared with butter. The stronger concern is the ultra-processed food they turn up in.", 'oil'],
  ['brown rice syrup|rice syrup', 'Rice syrup', 2, 'Cooked rice starch is broken down by enzymes into a syrup.', 'Can concentrate arsenic from rice. Best avoided in toddler food.', 'sugar'],
  ['fruit juice concentrate|concentrated (apple|grape|pear|fruit) juice|(apple|grape|pear) juice concentrate', 'Juice concentrate', 1, 'Fruit juice is boiled down to a sugary syrup.', 'Counts as free sugar. Often used so a pack can say "no added sugar".', 'sugar'],
  ['inulin|chicory (root )?fibre|oligofructose|fructo-?oligosaccharides?', 'Inulin', 1, 'Fibre extracted from chicory root with hot water.', 'Feeds gut bacteria, but can cause bloating and wind in larger amounts.', 'info'],
  ['gelatine?', 'Gelatine', 0, 'Made by boiling animal skin, bones and connective tissue, usually from pigs or cows.', 'Not suitable for vegetarians.', 'info'],
  ['isinglass', 'Isinglass', 0, 'Collagen from dried fish swim bladders, used to clear beer and wine.', 'Not vegetarian.', 'info'],
  ['vitamin d3|cholecalciferol', 'Vitamin D3', 0, 'Usually made from lanolin, the grease in sheep\'s wool.', 'Not vegan unless the pack says it comes from lichen.', 'info'],
  ['caffeine|guarana', 'Caffeine', 1, 'Extracted from coffee or tea, or made synthetically.', 'High amounts are not advised for children or during pregnancy, and can disrupt sleep.', 'info'],
  ['taurine', 'Taurine', 0, 'Almost always made synthetically, not from animals.', 'Safe at normal levels; typically paired with caffeine.', 'info'],
  ['mycoprotein', 'Mycoprotein', 0, 'A fungus is grown in large fermentation tanks, then mixed with egg or potato protein and shaped.', 'Can trigger allergic reactions in a small number of people.', 'info'],
  ['emulsifying salts?', 'Emulsifying salts', 1, 'Phosphate or citrate salts used to make processed cheese melt smoothly.', 'A marker of processed cheese.', 'upf'],
  ['dextrose|glucose syrup|dried glucose syrup|invert sugar( syrup)?|glucose powder', 'Glucose syrups', 1, 'Starch, usually from wheat or maize, is broken down with enzymes into liquid or powdered sugar.', 'Fast-absorbing sugar with no nutritional upside.', 'sugar'],
].map(e => ({ rx: new RegExp('\\b(' + e[0] + ')\\b', 'i'), title: e[1], tier: e[2], how: e[3], concern: e[4], kind: e[5] }));
const SEED_I = LIB.findIndex(e => e.title === 'Seed oil');
LIB[SEED_I].rx = { test: hasSeedOil };
/* Additives that only exist to change look, taste or texture: the mark of ultra-processed food */
const cosmetic = a => a.tier >= 1 && /^E(1\d\d[a-f]?|4\d\d[a-f]?|6\d\d|9[56]\d|14\d\d|1200|1520)$/.test(a.code);

const SUG = /\b(sugars?|glucose|fructose|dextrose|syrup|honey|molasses|treacle|agave|maltose|sucrose|caramelised sugar)\b/i;

/* ---------- parsing ---------- */
function cleanIngredients(raw) {
  let s = String(raw || '').replace(/_/g, '').replace(/\*/g, '').replace(/\s+/g, ' ');
  s = s.replace(/^.*?\bingredients?\s*[:\-]/i, '');
  s = s.split(/allergy advice|for allergens|may contain|nutrition(al)? information|storage:|best before/i)[0];
  return s.trim();
}
function splitTop(s) {
  const out = []; let d = 0, cur = '';
  for (const ch of s) {
    if ('([{'.includes(ch)) d++;
    if (')]}'.includes(ch)) d = Math.max(0, d - 1);
    if ((ch === ',' || ch === ';') && d === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(x => x.trim().replace(/^[.\s]+|[.\s]+$/g, '')).filter(Boolean);
}
const ECR = /\be\s?-?(\d{3,4})([a-f](?![a-z]))?/gi;
function normCode(digits, letter) {
  let c = 'E' + digits + (letter || '').toLowerCase();
  if (!ADD[c] && ADD['E' + digits]) c = 'E' + digits;
  return c;
}
function codeFromTag(tag) {
  const m = /^(?:[a-z]{2}:)?e(\d{3,4})([a-f])?/i.exec(String(tag || ''));
  return m ? normCode(m[1], m[2]) : null;
}
function detect(text) {
  let t = ' ' + text.toLowerCase() + ' ';
  const codes = new Set(), lib = new Set();
  for (const m of t.matchAll(ECR)) codes.add(normCode(m[1], m[2]));
  t = t.replace(ECR, ' ').replace(/\b(non|un)[- ]?hydrogenated/g, ' ').replace(/hearts? of palm/g, ' ');
  for (const [, c, r] of ALIASES) if (r.test(t)) { codes.add(c); t = t.replace(r, '$1 '); }
  LIB.forEach((e, i) => { if (e.rx.test(t)) lib.add(i); });
  // the more specific glucose-fructose entry wins over generic glucose syrups
  const gf = LIB.findIndex(e => e.title === 'Glucose-fructose syrup'), gs = LIB.findIndex(e => e.title === 'Glucose syrups');
  if (lib.has(gf) && lib.has(gs) && !/dextrose|invert|glucose syrup(?![a-z])/i.test(text.replace(/glucose[- ]fructose syrup|fructose[- ]glucose syrup/ig, ''))) lib.delete(gs);
  return { codes, lib, sugar: SUG.test(text) };
}

/* ---------- allergens & preferences ---------- */
const ALLERGEN_TEXT = {
  gluten: /\b(wheat|barley|rye|oats?|spelt|gluten|semolina|durum)\b/i,
  milk: /\b(milk|cream|butter|cheese|whey|lactose|yogh?urt|casein)\b/i,
  eggs: /\beggs?\b/i,
  nuts: /\b(almonds?|hazelnuts?|cashews?|walnuts?|pecans?|pistachios?|macadamias?|brazil nuts?)\b/i,
  peanuts: /\b(peanuts?|groundnuts?)\b/i,
  soy: /\b(soya|soy|soybeans?)\b/i,
  sesame: /\bsesame\b/i
};
const ALLERGEN_TAG = { gluten: 'en:gluten', milk: 'en:milk', eggs: 'en:eggs', nuts: 'en:nuts', peanuts: 'en:peanuts', soy: 'en:soybeans', sesame: 'en:sesame-seeds' };
const PREFS = [
  ['vegan', 'Not vegan'], ['vegetarian', 'Not vegetarian'], ['gluten', 'Contains gluten'], ['milk', 'Contains milk'],
  ['eggs', 'Contains egg'], ['nuts', 'Contains nuts'], ['peanuts', 'Contains peanuts'], ['soy', 'Contains soya'],
  ['sesame', 'Contains sesame'], ['palm', 'Contains palm oil'], ['sweeteners', 'Contains sweeteners']
];
const PREF_LABELS = { vegan: 'Non-vegan', vegetarian: 'Non-vegetarian', gluten: 'Gluten', milk: 'Milk', eggs: 'Egg', nuts: 'Tree nuts', peanuts: 'Peanuts', soy: 'Soya', sesame: 'Sesame', palm: 'Palm oil', sweeteners: 'Sweeteners' };

/* ---------- nutrition (UK FSA traffic lights, per 100g / 100ml) ---------- */
const NUT = [
  ['sugars_100g', 'Sugar', 'g', [5, 22.5], [2.5, 11.25], [5, 14]],
  ['saturated-fat_100g', 'Saturated fat', 'g', [1.5, 5], [0.75, 2.5], [4, 10]],
  ['salt_100g', 'Salt', 'g', [0.3, 1.5], [0.3, 0.75], [4, 10]],
  ['fat_100g', 'Fat', 'g', [3, 17.5], [1.5, 8.75], [2, 6]]
];

/* ---------- where it's from & how natural it is ---------- */
const COUNTRY = { uk: 'UK', gb: 'UK', ie: 'Ireland', fr: 'France', de: 'Germany', es: 'Spain', it: 'Italy', nl: 'Netherlands', be: 'Belgium', pl: 'Poland', dk: 'Denmark', pt: 'Portugal', gr: 'Greece', el: 'Greece', at: 'Austria', se: 'Sweden', fi: 'Finland', ch: 'Switzerland', no: 'Norway', cz: 'Czechia', hu: 'Hungary', ro: 'Romania', lt: 'Lithuania', lv: 'Latvia', ee: 'Estonia', us: 'USA', ca: 'Canada', nz: 'New Zealand', au: 'Australia', th: 'Thailand', cn: 'China', in: 'India', br: 'Brazil', ar: 'Argentina', za: 'South Africa', tr: 'Turkey' };
const UKISH = /^(uk|united kingdom|great britain|britain|british|england|english|scotland|scottish|wales|welsh|northern ireland|northern irish|cornwall|cornish|yorkshire)$/i;
const prettyTag = t => { let s = String(t).replace(/^[a-z]{2}:/, '').replace(/-/g, ' '); s = s.replace(/\b\w/g, c => c.toUpperCase()); return /^United Kingdom$/i.test(s) ? 'UK' : s.replace(/\bOf\b/g, 'of').replace(/\bAnd\b/g, 'and').replace(/^European Union$/, 'EU').replace(/^Non European Union$/, 'Outside the EU'); };
const FARMING = [
  [/grass[- ]?fed|pasture[- ]?fed|pasture[- ]?raised|pasture for life/i, 'Grass-fed'],
  [/free[- ]?range/i, 'Free-range'],
  [/outdoor[- ]?(bred|reared|raised)/i, 'Outdoor-reared'],
  [/wild[- ]?(caught|salmon|fish|venison|game)|\bmsc\b|marine stewardship/i, 'Wild-caught'],
  [/\braw milk\b|unpasteuri[sz]ed/i, 'Raw milk'],
  [/organic|\bbio\b|soil association/i, 'Organic'],
  [/rspca|red tractor/i, 'Farm-assured']
];
const ANIMAL_ING = /\b(butter|cream|ghee|lard|tallow|dripping|suet|beef|pork|lamb|mutton|veal|venison|goat|chicken|turkey|duck|goose|bacon|ham|liver|bone marrow|beef fat|pork fat|duck fat|goose fat|milk ?fat|whole ?milk|milk|cheese|yogh?urt|kefir|eggs?|egg yolks?|salmon|mackerel|sardines?|anchov(?:y|ies)|herring|tuna|trout|cod|haddock|prawns?|mussels?)\b/i;
const ANIMAL_CAT = /^en:(meats?|beef|pork|lamb|poultry|chickens?|dairies|dairy|cheeses?|butters?|milks?|whole-milks?|yogurts?|creams?|eggs|fishes|fish|seafood|animal-fats|lards?|ghee|offals?|bacon)/;
const BAD_FAT = /\b(vegetable (oils?|fats?)|margarine|shortening|palm|hydrogenated|interesterified|rapeseed|sunflower|soya oil|soybean oil|corn oil|cottonseed)\b/i;

/* Where the product (or its main ingredients) comes from, from the database's fields and the label itself */
function provenance(P, body) {
  const from = [], seen = new Set();
  const add = (x, why) => { x = String(x || '').trim().replace(/[.;]+$/, ''); if (!x || x.length > 60) return; const k = x.toLowerCase(); if (seen.has(k)) return; seen.add(k); from.push({ x, why }); };
  (P.originTags || []).forEach(t => add(prettyTag(t)));
  if (!(P.originTags || []).length) String(P.origins || '').split(/[,;]/).forEach(o => add(o.replace(/^(origin( of [^:]+)?|produced in|product of|made in|from)\s*:?\s*/i, '')));
  // the label often says it outright: "British pork (95%)", "Produced in the UK", "Origin: Ireland"
  const said = [];
  const t = String(body || '') + ' ' + String(P.ing || '');
  for (const m of t.matchAll(/\b(British|English|Scottish|Welsh|Irish|Cornish|Yorkshire)\s+([a-z]{3,20}(?:['’]?\s+(?:milk|cream|mince|steak|fillets?|breast|thighs?|eggs?|butter|cheese))?)(?![a-z])/gi)) if (!/^(and|or|with|from|the|breakfast|style|recipe|tea|mustard)\b/i.test(m[2])) said.push(cap(m[1].toLowerCase()) + ' ' + m[2].toLowerCase().replace(/\s+/g, ' '));
  const outright = /\b(?:produced|grown|reared|farmed|caught|made|packed) in (?:the )?([A-Z][A-Za-z ]{1,24}?)(?=[,;.)]|\s(?:and|from|using)|$)|\b(?:product|produce) of (?:the )?([A-Z][A-Za-z ]{1,24}?)(?=[,;.)]|$)|\borigin\s*:\s*([A-Z][A-Za-z ,]{1,40}?)(?=[;.)]|$)/g;
  for (const m of t.matchAll(outright)) add((m[1] || m[2] || m[3]).replace(/^United Kingdom$/i, 'UK'));
  const em = /^\s*(UK|GB|[A-Z]{2})\s+([A-Z0-9]{2,8})(?:\s+EC|\s+CE|\s+EG|\s+EF)?/.exec(String(P.emb || '').split(',')[0]);
  const packed = em ? (COUNTRY[em[1].toLowerCase()] || em[1]) : '';
  const made = String(P.made || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 2).join(', ');
  const tag = (P.labels || []).join(' ').replace(/en:|-/g, ' ');
  const british = from.some(f => UKISH.test(f.x)) || said.some(x => /^(British|English|Scottish|Welsh|Cornish|Yorkshire)\b/.test(x)) || /\b(british|red tractor|made in (the )?uk|produced in (the )?uk|scottish|welsh)\b/.test(tag);
  const farming = [];
  const ftext = tag + ' ' + t;
  for (const [rx, label] of FARMING) if (rx.test(ftext) && !farming.includes(label)) farming.push(label);
  return { from: from.map(f => f.x).slice(0, 5), said: [...new Set(said)].slice(0, 4), made, packed, packCode: em ? em[2] : '', british, farming, known: !!(from.length || said.length || made || packed || british) };
}

/* ---------- scoring ---------- */
function normalise(p) {
  p = p || {};
  const ns = String(p.nutriscore_grade || '').toLowerCase();
  return {
    code: String(p.code || ''),
    name: (p.product_name_en || p.product_name || p.generic_name_en || p.generic_name || '').trim() || 'Unnamed product',
    brand: String(p.brands || '').split(',')[0].trim(),
    qty: p.quantity || '',
    img: p.image_front_small_url || p.image_front_url || '',
    ing: p.ingredients_text_en || p.ingredients_text || '',
    adds: Array.isArray(p.additives_tags) ? p.additives_tags : [],
    nova: +p.nova_group || 0,
    ns: /^[a-e]$/.test(ns) ? ns : '',
    n: p.nutriments || {},
    cats: (p.categories_hierarchy && p.categories_hierarchy.length ? p.categories_hierarchy : (p.categories_tags || [])),
    labels: p.labels_tags || [],
    allergens: p.allergens_tags || [],
    traces: p.traces_tags || [],
    analysis: p.ingredients_analysis_tags || [],
    seedTag: (p.ingredients_tags || []).some(t => SEED_TAG.test(t)) || undefined,
    origins: [p.origins, p.origin_en || p.origin].filter(Boolean).join('; '),
    originTags: p.origins_tags || [],
    made: p.manufacturing_places || '',
    emb: p.emb_codes || '',
    src: p.src || 'off'
  };
}

function analyse(P, prefs) {
  prefs = prefs || {};
  const body = cleanIngredients(P.ing);
  const top = body ? splitTop(body) : [];
  const rows = top.map(e => ({ text: e, d: detect(e) }));
  const codes = new Set(), lib = new Set();
  rows.forEach(r => { r.d.codes.forEach(c => codes.add(c)); r.d.lib.forEach(i => lib.add(i)); });
  P.adds.forEach(t => { const c = codeFromTag(t); if (c) codes.add(c); });

  const hits = [];
  // additives
  let addPen = 0;
  const addList = [...codes].map(c => ADD[c] || { code: c, tier: -1, name: '', why: "Not in the built-in list. Tap to ask Claude about it." });
  addList.sort((a, b) => (b.tier < 0 ? 1.5 : b.tier) - (a.tier < 0 ? 1.5 : a.tier));
  for (const a of addList) {
    const want = a.tier < 0 ? 6 : [0, 5, 12, 25][a.tier];
    const p = Math.max(0, Math.min(want, 60 - addPen)); addPen += p;
    if (want) hits.push({ p, sev: a.tier < 0 ? 2 : a.tier + 1, label: a.code + (a.name ? ' · ' + cap(a.name) : ''), short: a.code + (a.name ? ' ' + a.name : ''), why: a.why, add: a.code });
  }
  // seed oils: the nearer the front of the list, the more of it there is
  const seedAt = rows.findIndex(r => r.d.lib.has(SEED_I));
  const seedBottle = P.cats.some(c => SEED_TAG.test(c));
  if (seedAt >= 0 || P.seedTag || seedBottle) {
    lib.add(SEED_I);
    const main = seedBottle || seedAt === 0, high = seedAt === 1 || seedAt === 2;
    const label = main ? 'Seed oil, main ingredient' : high ? 'Seed oil, top 3 ingredient' : 'Seed oil';
    hits.push({ p: main ? 60 : high ? 40 : 30, sev: 4, label, short: label, why: LIB[SEED_I].concern, lib: LIB[SEED_I] });
  }
  // ingredient library
  let libPen = 0;
  const flags = [...lib].map(i => LIB[i]).sort((a, b) => b.tier - a.tier);
  for (const f of flags) {
    if (f === LIB[SEED_I]) continue;
    const want = f.title === 'Palm oil' ? 15 : [0, 4, 10, 25][f.tier];
    const p = Math.max(0, Math.min(want, 50 - libPen)); libPen += p;
    if (f.tier > 0) hits.push({ p, sev: f.tier + 1, label: f.title, short: f.title, why: f.concern, lib: f });
  }
  // processing: the database's NOVA group, or worse if the ingredients give it away
  const ultra = P.nova === 4 || addList.some(cosmetic) || flags.some(f => f.kind === 'upf' || f.title === 'Glucose syrups');
  // fat from meat, fish, eggs and dairy that hasn't been tampered with isn't held against it
  const notAnimal = /\b(cocoa|shea|peanut|nut|almond|cashew|coconut|oat|soya|soy|rice|apple|body) (butter|milk|cream|drink)s?\b|cream of tartar|egg ?plants?|eggless/gi;
  const animal = rows.some(r => ANIMAL_ING.test(r.text.replace(notAnimal, ' '))) || P.cats.some(c => ANIMAL_CAT.test(c));
  const sweetTop = rows.slice(0, 3).some(r => r.d.sugar);
  const badFat = lib.has(SEED_I) || P.seedTag || seedBottle || flags.some(f => /Palm|Hydrogenated|Interesterified|Mechanically/.test(f.title)) || BAD_FAT.test(body);
  const naturalFat = animal && !ultra && !badFat && !sweetTop && !addList.some(a => a.tier >= 2);
  let fatWaived = null;
  // nutrition
  const drink = P.cats.some(c => /^en:(beverages|drinks|sodas|soft-drinks|juices|waters)/.test(c)) && !P.cats.some(c => /milks?$|yogurt|soups/.test(c));
  const nut = [];
  let haveNut = false;
  for (const [k, label, unit, food, bev, pen] of NUT) {
    const v = num(P.n[k]);
    if (v == null) continue;
    haveNut = true;
    const th = drink ? bev : food;
    const lv = v > th[1] ? 2 : v > th[0] ? 1 : 0;
    nut.push({ key: k, label, v, unit, lv });
    if (lv && naturalFat && /fat/.test(k)) { fatWaived = fatWaived || { v: num(P.n['fat_100g']) ?? v, sat: num(P.n['saturated-fat_100g']) }; continue; }
    if (lv) hits.push({ p: pen[lv - 1], sev: lv === 2 ? 4 : 2, label: (lv === 2 ? 'High ' : 'Medium ') + label.toLowerCase(), short: label + ' ' + fmt(v) + unit + ', ' + (lv === 2 ? 'high' : 'medium'), why: fmt(v) + unit + ' per 100' + (drink ? 'ml' : 'g') + (lv === 2 ? ', over the UK "high" threshold.' : '.') });
  }
  const kcal = num(P.n['energy-kcal_100g']), fibre = num(P.n['fiber_100g']), protein = num(P.n['proteins_100g']);
  if (kcal != null) nut.unshift({ label: 'Calories', v: kcal, unit: ' kcal', lv: -1 });
  if (protein != null) nut.push({ label: 'Protein', v: protein, unit: 'g', lv: -1 });
  if (fibre != null) nut.push({ label: 'Fibre', v: fibre, unit: 'g', lv: fibre >= 6 ? -2 : -1 });
  // sugars from the ingredient list, used when there's no nutrition table
  const sugars = new Set();
  body.split(/[,;()\[\]:]/).map(a => a.replace(/\d+(\.\d+)?\s*%/g, '').trim().toLowerCase()).filter(a => a && SUG.test(a)).forEach(a => sugars.add(a));
  if (!haveNut) {
    if (sugars.size) hits.push({ p: Math.min(12, 4 * sugars.size), sev: 3, label: sugars.size + (sugars.size > 1 ? ' kinds' : ' kind') + ' of added sugar', why: cap([...sugars].join(', ')) + '.' });
    if (rows.slice(0, 3).some(r => r.d.sugar)) hits.push({ p: 10, sev: 4, label: 'Sugar is a top-3 ingredient', why: "Ingredients are listed by weight, so it's one of the main things in here." });
  } else if (sugars.size >= 3) {
    hits.push({ p: 4, sev: 2, label: sugars.size + ' kinds of added sugar', why: cap([...sugars].join(', ')) + '. Spreading sugar across names hides how much there is.' });
  }
  const processed = !ultra && (P.nova ? P.nova === 3 : top.length > 1 && (codes.size > 0 || sugars.size > 0 || lib.size > 0 || /\bsalt\b/i.test(body)));
  // how natural: straight from the source, made the old way from real ingredients, or not
  const cleanAdds = !addList.some(a => a.tier !== 0), cleanLib = !flags.some(f => f.tier > 0 && f.kind !== 'info');
  const source = !ultra && cleanAdds && cleanLib && !badFat && (P.nova === 1 || (!P.nova && top.length === 1)) && (top.length <= 2);
  const traditional = processed && cleanAdds && cleanLib && !badFat && !sweetTop && top.length > 0 && top.length <= 8 && sugars.size <= 1;
  const nature = ultra ? 'ultra' : source ? 'source' : traditional ? 'traditional' : processed ? 'processed' : (top.length || P.nova) ? 'natural' : '';
  if (ultra) hits.push({ p: 60, sev: 4, label: 'Ultra-processed', short: 'Ultra-processed', why: 'Made with industrial ingredients or additives rather than just whole foods.' });
  else if (traditional) hits.push({ p: 8, sev: 2, label: 'Traditionally made', short: 'Traditionally made', why: 'Processed the old way, from a few real ingredients (like salt, cultures or yeast) and nothing industrial.' });
  else if (processed) hits.push({ p: 25, sev: 3, label: 'Processed', short: 'Processed', why: 'Whole foods with added salt, sugar, oil or preservatives.' });
  if (top.length > 25) hits.push({ p: 8, sev: 2, label: top.length + ' ingredients', why: 'Very long lists usually mean heavy processing.' });
  else if (top.length > 15) hits.push({ p: 4, sev: 2, label: top.length + ' ingredients', why: 'Long lists usually mean more processing.' });

  const goods = [];
  if (fibre != null && fibre >= 6) goods.push({ p: 5, label: 'High fibre', why: fmt(fibre) + 'g per 100g.' });
  else if (fibre != null && fibre >= 3) goods.push({ p: 2, label: 'Source of fibre', why: fmt(fibre) + 'g per 100g.' });
  if (P.labels.some(l => /organic|bio$/.test(l)) || /\borganic\b/i.test(P.ing)) goods.push({ p: 4, label: 'Organic', why: 'Grown without synthetic pesticides; fewer additives allowed.' });
  if (top.length && top.length <= 3 && !codes.size) goods.push({ p: 0, label: 'Short ingredient list', why: top.length + (top.length > 1 ? ' ingredients.' : ' ingredient.') });
  if (nature === 'source') goods.push({ p: 8, label: 'Straight from source', why: 'A whole food as it comes, with nothing done to it beyond cleaning, cutting, chilling or drying.' });
  const prov = provenance(P, body);
  const farmGood = prov.farming.filter(f => f !== 'Organic' && f !== 'Farm-assured');
  if (farmGood.length) goods.push({ p: Math.min(6, 3 * farmGood.length), label: farmGood.join(', '), why: 'Raised or produced closer to how nature intended.' });
  if (prov.british) goods.push({ p: 3, label: 'British', why: 'Produced in the UK: shorter supply chain, UK farm standards.' });

  hits.sort((a, b) => b.p - a.p);
  if (ultra || lib.has(SEED_I)) goods.forEach(g => { g.p = 0; }); // no buying back points
  let score = 100 - hits.reduce((s, h) => s + h.p, 0) + goods.reduce((s, g) => s + g.p, 0);
  score = Math.max(0, Math.min(100, Math.round(score)));

  // no ingredients and no processing level means there's nothing to judge it on
  const judged = top.length > 0 || P.nova > 0 || codes.size > 0 || seedBottle;
  const proc = ultra ? 'Ultra-processed' : nature === 'source' ? 'Straight from source' : traditional ? 'Traditionally made' : processed ? 'Processed' : P.nova === 2 ? 'Culinary ingredient' : judged ? 'Minimally processed' : '';

  // preferences
  const warn = [];
  const txt = body.toLowerCase(), trace = (P.traces || []).join(' ');
  for (const [k, label] of PREFS) {
    if (!prefs[k]) continue;
    let hit = false, maybe = false;
    if (k === 'vegan') { hit = P.analysis.includes('en:non-vegan'); maybe = P.analysis.includes('en:maybe-vegan'); }
    else if (k === 'vegetarian') { hit = P.analysis.includes('en:non-vegetarian') || /gelatine?|isinglass|carmine|cochineal|rennet/.test(txt); maybe = P.analysis.includes('en:maybe-vegetarian'); }
    else if (k === 'palm') hit = P.analysis.includes('en:palm-oil') || flags.some(f => f.title === 'Palm oil');
    else if (k === 'sweeteners') hit = [...codes].some(c => SWEET.has(c));
    else { hit = P.allergens.includes(ALLERGEN_TAG[k]) || ALLERGEN_TEXT[k].test(txt); maybe = !hit && (trace.includes(ALLERGEN_TAG[k]) || /may contain/i.test(P.ing) && ALLERGEN_TEXT[k].test(String(P.ing).split(/may contain/i)[1] || '')); }
    if (hit) warn.push(label);
    else if (maybe) warn.push(label.replace('Contains', 'May contain').replace('Not ', 'May not be '));
  }

  return { score, hits, goods, adds: addList, flags, rows, nut, drink, proc, ultra, seed: lib.has(SEED_I), judged, warn, sugars: [...sugars], count: top.length, nature, prov, naturalFat, animal, fatWaived };
}

function grade(s) {
  return s >= 80 ? { g: 0, v: 'Clean', sub: 'Real food with little or nothing added.' }
    : s >= 60 ? { g: 1, v: 'Decent', sub: 'Close to real food, with a few marks against it.' }
    : s >= 40 ? { g: 2, v: 'Mixed', sub: 'Processed, or high in sugar, salt or fat. Fine now and then.' }
    : s >= 20 ? { g: 3, v: 'Poor', sub: 'Well short of real food. Worth finding a swap.' }
    : { g: 4, v: 'Avoid', sub: "Mostly the stuff you're trying to dodge." };
}
function num(v) { const n = parseFloat(v); return isFinite(n) ? n : null; }
function fmt(v) { return v >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10); }
function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }

G.LC = { ADD, LIB, PREF_LABELS, normalise, analyse, grade, detect, cleanIngredients, splitTop, fmt, cap, provenance };
})(typeof window !== 'undefined' ? window : globalThis);
