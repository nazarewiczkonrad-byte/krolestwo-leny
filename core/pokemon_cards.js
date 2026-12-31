/**
 * Królestwo Leny v18.0 — 120 Prawdziwych Kart Pokémon (ZERO DUPLIKATÓW!)
 * + 6 Zestawów Kolekcjonerskich Pokémon (zapis w pet.badges — ZERO zmian SQL!)
 * Poprawione: Flying Pikachu V (cel25-6) & Mewtwo V Alt Art (swsh10.5-072)
 */

import { POKEMON_RARITY_ODDS, rollWeighted } from './economy.js';
import {
  loadPetState, savePetState, grantPokemonCard, setPinnedPokemonCard,
  addPokemonPack, addDropShards, addChaosDrop, DROP_SHARDS_NEEDED
} from './petstate.js';

export const TYPE_BADGE_MAP = Object.freeze({
  electric: { ico: '⚡', label: 'Elektryczny', col: '#facc15' },
  grass:    { ico: '🌿', label: 'Trawiasty',   col: '#4ade80' },
  fire:     { ico: '🔥', label: 'Ognisty',     col: '#fb923c' },
  water:    { ico: '💧', label: 'Wodny',       col: '#38bdf8' },
  psychic:  { ico: '🔮', label: 'Psychiczny',  col: '#c084fc' },
  fairy:    { ico: '🌸', label: 'Baśniowy',    col: '#f472b6' },
  dark:     { ico: '🌙', label: 'Mroczny',     col: '#818cf8' },
  dragon:   { ico: '🐉', label: 'Smoczy',      col: '#fbbf24' },
  steel:    { ico: '🛡️', label: 'Stalowy',     col: '#94a3b8' },
  fighting: { ico: '🥊', label: 'Walczący',    col: '#f97316' },
  normal:   { ico: '⭐', label: 'Normalny',    col: '#e2e8f0' }
});

function c(id, name, tcgQuery, groupLabel, rarity, type, tcgId = '') {
  return Object.freeze({
    id, name, tcgQuery, tcgId, seriesLabel: groupLabel, rarity, type,
    img: `./assets/cards/${id}.webp`
  });
}

