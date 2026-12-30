/**
 * Królestwo Leny v14.0 — Katalog 56 Prawdziwych Kart Pokémon (Horyzonty + 1. Seria / Zemsta Mewtwo)
 * Obrazy HD pobierane automatycznie przez GitHub Actions do ./assets/cards/<id>.webp (100% offline!)
 * Duplikaty automatycznie dają 🪙 Monety + ⚡ Punkty Mocy.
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
  normal:   { ico: '⭐', label: 'Normalny',    col: '#e2e8f0' }
});

function c(id, name, tcgQuery, series, rarity, type, tcgId = '') {
  return Object.freeze({
    id, name, tcgQuery, tcgId, series,
    seriesLabel: series === 'horyzonty' ? 'Pokémon Horyzonty' : '1. Seria / Mewtwo',
    rarity, type,
    img: `./assets/cards/${id}.webp`
  });
}

export const POKEMON_CARDS_CATALOG = Object.freeze([
  // === POKÉMON HORYZONTY (20 popularnych kart z serialu Netflix!) ===
  c('sprigatito',      'Sprigatito',      'Sprigatito',      'horyzonty', 'common',   'grass'),
  c('fuecoco',         'Fuecoco',         'Fuecoco',         'horyzonty', 'common',   'fire'),
  c('quaxly',          'Quaxly',          'Quaxly',          'horyzonty', 'common',   'water'),
  c('pawmi',           'Pawmi',           'Pawmi',           'horyzonty', 'common',   'electric'),
  c('tinkatink',       'Tinkatink',       'Tinkatink',       'horyzonty', 'common',   'fairy'),
  c('fidough',         'Fidough',         'Fidough',         'horyzonty', 'common',   'fairy'),
  c('hattrem',         'Hattrem',         'Hattrem',         'horyzonty', 'common',   'psychic'),
  c('gimmighoul',      'Gimmighoul',      'Gimmighoul',      'horyzonty', 'common',   'psychic'),
  c('kilowattrel',     'Kilowattrel',     'Kilowattrel',     'horyzonty', 'common',   'electric'),
  c('floragato',       'Floragato',       'Floragato',       'horyzonty', 'holo',     'grass'),
  c('crocalor',        'Crocalor',        'Crocalor',        'horyzonty', 'holo',     'fire'),
  c('quaxwell',        'Quaxwell',        'Quaxwell',        'horyzonty', 'holo',     'water'),
  c('captain_pikachu', 'Captain Pikachu', 'Pikachu',         'horyzonty', 'holo',     'electric'),
  c('armarouge',       'Armarouge',       'Armarouge',       'horyzonty', 'holo',     'fire'),
  c('ceruledge',       'Ceruledge',       'Ceruledge',       'horyzonty', 'ex_v',     'fire'),
  c('meowscarada_ex',  'Meowscarada ex',  'Meowscarada ex',  'horyzonty', 'ex_v',     'grass'),
  c('skeledirge_ex',   'Skeledirge ex',   'Skeledirge ex',   'horyzonty', 'ex_v',     'fire'),
  c('quaquaval_ex',    'Quaquaval ex',    'Quaquaval ex',    'horyzonty', 'ex_v',     'water'),
  c('terapagos_ex',    'Terapagos ex',    'Terapagos ex',    'horyzonty', 'full_art', 'normal'),
  c('rayquaza',        'Rayquaza',        'Rayquaza',        'horyzonty', 'ultra',    'dragon'),

  // === 1. SERIA & ZEMSTA MEWTWO (36 klasycznych ulubieńców!) ===
  c('pikachu',         'Pikachu',         'Pikachu',         'klasyk',    'common',   'electric'),
  c('bulbasaur',       'Bulbasaur',       'Bulbasaur',       'klasyk',    'common',   'grass'),
  c('ivysaur',         'Ivysaur',         'Ivysaur',         'klasyk',    'common',   'grass'),
  c('charmander',      'Charmander',      'Charmander',      'klasyk',    'common',   'fire'),
  c('charmeleon',      'Charmeleon',      'Charmeleon',      'klasyk',    'common',   'fire'),
  c('squirtle',        'Squirtle',        'Squirtle',        'klasyk',    'common',   'water'),
  c('wartortle',       'Wartortle',       'Wartortle',       'klasyk',    'common',   'water'),
  c('eevee',           'Eevee',           'Eevee',           'klasyk',    'common',   'normal'),
  c('jigglypuff',      'Jigglypuff',      'Jigglypuff',      'klasyk',    'common',   'fairy'),
  c('clefairy',        'Clefairy',        'Clefairy',        'klasyk',    'common',   'fairy'),
  c('psyduck',         'Psyduck',         'Psyduck',         'klasyk',    'common',   'water'),
  c('meowth',          'Meowth',          'Meowth',          'klasyk',    'common',   'normal'),
  c('togepi',          'Togepi',          'Togepi',          'klasyk',    'common',   'fairy'),
  c('vulpix',          'Vulpix',          'Vulpix',          'klasyk',    'common',   'fire'),
  c('growlithe',       'Growlithe',       'Growlithe',       'klasyk',    'common',   'fire'),
  c('ponyta',          'Ponyta',          'Ponyta',          'klasyk',    'common',   'fire'),
  c('butterfree',      'Butterfree',      'Butterfree',      'klasyk',    'common',   'grass'),
  c('chansey',         'Chansey',         'Chansey',         'klasyk',    'common',   'normal'),
  c('raichu',          'Raichu',          'Raichu',          'klasyk',    'holo',     'electric'),
  c('vaporeon',        'Vaporeon',        'Vaporeon',        'klasyk',    'holo',     'water'),
  c('jolteon',         'Jolteon',         'Jolteon',         'klasyk',    'holo',     'electric'),
  c('flareon',         'Flareon',         'Flareon',         'klasyk',    'holo',     'fire'),
  c('ninetales',       'Ninetales',       'Ninetales',       'klasyk',    'holo',     'fire'),
  c('arcanine',        'Arcanine',        'Arcanine',        'klasyk',    'holo',     'fire'),
  c('snorlax',         'Snorlax',         'Snorlax',         'klasyk',    'holo',     'normal'),
  c('lapras',          'Lapras',          'Lapras',          'klasyk',    'holo',     'water'),
  c('gengar',          'Gengar',          'Gengar',          'klasyk',    'holo',     'psychic'),
  c('dragonite',       'Dragonite',       'Dragonite',       'klasyk',    'holo',     'dragon'),
  c('venusaur',        'Venusaur',        'Venusaur',        'klasyk',    'ex_v',     'grass'),
  c('blastoise',       'Blastoise',       'Blastoise',       'klasyk',    'ex_v',     'water'),
  c('pikachu_v',       'Pikachu V',       'Pikachu V',       'klasyk',    'ex_v',     'electric', 'swshp-SWSH285'),
  c('lucario',         'Lucario',         'Lucario',         'klasyk',    'ex_v',     'steel'),
  c('sylveon',         'Sylveon',         'Sylveon',         'klasyk',    'full_art', 'fairy'),
  c('umbreon',         'Umbreon',         'Umbreon',         'klasyk',    'full_art', 'dark'),
  c('charizard',       'Charizard',       'Charizard',       'klasyk',    'full_art', 'fire'),
  c('mewtwo',          'Mewtwo',          'Mewtwo',          'klasyk',    'ultra',    'psychic'),
  c('mew',             'Mew',             'Mew',             'klasyk',    'ultra',    'psychic')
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
  const chosen = pool.length
    ? pool[Math.floor(Math.random() * pool.length)]
    : POKEMON_CARDS_CATALOG[Math.floor(Math.random() * POKEMON_CARDS_CATALOG.length)];
  return chosen;
}

export function grantRolledPokemonCard(card) {
  if (!card) return null;
  const rar = getPokemonRarityMeta(card.rarity);
  const res = grantPokemonCard(card.id);
  let dupCoins = 0; let dupPp = 0;
  if (!res.isNew) {
    const pet = loadPetState();
    dupCoins = rar.dupCoins;
    dupPp = rar.dupPp;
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
  // 3 karty w boosterze: 2x zwykły los, 1x gwarantowane min. HOLO (emocje jak w Pokémon TCG!)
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
