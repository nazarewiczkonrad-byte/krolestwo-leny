/**
 * Królestwo Leny v15.2 — 120 Prawdziwych Kart Pokémon (Netflix/Prime 100 + Armored Mewtwo + 16 TAG TEAM GX!)
 * Obrazy HD pobierane automatycznie przez GitHub Actions do ./assets/cards/<id>.webp (100% offline!)
 */

import { POKEMON_RARITY_ODDS, rollWeighted } from './economy.js';
import { loadPetState, savePetState, grantPokemonCard, setPinnedPokemonCard } from './petstate.js';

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
  // === ⚪ ZWYKŁE (48) — maluchy i codzienni towarzysze ===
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

  // === 🔵 HOLO (33) — ewolucje i ulubieńcy z tęczowym blaskiem 3D ===
  c('raboot',            'Raboot',            'Raboot',            'Drużyna Goha', 'holo', 'fire'),
  c('drizzile',          'Drizzile',          'Drizzile',          'Drużyna Goha', 'holo', 'water'),
  c('scyther',           'Scyther',           'Scyther',           'Drużyna Goha', 'holo', 'grass'),
  c('darmanitan',        'Darmanitan',        'Darmanitan',        'Drużyna Goha', 'holo', 'fire'),
  c('golurk',            'Golurk',            'Golurk',            'Drużyna Goha', 'holo', 'psychic'),
  c('pinsir',            'Pinsir',            'Pinsir',            'Drużyna Goha', 'holo', 'grass'),
  c('heracross',         'Heracross',         'Heracross',         'Drużyna Goha', 'holo', 'grass'),
  c('sandile',           'Sandile',           'Sandile',           'Drużyna Goha', 'holo', 'dark'),
  c('pidgeot',           'Pidgeot',           'Pidgeot',           'Drużyna Goha', 'holo', 'normal'),
  c('greedent',          'Greedent',          'Greedent',          'Drużyna Goha', 'holo', 'normal'),
  c('dewgong',           'Dewgong',           'Dewgong',           'Drużyna Goha', 'holo', 'water'),
  c('raichu',            'Raichu',            'Raichu',            'Drużyna Goha', 'holo', 'electric'),
  c('arctozolt',         'Arctozolt',         'Arctozolt',         'Drużyna Goha', 'holo', 'electric'),
  c('aerodactyl',        'Aerodactyl',        'Aerodactyl',        'Drużyna Goha', 'holo', 'fighting'),
  c('riolu',             'Riolu',             'Riolu',             'Drużyna Asha', 'holo', 'fighting'),
  c('galarian_farfetchd','Farfetch\'d (Galar)','Galarian Farfetch\'d','Drużyna Asha','holo','fighting'),
  c('dracovish',         'Dracovish',         'Dracovish',         'Drużyna Asha', 'holo', 'water'),
  c('ivysaur',           'Ivysaur',           'Ivysaur',           'Drużyna Asha', 'holo', 'grass'),
  c('charmeleon',        'Charmeleon',        'Charmeleon',        'Drużyna Asha', 'holo', 'fire'),
  c('wartortle',         'Wartortle',         'Wartortle',         'Drużyna Asha', 'holo', 'water'),
  c('butterfree',        'Butterfree',        'Butterfree',        'Drużyna Asha', 'holo', 'grass'),
  c('mr_mime',           'Mr. Mime',          'Mr. Mime',          'Drużyna Asha', 'holo', 'psychic'),
  c('rotom',             'Rotom',             'Rotom',             'Drużyna Asha', 'holo', 'electric'),
  c('floragato',         'Floragato',         'Floragato',         'Horyzonty',    'holo', 'grass'),
  c('tinkatuff',         'Tinkatuff',         'Tinkatuff',         'Horyzonty',    'holo', 'fairy'),
  c('alcremie',          'Alcremie',          'Alcremie',          'Horyzonty',    'holo', 'fairy'),
  c('metagross',         'Metagross',         'Metagross',         'Horyzonty',    'holo', 'steel'),
  c('vaporeon',          'Vaporeon',          'Vaporeon',          'Eevee Squad',  'holo', 'water'),
  c('jolteon',           'Jolteon',           'Jolteon',           'Eevee Squad',  'holo', 'electric'),
  c('flareon',           'Flareon',           'Flareon',           'Eevee Squad',  'holo', 'fire'),
  c('leafeon',           'Leafeon',           'Leafeon',           'Eevee Squad',  'holo', 'grass'),
  c('glaceon',           'Glaceon',           'Glaceon',           'Eevee Squad',  'holo', 'water'),
  c('galarian_ponyta',   'Ponyta (Galar)',    'Galarian Ponyta',   'Maskotki',     'holo', 'psychic'),

  // === 🟣 V / ex (17) — główne formy bojowe ===
  c('cinderace',       'Cinderace',        'Cinderace',        'Drużyna Goha', 'ex_v', 'fire'),
  c('inteleon',        'Inteleon',         'Inteleon',         'Drużyna Goha', 'ex_v', 'water'),
  c('scizor',          'Scizor',           'Scizor',           'Drużyna Goha', 'ex_v', 'steel'),
  c('dragonite',       'Dragonite',        'Dragonite',        'Drużyna Asha', 'ex_v', 'dragon'),
  c('gengar',          'Gengar',           'Gengar',           'Drużyna Asha', 'ex_v', 'psychic'),
  c('lucario',         'Lucario',          'Lucario',          'Drużyna Asha', 'ex_v', 'fighting'),
  c('sirfetchd',       'Sirfetch\'d',      'Galarian Sirfetch\'d','Drużyna Asha','ex_v','fighting'),
  c('charizard',       'Charizard',        'Charizard',        'Drużyna Asha', 'ex_v', 'fire'),
  c('snorlax',         'Snorlax',          'Snorlax',          'Drużyna Asha', 'ex_v', 'normal'),
  c('lapras',          'Lapras',           'Lapras',           'Drużyna Asha', 'ex_v', 'water'),
  c('kingler',         'Kingler',          'Kingler',          'Drużyna Asha', 'ex_v', 'water'),
  c('captain_pikachu', 'Kapitan Pikachu',  'Pikachu',          'Horyzonty',    'ex_v', 'electric'),
  c('ceruledge',       'Ceruledge',        'Ceruledge',        'Horyzonty',    'ex_v', 'fire'),
  c('espeon',          'Espeon',           'Espeon',           'Eevee Squad',  'ex_v', 'psychic'),
  c('umbreon',         'Umbreon',          'Umbreon',          'Eevee Squad',  'ex_v', 'dark'),
  c('sylveon',         'Sylveon',          'Sylveon',          'Eevee Squad',  'ex_v', 'fairy'),
  c('pikachu_v',       'Pikachu V',        'Pikachu V',        'Promo SWSH285','ex_v', 'electric', 'swshp-SWSH285'),

  // === 🔴 FULL ART (6) — największe gwiazdy seriali ===
  c('suicune',        'Suicune',         'Suicune',          'Drużyna Goha',  'full_art', 'water'),
  c('terapagos',      'Terapagos ex',    'Terapagos ex',     'Horyzonty',     'full_art', 'normal'),
  c('mew',            'Mew',             'Mew',              'Legenda Kanto', 'full_art', 'psychic'),
  c('mewtwo',         'Mewtwo',          'Mewtwo',           'Zemsta Mewtwo', 'full_art', 'psychic'),
  c('armored_mewtwo', 'Armored Mewtwo',  'Armored Mewtwo',   'Zemsta Mewtwo', 'full_art', 'psychic', 'smp-SM228'),
  c('rayquaza',       'Czarny Rayquaza', 'Rayquaza',         'Horyzonty',     'full_art', 'dragon'),

  // === 🌟 TAG TEAM GX & GOLD (16) — podwójne/potrójne karty marzeń! ===
  c('tt_eevee_snorlax',     'Eevee & Snorlax GX',       'Eevee & Snorlax GX',       'TAG TEAM GX', 'ultra', 'normal',   'sm9-120'),
  c('tt_mewtwo_mew',        'Mewtwo & Mew GX',          'Mewtwo & Mew GX',          'TAG TEAM GX', 'ultra', 'psychic',  'sm11-71'),
  c('tt_blastoise_piplup',  'Blastoise & Piplup GX',    'Blastoise & Piplup GX',    'TAG TEAM GX', 'ultra', 'water',    'sm12-214'),
  c('tt_slowpoke_psyduck',  'Slowpoke & Psyduck GX',    'Slowpoke & Psyduck GX',    'TAG TEAM GX', 'ultra', 'water',    'sm11-35'),
  c('tt_togepi_trio',       'Togepi & Cleffa & Igglybuff GX','Togepi & Cleffa & Igglybuff GX','TAG TEAM GX','ultra','fairy','sm12-143'),
  c('tt_gengar_mimikyu',    'Gengar & Mimikyu GX',      'Gengar & Mimikyu GX',      'TAG TEAM GX', 'ultra', 'psychic',  'sm9-186'),
  c('tt_umbreon_darkrai',   'Umbreon & Darkrai GX',     'Umbreon & Darkrai GX',     'TAG TEAM GX', 'ultra', 'dark',     'sm11-125'),
  c('tt_espeon_deoxys',     'Espeon & Deoxys GX',       'Espeon & Deoxys GX',       'TAG TEAM GX', 'ultra', 'psychic',  'sm11-72'),
  c('tt_gardevoir_sylveon', 'Gardevoir & Sylveon GX',   'Gardevoir & Sylveon GX',   'TAG TEAM GX', 'ultra', 'fairy',    'sm10-205'),
  c('tt_magikarp_wailord',  'Magikarp & Wailord GX',    'Magikarp & Wailord GX',    'TAG TEAM GX', 'ultra', 'water',    'smp-SM166'),
  c('tt_raichu_alolan',     'Raichu & Alolan Raichu GX','Raichu & Alolan Raichu GX','TAG TEAM GX', 'ultra', 'electric', 'sm11-54'),
  c('tt_pikachu_zekrom',    'Pikachu & Zekrom GX',      'Pikachu & Zekrom GX',      'TAG TEAM GX', 'ultra', 'electric', 'smp-SM168'),
  c('tt_charizard_braixen', 'Charizard & Braixen GX',   'Charizard & Braixen GX',   'TAG TEAM GX', 'ultra', 'fire',     'smp-SM230'),
  c('tt_reshiram_charizard','Reshiram & Charizard GX',  'Reshiram & Charizard GX',  'TAG TEAM GX', 'ultra', 'fire',     'sm10-20'),
  c('tt_venusaur_snivy',    'Venusaur & Snivy GX',      'Venusaur & Snivy GX',      'TAG TEAM GX', 'ultra', 'grass',    'sm12-1'),
  c('tt_lopunny_jigglypuff','Mega Lopunny & Jigglypuff GX','Mega Lopunny & Jigglypuff GX','TAG TEAM GX','ultra','normal','sm12-261')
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
  const totalCopies = Object.values(owned).reduce((acc, v) => acc + Math.max(0, Number(v) || 0), 0);
  return {
    uniqueOwned,
    totalCatalog: POKEMON_CARDS_CATALOG.length,
    totalCopies,
    unopenedPacks: pet?.pokemonCards?.unopenedPacks || 0,
    pinnedCardId: pet?.pokemonCards?.pinnedCardId || null
  };
}