export const POKEMON_CARDS_CATALOG = Object.freeze([
  // === ⚪ ZWYKŁE (48) ===
  c('pikachu',       'Pikachu',        'Pikachu',        'Drużyna Asha',      'common', 'electric'),
  c('scorbunny',     'Scorbunny',      'Scorbunny',      'Drużyna Goha',      'common', 'fire'),
  c('sobble',        'Sobble',         'Sobble',         'Drużyna Goha',      'common', 'water'),
  c('grookey',       'Grookey',        'Grookey',        'Drużyna Goha',      'common', 'grass'),
  c('cubone',        'Cubone',         'Cubone',         'Drużyna Goha',      'common', 'fighting'),
  c('grimer',        'Grimer',         'Grimer',         'Drużyna Goha',      'common', 'dark'),
  c('skwovet',       'Skwovet',        'Skwovet',        'Drużyna Goha',      'common', 'normal'),
  c('magikarp',      'Magikarp',       'Magikarp',       'Drużyna Goha',      'common', 'water'),
  c('bulbasaur',     'Bulbasaur',      'Bulbasaur',      'Drużyna Asha',      'common', 'grass'),
  c('charmander',    'Charmander',     'Charmander',     'Drużyna Asha',      'common', 'fire'),
  c('squirtle',      'Squirtle',       'Squirtle',       'Drużyna Asha',      'common', 'water'),
  c('caterpie',      'Caterpie',       'Caterpie',       'Drużyna Asha',      'common', 'grass'),
  c('metapod',       'Metapod',        'Metapod',        'Drużyna Asha',      'common', 'grass'),
  c('pidgeotto',     'Pidgeotto',      'Pidgeotto',      'Drużyna Asha',      'common', 'normal'),
  c('primeape',      'Primeape',       'Primeape',       'Drużyna Asha',      'common', 'fighting'),
  c('krabby',        'Krabby',         'Krabby',         'Drużyna Asha',      'common', 'water'),
  c('eevee',         'Eevee',          'Eevee',          'Kanto & Lab',       'common', 'normal'),
  c('yamper',        'Yamper',         'Yamper',         'Kanto & Lab',       'common', 'electric'),
  c('psyduck',       'Psyduck',        'Psyduck',        'Kanto & Lab',       'common', 'water'),
  c('togepi',        'Togepi',         'Togepi',         'Kanto & Lab',       'common', 'fairy'),
  c('staryu',        'Staryu',         'Staryu',         'Kanto & Lab',       'common', 'water'),
  c('goldeen',       'Goldeen',        'Goldeen',        'Kanto & Lab',       'common', 'water'),
  c('onix',          'Onix',           'Onix',           'Kanto & Lab',       'common', 'fighting'),
  c('geodude',       'Geodude',        'Geodude',        'Kanto & Lab',       'common', 'fighting'),
  c('vulpix',        'Vulpix',         'Vulpix',         'Kanto & Lab',       'common', 'fire'),
  c('zubat',         'Zubat',          'Zubat',          'Kanto & Lab',       'common', 'dark'),
  c('meowth',        'Meowth',         'Meowth',         'Zespół R',          'common', 'normal'),
  c('wobbuffet',     'Wobbuffet',      'Wobbuffet',      'Zespół R',          'common', 'psychic'),
  c('arbok',         'Arbok',          'Arbok',          'Zespół R',          'common', 'dark'),
  c('weezing',       'Weezing',        'Weezing',        'Zespół R',          'common', 'dark'),
  c('morpeko',       'Morpeko',        'Morpeko',        'Zespół R',          'common', 'electric'),
  c('sprigatito',    'Sprigatito',     'Sprigatito',     'Horyzonty',         'common', 'grass'),
  c('fuecoco',       'Fuecoco',        'Fuecoco',        'Horyzonty',         'common', 'fire'),
  c('quaxly',        'Quaxly',         'Quaxly',         'Horyzonty',         'common', 'water'),
  c('hatenna',       'Hatenna',        'Hatenna',        'Horyzonty',         'common', 'psychic'),
  c('tinkatink',     'Tinkatink',      'Tinkatink',      'Horyzonty',         'common', 'fairy'),
  c('wattrel',       'Wattrel',        'Wattrel',        'Horyzonty',         'common', 'electric'),
  c('rockruff',      'Rockruff',       'Rockruff',       'Horyzonty',         'common', 'fighting'),
  c('chansey',       'Chansey',        'Chansey',        'Horyzonty',         'common', 'normal'),
  c('elekid',        'Elekid',         'Elekid',         'Horyzonty',         'common', 'electric'),
  c('quagsire',      'Quagsire',       'Quagsire',       'Horyzonty',         'common', 'water'),
  c('pawmi',         'Pawmi',          'Pawmi',          'Horyzonty',         'common', 'electric'),
  c('jigglypuff',    'Jigglypuff',     'Jigglypuff',     'Maskotki',          'common', 'fairy'),
  c('clefairy',      'Clefairy',       'Clefairy',       'Maskotki',          'common', 'fairy'),
  c('ditto',         'Ditto',          'Ditto',          'Maskotki',          'common', 'normal'),
  c('slowpoke',      'Slowpoke',       'Slowpoke',       'Maskotki',          'common', 'psychic'),
  c('piplup',        'Piplup',         'Piplup',         'Maskotki',          'common', 'water'),
  c('fidough',       'Fidough',        'Fidough',        'Maskotki',          'common', 'fairy'),

  // === 🔵 HOLO (33) ===
  c('raboot',            'Raboot',             'Raboot',              'Drużyna Goha', 'holo', 'fire'),
  c('drizzile',          'Drizzile',           'Drizzile',            'Drużyna Goha', 'holo', 'water'),
  c('scyther',           'Scyther',            'Scyther',             'Drużyna Goha', 'holo', 'grass'),
  c('darmanitan',        'Darmanitan',         'Darmanitan',          'Drużyna Goha', 'holo', 'fire'),
  c('golurk',            'Golurk',             'Golurk',              'Drużyna Goha', 'holo', 'psychic'),
  c('pinsir',            'Pinsir',             'Pinsir',              'Drużyna Goha', 'holo', 'grass'),
  c('heracross',         'Heracross',          'Heracross',           'Drużyna Goha', 'holo', 'grass'),
  c('sandile',           'Sandile',            'Sandile',             'Drużyna Goha', 'holo', 'dark'),
  c('pidgeot',           'Pidgeot',            'Pidgeot',             'Drużyna Goha', 'holo', 'normal'),
  c('greedent',          'Greedent',           'Greedent',            'Drużyna Goha', 'holo', 'normal'),
  c('dewgong',           'Dewgong',            'Dewgong',             'Drużyna Goha', 'holo', 'water'),
  c('raichu',            'Raichu',             'Raichu',              'Drużyna Goha', 'holo', 'electric'),
  c('arctozolt',         'Arctozolt',          'Arctozolt',           'Drużyna Goha', 'holo', 'electric'),
  c('aerodactyl',        'Aerodactyl',         'Aerodactyl',          'Drużyna Goha', 'holo', 'fighting'),
  c('riolu',             'Riolu',              'Riolu',               'Drużyna Asha', 'holo', 'fighting'),
  c('galarian_farfetchd','Farfetch\'d (Galar)','Galarian Farfetch\'d','Drużyna Asha', 'holo', 'fighting'),
  c('dracovish',         'Dracovish',          'Dracovish',           'Drużyna Asha', 'holo', 'water'),
  c('ivysaur',           'Ivysaur',            'Ivysaur',             'Drużyna Asha', 'holo', 'grass'),
  c('charmeleon',        'Charmeleon',         'Charmeleon',          'Drużyna Asha', 'holo', 'fire'),
  c('wartortle',         'Wartortle',          'Wartortle',           'Drużyna Asha', 'holo', 'water'),
  c('butterfree',        'Butterfree',         'Butterfree',          'Drużyna Asha', 'holo', 'grass'),
  c('mr_mime',           'Mr. Mime',           'Mr. Mime',            'Drużyna Asha', 'holo', 'psychic'),
  c('rotom',             'Rotom',              'Rotom',               'Drużyna Asha', 'holo', 'electric'),
  c('floragato',         'Floragato',          'Floragato',           'Horyzonty',    'holo', 'grass'),
  c('tinkatuff',         'Tinkatuff',          'Tinkatuff',           'Horyzonty',    'holo', 'fairy'),
  c('alcremie',          'Alcremie',           'Alcremie',            'Horyzonty',    'holo', 'fairy'),
  c('metagross',         'Metagross',          'Metagross',           'Horyzonty',    'holo', 'steel'),
  c('vaporeon',          'Vaporeon',           'Vaporeon',            'Eevee Squad',  'holo', 'water'),
  c('jolteon',           'Jolteon',            'Jolteon',             'Eevee Squad',  'holo', 'electric'),
  c('flareon',           'Flareon',            'Flareon',             'Eevee Squad',  'holo', 'fire'),
  c('leafeon',           'Leafeon',            'Leafeon',             'Eevee Squad',  'holo', 'grass'),
  c('glaceon',           'Glaceon',            'Glaceon',             'Eevee Squad',  'holo', 'water'),
  c('galarian_ponyta',   'Ponyta (Galar)',     'Galarian Ponyta',     'Maskotki',     'holo', 'psychic'),

  // === 🟣 V / ex (17) ===
  c('cinderace',       'Cinderace',         'Cinderace',          'Drużyna Goha', 'ex_v', 'fire'),
  c('inteleon',        'Inteleon',          'Inteleon',           'Drużyna Goha', 'ex_v', 'water'),
  c('scizor',          'Scizor',            'Scizor',             'Drużyna Goha', 'ex_v', 'steel'),
  c('dragonite',       'Dragonite',         'Dragonite',          'Drużyna Asha', 'ex_v', 'dragon'),
  c('gengar',          'Gengar',            'Gengar',             'Drużyna Asha', 'ex_v', 'psychic'),
  c('lucario',         'Lucario',           'Lucario',            'Drużyna Asha', 'ex_v', 'fighting'),
  c('sirfetchd',       'Sirfetch\'d',       'Galarian Sirfetch\'d','Drużyna Asha','ex_v', 'fighting'),
  c('charizard',       'Charizard',         'Charizard',          'Drużyna Asha', 'ex_v', 'fire'),
  c('snorlax',         'Snorlax',           'Snorlax',            'Drużyna Asha', 'ex_v', 'normal'),
  c('lapras',          'Lapras',            'Lapras',             'Drużyna Asha', 'ex_v', 'water'),
  c('kingler',         'Kingler',           'Kingler',            'Drużyna Asha', 'ex_v', 'water'),
  c('captain_pikachu', 'Flying Pikachu V',  'Flying Pikachu V',   'Celebrations', 'ex_v', 'electric', 'cel25-6'),
  c('ceruledge',       'Ceruledge',         'Ceruledge',          'Horyzonty',    'ex_v', 'fire'),
  c('espeon',          'Espeon',            'Espeon',             'Eevee Squad',  'ex_v', 'psychic'),
  c('umbreon',         'Umbreon',           'Umbreon',            'Eevee Squad',  'ex_v', 'dark'),
  c('sylveon',         'Sylveon',           'Sylveon',            'Eevee Squad',  'ex_v', 'fairy'),
  c('pikachu_v',       'Pikachu V',         'Pikachu V',          'Promo SWSH285','ex_v', 'electric', 'swshp-SWSH285'),

  // === 🔴 FULL ART (6) ===
  c('suicune',        'Suicune',         'Suicune',          'Drużyna Goha',  'full_art', 'water'),
  c('terapagos',      'Terapagos ex',    'Terapagos ex',     'Horyzonty',     'full_art', 'normal'),
  c('mew',            'Mew',             'Mew',              'Legenda Kanto', 'full_art', 'psychic'),
  c('mewtwo',         'Mewtwo',          'Mewtwo',           'Zemsta Mewtwo', 'full_art', 'psychic'),
  c('armored_mewtwo', 'Mewtwo V Alt Art','Mewtwo V',         'Pokémon GO Alt','full_art', 'psychic', 'swsh10.5-072'),
  c('rayquaza',       'Czarny Rayquaza', 'Rayquaza',         'Horyzonty',     'full_art', 'dragon'),

  // === 🌟 TAG TEAM GX & GOLD (16) ===
  c('tt_eevee_snorlax',     'Eevee & Snorlax GX',             'Eevee & Snorlax GX',             'TAG TEAM GX', 'ultra', 'normal',   'sm9-120'),
  c('tt_mewtwo_mew',        'Mewtwo & Mew GX',                'Mewtwo & Mew GX',                'TAG TEAM GX', 'ultra', 'psychic',  'sm11-71'),
  c('tt_blastoise_piplup',  'Blastoise & Piplup GX',          'Blastoise & Piplup GX',          'TAG TEAM GX', 'ultra', 'water',    'sm12-214'),
  c('tt_slowpoke_psyduck',  'Slowpoke & Psyduck GX',          'Slowpoke & Psyduck GX',          'TAG TEAM GX', 'ultra', 'water',    'sm11-35'),
  c('tt_togepi_trio',       'Togepi & Cleffa & Igglybuff GX', 'Togepi & Cleffa & Igglybuff GX', 'TAG TEAM GX', 'ultra', 'fairy',    'sm12-143'),
  c('tt_gengar_mimikyu',    'Gengar & Mimikyu GX',            'Gengar & Mimikyu GX',            'TAG TEAM GX', 'ultra', 'psychic',  'sm9-186'),
  c('tt_umbreon_darkrai',   'Umbreon & Darkrai GX',           'Umbreon & Darkrai GX',           'TAG TEAM GX', 'ultra', 'dark',     'sm11-125'),
  c('tt_espeon_deoxys',     'Espeon & Deoxys GX',             'Espeon & Deoxys GX',             'TAG TEAM GX', 'ultra', 'psychic',  'sm11-72'),
  c('tt_gardevoir_sylveon', 'Gardevoir & Sylveon GX',         'Gardevoir & Sylveon GX',         'TAG TEAM GX', 'ultra', 'fairy',    'sm10-205'),
  c('tt_magikarp_wailord',  'Magikarp & Wailord GX',          'Magikarp & Wailord GX',          'TAG TEAM GX', 'ultra', 'water',    'smp-SM166'),
  c('tt_raichu_alolan',     'Raichu & Alolan Raichu GX',      'Raichu & Alolan Raichu GX',      'TAG TEAM GX', 'ultra', 'electric', 'sm11-54'),
  c('tt_pikachu_zekrom',    'Pikachu & Zekrom GX',            'Pikachu & Zekrom GX',            'TAG TEAM GX', 'ultra', 'electric', 'smp-SM168'),
  c('tt_charizard_braixen', 'Charizard & Braixen GX',         'Charizard & Braixen GX',         'TAG TEAM GX', 'ultra', 'fire',     'smp-SM230'),
  c('tt_reshiram_charizard','Reshiram & Charizard GX',        'Reshiram & Charizard GX',        'TAG TEAM GX', 'ultra', 'fire',     'sm10-20'),
  c('tt_venusaur_snivy',    'Venusaur & Snivy GX',            'Venusaur & Snivy GX',            'TAG TEAM GX', 'ultra', 'grass',    'sm12-1'),
  c('tt_lopunny_jigglypuff','Mega Lopunny & Jigglypuff GX',   'Mega Lopunny & Jigglypuff GX',   'TAG TEAM GX', 'ultra', 'normal',   'sm12-261')
]);

// === 6 ZESTAWÓW KOLEKCJONERSKICH (ściśle 1 czysta nagroda na zestaw!) ===
export const POKEMON_SETS_CATALOG = Object.freeze([
  {
    id: 'set_kanto',
    name: 'Klasyk Kanto',
    accent: '#facc15',
    cardIds: ['bulbasaur', 'charmander', 'squirtle', 'pikachu'],
    reward: { kind: 'drop', label: 'Gwiezdny Drop' }
  },
  {
    id: 'set_team_r',
    name: 'Ekipa Zespołu R',
    accent: '#c084fc',
    cardIds: ['meowth', 'wobbuffet', 'arbok', 'weezing', 'morpeko'],
    reward: { kind: 'coins', amount: 200, label: '+200 Monet' }
  },
  {
    id: 'set_horizons',
    name: 'Startery Horyzontów',
    accent: '#4ade80',
    cardIds: ['sprigatito', 'fuecoco', 'quaxly', 'floragato', 'terapagos'],
    reward: { kind: 'pack', count: 1, label: 'Paczka Kart Pokémon' }
  },
  {
    id: 'set_mewtwo',
    name: 'Zemsta Mewtwo',
    accent: '#34d399',
    cardIds: ['mew', 'mewtwo', 'armored_mewtwo', 'tt_mewtwo_mew'],
    reward: { kind: 'chaos', label: 'Chaos Drop' }
  },
  {
    id: 'set_eevee',
    name: 'Rodzina Eevee',
    accent: '#f472b6',
    cardIds: ['eevee', 'vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon', 'leafeon', 'glaceon', 'sylveon'],
    reward: { kind: 'frame_holo', label: 'Ramka HOLO w Profilu' }
  },
  {
    id: 'set_tag_team',
    name: 'Mistrzowie TAG TEAM',
    accent: '#ffe84d',
    cardIds: ['tt_eevee_snorlax', 'tt_pikachu_zekrom', 'tt_charizard_braixen', 'tt_togepi_trio', 'tt_gardevoir_sylveon'],
    reward: { kind: 'emeralds', amount: 50, label: '+50 Emeraldów' }
  }
]);