export function rollOnePokemonCard(minRarity = 'common') {
  const order = ['common', 'holo', 'ex_v', 'full_art', 'ultra'];
  const minIdx = Math.max(0, order.indexOf(minRarity));
  const allowedOdds = POKEMON_RARITY_ODDS.filter((o) => order.indexOf(o.id) >= minIdx);
  const pickedRarity = rollWeighted(allowedOdds.length ? allowedOdds : POKEMON_RARITY_ODDS);
  const pool = POKEMON_CARDS_CATALOG.filter((card) => card.rarity === pickedRarity.id);
  return pool.length
    ? pool[Math.floor(Math.random() * pool.length)]
    : POKEMON_CARDS_CATALOG[Math.floor(Math.random() * POKEMON_CARDS_CATALOG.length)];
}

export function grantRolledPokemonCard(card) {
  if (!card) return null;
  const rar = getPokemonRarityMeta(card.rarity);
  const res = grantPokemonCard(card.id);
  let dupCoins = 0; let dupPp = 0;
  if (!res.isNew) {
    const pet = loadPetState();
    dupCoins = rar.dupCoins; dupPp = rar.dupPp;
    pet.coins = (pet.coins || 0) + dupCoins;
    pet.powerPoints = (pet.powerPoints || 0) + dupPp;
    savePetState(pet, true);
  }
  return { card, rarityMeta: rar, isNew: res.isNew, count: res.count, dupCoins, dupPp };
}

export function openOnePokemonPack({ consumeInventory = true } = {}) {
  const pet = loadPetState();
  if (consumeInventory) {
    if ((pet.pokemonCards?.unopenedPacks || 0) <= 0) return { ok: false, reason: 'no_packs' };
    pet.pokemonCards.unopenedPacks -= 1;
    pet.pokemonCards.totalPacksOpened = (pet.pokemonCards.totalPacksOpened || 0) + 1;
    savePetState(pet, true);
  }
  const pulled = [
    grantRolledPokemonCard(rollOnePokemonCard('common')),
    grantRolledPokemonCard(rollOnePokemonCard('common')),
    grantRolledPokemonCard(rollOnePokemonCard('holo'))
  ].filter(Boolean);
  return { ok: true, pulled, pet: loadPetState() };
}

export function pinPokemonCard(cardId) {
  return setPinnedPokemonCard(cardId);
}