export function getPokemonCardById(cardId) {
  return POKEMON_CARDS_CATALOG.find((x) => x.id === cardId) || null;
}

export function getPokemonRarityMeta(rarity) {
  return POKEMON_RARITY_ODDS.find((r) => r.id === rarity) || POKEMON_RARITY_ODDS[0];
}

export function getCardCollectionStats(pet = loadPetState()) {
  const owned = pet?.pokemonCards?.owned || {};
  const uniqueOwned = POKEMON_CARDS_CATALOG.filter((card) => (owned[card.id] || 0) > 0).length;
  return {
    uniqueOwned,
    totalCatalog: POKEMON_CARDS_CATALOG.length,
    totalCopies: uniqueOwned,
    unopenedPacks: pet?.pokemonCards?.unopenedPacks || 0,
    pinnedCardId: pet?.pokemonCards?.pinnedCardId || null
  };
}

export function getPokemonSetsProgress(pet = loadPetState()) {
  const owned = pet?.pokemonCards?.owned || {};
  const badges = new Set(pet?.badges || []);
  return POKEMON_SETS_CATALOG.map((setDef) => {
    const cards = setDef.cardIds.map((id) => getPokemonCardById(id)).filter(Boolean);
    const have = cards.filter((card) => (owned[card.id] || 0) > 0).length;
    const claimed = badges.has(`pkset_${setDef.id}`);
    const complete = have >= cards.length && cards.length > 0;
    return {
      ...setDef,
      cards,
      have,
      total: cards.length,
      complete,
      claimed,
      ready: complete && !claimed,
      pct: Math.round((have / Math.max(1, cards.length)) * 100)
    };
  });
}

export function getUnclaimedPokemonSetsCount(pet = loadPetState()) {
  return getPokemonSetsProgress(pet).filter((s) => s.ready).length;
}

export function claimPokemonSetReward(setId) {
  const pet = loadPetState();
  const st = getPokemonSetsProgress(pet).find((s) => s.id === setId);
  if (!st || !st.ready) return null;

  pet.badges.push(`pkset_${st.id}`);
  const rw = st.reward;
  if (rw.kind === 'coins') pet.coins = (pet.coins || 0) + rw.amount;
  if (rw.kind === 'emeralds') pet.emeralds = (pet.emeralds || 0) + rw.amount;
  if (rw.kind === 'frame_holo' && pet.playerCard) {
    if (!Array.isArray(pet.playerCard.unlockedFrames)) pet.playerCard.unlockedFrames = ['frame_blue', 'frame_gold'];
    if (!pet.playerCard.unlockedFrames.includes('frame_holo')) pet.playerCard.unlockedFrames.push('frame_holo');
  }
  savePetState(pet, true);

  if (rw.kind === 'pack') addPokemonPack(rw.count || 1);
  if (rw.kind === 'drop') addDropShards(DROP_SHARDS_NEEDED, { level: 8, stars: 3 });
  if (rw.kind === 'chaos') addChaosDrop(`pkset_${st.id}`);

  return { set: st, reward: rw, pet: loadPetState() };
}

export function rollOnePokemonCard(minRarity = 'common', pet = loadPetState(), excludeIds = null) {
  const owned = pet?.pokemonCards?.owned || {};
  const blocked = excludeIds || new Set();
  const isAvailable = (card) => (owned[card.id] || 0) === 0 && !blocked.has(card.id);

  const allUnowned = POKEMON_CARDS_CATALOG.filter(isAvailable);
  if (!allUnowned.length) return null;

  const order = ['common', 'holo', 'ex_v', 'full_art', 'ultra'];
  const minIdx = Math.max(0, order.indexOf(minRarity));
  const allowedOdds = POKEMON_RARITY_ODDS.filter((o) => {
    if (order.indexOf(o.id) < minIdx) return false;
    return allUnowned.some((card) => card.rarity === o.id);
  });

  if (allowedOdds.length) {
    const pickedRar = rollWeighted(allowedOdds);
    const pool = allUnowned.filter((card) => card.rarity === pickedRar.id);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  }
  return allUnowned[Math.floor(Math.random() * allUnowned.length)];
}

export function grantRolledPokemonCard(card) {
  if (!card) return null;
  const rar = getPokemonRarityMeta(card.rarity);
  const res = grantPokemonCard(card.id);
  return { card, rarityMeta: rar, isNew: res.isNew, count: 1, dupCoins: 0, dupPp: 0 };
}

export function openOnePokemonPack({ consumeInventory = true } = {}) {
  const pet = loadPetState();
  if (consumeInventory) {
    if ((pet.pokemonCards?.unopenedPacks || 0) <= 0) return { ok: false, reason: 'no_packs' };
    pet.pokemonCards.unopenedPacks -= 1;
    pet.pokemonCards.totalPacksOpened = (pet.pokemonCards.totalPacksOpened || 0) + 1;
    savePetState(pet, true);
  }
  const pickedSet = new Set();
  const pulled = [];
  for (const minRar of ['common', 'holo']) {
    const card = rollOnePokemonCard(minRar, loadPetState(), pickedSet);
    if (card) {
      pickedSet.add(card.id);
      pulled.push(grantRolledPokemonCard(card));
    }
  }
  if (!pulled.length) {
    const p = loadPetState();
    p.coins = (p.coins || 0) + 250;
    p.powerPoints = (p.powerPoints || 0) + 120;
    savePetState(p, true);
    return { ok: true, pulled: [], jackpot: true, pet: loadPetState() };
  }
  return { ok: true, pulled, jackpot: false, pet: loadPetState() };
}

export function pinPokemonCard(cardId) {
  return setPinnedPokemonCard(cardId);
}