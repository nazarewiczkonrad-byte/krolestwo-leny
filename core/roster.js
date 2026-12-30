/**
 * Królestwo Leny v14.0 — Czysta Logika Bohaterów, Pomocników, Skinów, Pucharków, Rekordów i Sztuczek
 * Ulepszanie Mocy 1->11 za ⚡ Punkty Mocy + 🪙 Monety | Zapis w pet.roster (JSONB Supabase)
 */

import { clamp, loadPetState, savePetState } from './storage.js';
import { addDropShards, addChaosDrop, addPokemonPack } from './petstate.js';
import {
  getUpgradeRequirements, ABILITY_UNLOCK_COSTS, RECORD_MILESTONES,
  getTrophyRank, getNextTrophyRank
} from './economy.js';

export const RARITY_INFO = Object.freeze({
  starter:   { label: 'STARTOWY',   col: '#93c5fd', bg: '#1e3a8a', cls: 'sc-rar-rare' },
  rare:      { label: 'RZADKI',     col: '#4ade80', bg: '#14532d', cls: 'sc-rar-common' },
  epic:      { label: 'EPICKI',     col: '#c084fc', bg: '#581c87', cls: 'sc-rar-epic' },
  mythic:    { label: 'MITYCZNY',   col: '#fb7185', bg: '#881337', cls: 'sc-rar-mythic' },
  legendary: { label: 'LEGENDARNY', col: '#ffe84d', bg: '#78350f', cls: 'sc-rar-legendary' }
});

export const HEROES_CATALOG = Object.freeze([
  {
    id: 'lena',
    role: 'BOHATERKA',
    name: 'Lena',
    ico: '👧',
    rarity: 'starter',
    unlockEmeralds: 0,
    superName: 'GWIEZDNA FUZJA',
    gadgetName: 'Różowe Okulary Mocy',
    hyperName: 'Tęczowa Hiper Aura',
    baseStats: { agility: 3, focus: 4, heart: 4 },
    skins: [
      { id: 'lena_base',  name: 'Lena Codzienna',   ico: '👧', price: 0,   rarity: 'starter',   img: './assets/img/lena_base.png' },
      { id: 'lena_fairy', name: 'Lena Wróżka',      ico: '🧚‍♀️', price: 220, rarity: 'epic',      img: './assets/img/skin_lena_fairy.png' },
      { id: 'lena_royal', name: 'Księżniczka Lena', ico: '👸', price: 340, rarity: 'mythic',    img: './assets/img/skin_lena_royal.png' },
      { id: 'lena_astro', name: 'Astro Lena',       ico: '👩‍🚀', price: 480, rarity: 'legendary', img: './assets/img/skin_lena_astro.png' }
    ]
  },
  {
    id: 'tata',
    role: 'BOHATER',
    name: 'Tata',
    ico: '🧔',
    rarity: 'epic',
    unlockEmeralds: 220,
    superName: 'TURBO WSPARCIE',
    gadgetName: 'Tarcza Rodziny',
    hyperName: 'Złota Odwaga',
    baseStats: { agility: 3, focus: 3, heart: 5 },
    skins: [
      { id: 'tata_base',   name: 'Tata Klasyczny',  ico: '🧔', price: 0,   rarity: 'epic',      img: './assets/img/tata_base.png' },
      { id: 'tata_racer',  name: 'Tata Rajdowiec',  ico: '🏎️', price: 180, rarity: 'epic',      img: './assets/img/skin_tata_racer.png' },
      { id: 'tata_knight', name: 'Tata Rycerz',     ico: '🛡️', price: 320, rarity: 'legendary', img: './assets/img/skin_tata_knight.png' }
    ]
  },
  {
    id: 'mama',
    role: 'BOHATERKA',
    name: 'Mama',
    ico: '👩',
    rarity: 'mythic',
    unlockEmeralds: 340,
    superName: 'AURA SERCA',
    gadgetName: 'Promień Spokoju',
    hyperName: 'Gwiazda Ciepła',
    baseStats: { agility: 4, focus: 4, heart: 5 },
    skins: [
      { id: 'mama_base',  name: 'Mama Codzienna',   ico: '👩', price: 0,   rarity: 'mythic',    img: './assets/img/mama_base.png' },
      { id: 'mama_queen', name: 'Królowa Gwiazd',   ico: '👑', price: 360, rarity: 'legendary', img: './assets/img/skin_mama_queen.png' }
    ]
  },
  {
    id: 'astra',
    role: 'BOHATERKA',
    name: 'Astra',
    ico: '🌟',
    rarity: 'legendary',
    unlockEmeralds: 520,
    superName: 'DESZCZ EMERALDÓW',
    gadgetName: 'Kosmiczny Skok',
    hyperName: 'Supernowa',
    baseStats: { agility: 5, focus: 5, heart: 4 },
    skins: [
      { id: 'astra_base', name: 'Księżniczka Astra', ico: '🌟', price: 0, rarity: 'legendary', img: './assets/img/astra_base.png' }
    ]
  }
]);

export const HELPERS_CATALOG = Object.freeze([
  {
    id: 'piorun',
    role: 'POMOCNIK',
    name: 'Piorun',
    accName: 'Pioruna',
    ico: '🐶',
    rarity: 'starter',
    unlockEmeralds: 0,
    superName: 'RADOSNY SKOK',
    gadgetName: 'Biały Piorun',
    hyperName: 'Błyskawica Przyjaźni',
    baseStats: { agility: 4, focus: 3, heart: 5 },
    skins: [
      { id: 'piorun_base',   name: 'Piorun Naturalny',  ico: '🐶', price: 0,   rarity: 'starter',   img: './assets/img/piorun_base.png' },
      { id: 'piorun_super',  name: 'Super Piorun',      ico: '🦸', price: 140, rarity: 'rare',      img: './assets/img/skin_piorun_super.png' },
      { id: 'piorun_prince', name: 'Książę Piorun',     ico: '👑', price: 260, rarity: 'epic',      img: './assets/img/skin_piorun_prince.png' },
      { id: 'piorun_astro',  name: 'Kosmiczny Piorun',  ico: '🚀', price: 420, rarity: 'legendary', img: './assets/img/skin_piorun_astro.png' }
    ]
  },
  {
    id: 'kicaj',
    role: 'POMOCNIK',
    name: 'Kicaj',
    accName: 'Kicaja',
    ico: '🐰',
    rarity: 'rare',
    unlockEmeralds: 140,
    superName: 'SPRĘŻYSTY SUS',
    gadgetName: 'Uszy Radaru',
    hyperName: 'Turbo Marchewka',
    baseStats: { agility: 5, focus: 3, heart: 3 },
    skins: [
      { id: 'kicaj_base',   name: 'Króliczek Kicaj', ico: '🐰', price: 0,   rarity: 'rare', img: './assets/img/kicaj_base.png' },
      { id: 'kicaj_sakura', name: 'Sakura Kicaj',    ico: '🌸', price: 180, rarity: 'epic', img: './assets/img/skin_kicaj_sakura.png' }
    ]
  },
  {
    id: 'lisek',
    role: 'POMOCNIK',
    name: 'Iskierka',
    accName: 'Iskierkę',
    ico: '🦊',
    rarity: 'epic',
    unlockEmeralds: 260,
    superName: 'OGNISTY OGON',
    gadgetName: 'Złoty Refleks',
    hyperName: 'Kometa Lasu',
    baseStats: { agility: 5, focus: 4, heart: 3 },
    skins: [
      { id: 'lisek_base', name: 'Lisek Iskierka', ico: '🦊', price: 0,   rarity: 'epic',      img: './assets/img/lisek_base.png' },
      { id: 'lisek_gold', name: 'Złoty Lisek',    ico: '✨', price: 320, rarity: 'legendary', img: './assets/img/skin_lisek_gold.png' }
    ]
  },
  {
    id: 'smoczek',
    role: 'POMOCNIK',
    name: 'Emerald',
    accName: 'Emeralda',
    ico: '🐲',
    rarity: 'legendary',
    unlockEmeralds: 480,
    superName: 'SZMARAGDOWY LOT',
    gadgetName: 'Smocze Iskry',
    hyperName: 'Przebudzenie Smoka',
    baseStats: { agility: 5, focus: 5, heart: 5 },
    skins: [
      { id: 'smoczek_base',   name: 'Smoczek Emerald',  ico: '🐲', price: 0,   rarity: 'legendary', img: './assets/img/smoczek_base.png' },
      { id: 'smoczek_cosmic', name: 'Kosmiczny Smok',   ico: '🌌', price: 420, rarity: 'legendary', img: './assets/img/skin_smoczek_cosmic.png' }
    ]
  }
]);

export const PAIR_TRICKS_CATALOG = Object.freeze([
  { id: 'duo_wave',   name: 'Wspólne Machanie', shortName: 'Machanie',   ico: '👋', priceCoins: 0,   rarity: 'starter',   durationMs: 1550 },
  { id: 'pet_helper', name: 'Pogłaszcz Pupila', shortName: 'Głaskanie',  ico: '🤍', priceCoins: 120, rarity: 'rare',      durationMs: 2250, useHelperAcc: true },
  { id: 'high_paw',   name: 'Przybij Łapkę',    shortName: 'Piątka',     ico: '🖐️', priceCoins: 240, rarity: 'epic',      durationMs: 1750 },
  { id: 'duo_dance',  name: 'Wspólny Taniec',   shortName: 'Taniec',     ico: '💃', priceCoins: 380, rarity: 'mythic',    durationMs: 2400 },
  { id: 'super_pose', name: 'Super Poza',       shortName: 'Super Poza', ico: '⭐', priceCoins: 550, rarity: 'legendary', durationMs: 2100 }
]);

export function getCatalogByGroup(group) {
  return group === 'helpers' ? HELPERS_CATALOG : HEROES_CATALOG;
}

export function getCharMeta(group, id) {
  return getCatalogByGroup(group).find((x) => x.id === id) || null;
}

export function getCharState(pet, group, id) {
  const meta = getCharMeta(group, id);
  const bucket = pet?.roster?.[group === 'helpers' ? 'helpers' : 'heroes'] || {};
  const raw = bucket[id];
  const defSkin = meta?.skins?.[0]?.id || `${id}_base`;
  if (!raw) {
    return {
      unlocked: Boolean(meta && meta.unlockEmeralds === 0),
      power: 1, skin: defSkin, ownedSkins: [defSkin],
      trophies: 0, bestTrophies: 0, winStreak: 0, wins: 0, prestige: 0,
      gadget: false, starPower: false, hyperAura: false
    };
  }
  const ownedSkins = Array.isArray(raw.ownedSkins) && raw.ownedSkins.length ? [...new Set(raw.ownedSkins)] : [defSkin];
  if (!ownedSkins.includes(defSkin)) ownedSkins.unshift(defSkin);
  const trophies = Math.max(0, Math.floor(Number(raw.trophies) || 0));
  return {
    unlocked: Boolean(raw.unlocked),
    power: Math.round(clamp(raw.power, 1, 11, 1)),
    skin: ownedSkins.includes(raw.skin) ? raw.skin : defSkin,
    ownedSkins,
    trophies,
    bestTrophies: Math.max(trophies, Math.floor(Number(raw.bestTrophies) || 0)),
    winStreak: Math.max(0, Math.floor(Number(raw.winStreak) || 0)),
    wins: Math.max(0, Math.floor(Number(raw.wins) || 0)),
    prestige: Math.max(0, Math.floor(Number(raw.prestige) || 0)),
    gadget: Boolean(raw.gadget),
    starPower: Boolean(raw.starPower),
    hyperAura: Boolean(raw.hyperAura)
  };
}

export function getCharacterRankInfo(trophies = 0) {
  const rank = getTrophyRank(trophies);
  const next = getNextTrophyRank(trophies);
  const min = rank.min;
  const max = next ? next.min : Math.max(1000, trophies);
  const pct = next ? Math.min(100, Math.round(((trophies - min) / Math.max(1, max - min)) * 100)) : 100;
  return { rank, next, min, max, pct };
}

export function getActiveHeroAndHelper(pet = loadPetState()) {
  const heroId = pet?.roster?.activeHero || 'lena';
  const helperId = pet?.roster?.activeHelper || 'piorun';
  const heroMeta = getCharMeta('heroes', heroId) || HEROES_CATALOG[0];
  const helperMeta = getCharMeta('helpers', helperId) || HELPERS_CATALOG[0];
  const heroState = getCharState(pet, 'heroes', heroMeta.id);
  const helperState = getCharState(pet, 'helpers', helperMeta.id);
  const heroSkin = heroMeta.skins.find((s) => s.id === heroState.skin) || heroMeta.skins[0];
  const helperSkin = helperMeta.skins.find((s) => s.id === helperState.skin) || helperMeta.skins[0];
  return { heroMeta, heroState, heroSkin, helperMeta, helperState, helperSkin };
}

export function countGroupOwned(pet, group) {
  const list = getCatalogByGroup(group);
  return { own: list.filter((c) => getCharState(pet, group, c.id).unlocked).length, tot: list.length };
}

export function selectActiveCharacter(group, id) {
  const pet = loadPetState();
  const st = getCharState(pet, group, id);
  if (!st.unlocked) return { ok: false, pet };
  const key = group === 'helpers' ? 'helpers' : 'heroes';
  pet.roster[key][id] = st;
  if (group === 'helpers') {
    pet.roster.activeHelper = id;
    const meta = getCharMeta('helpers', id);
    if (meta) pet.petName = meta.name;
  } else pet.roster.activeHero = id;
  return { ok: true, pet: savePetState(pet, true) };
}

export function unlockCharacter(group, id) {
  const meta = getCharMeta(group, id);
  if (!meta) return { ok: false, reason: 'not_found' };
  const pet = loadPetState();
  const st = getCharState(pet, group, id);
  if (st.unlocked) return { ok: false, reason: 'already_owned', pet };
  if (pet.emeralds < meta.unlockEmeralds) return { ok: false, reason: 'no_emeralds', pet };
  pet.emeralds -= meta.unlockEmeralds;
  const key = group === 'helpers' ? 'helpers' : 'heroes';
  pet.roster[key][id] = { ...st, unlocked: true, power: 1 };
  if (group === 'helpers') { pet.roster.activeHelper = id; pet.petName = meta.name; }
  else pet.roster.activeHero = id;
  return { ok: true, pet: savePetState(pet, true) };
}

export function upgradeCharacterPower(group, id) {
  const pet = loadPetState();
  const st = getCharState(pet, group, id);
  if (!st.unlocked || st.power >= 11) return { ok: false, reason: 'max_or_locked', pet };
  const req = getUpgradeRequirements(st.power);
  if (!req) return { ok: false, reason: 'max_or_locked', pet };
  if ((pet.powerPoints || 0) < req.pp) return { ok: false, reason: 'no_pp', pet, cost: req.coins, ppCost: req.pp };
  if ((pet.coins || 0) < req.coins) return { ok: false, reason: 'no_coins', pet, cost: req.coins, ppCost: req.pp };
  pet.powerPoints -= req.pp;
  pet.coins -= req.coins;
  const key = group === 'helpers' ? 'helpers' : 'heroes';
  pet.roster[key][id] = { ...st, power: st.power + 1 };
  return { ok: true, newPower: st.power + 1, cost: req.coins, ppCost: req.pp, pet: savePetState(pet, true) };
}

export function unlockCharacterAbility(group, id, slot) {
  const rule = ABILITY_UNLOCK_COSTS[slot];
  if (!rule) return { ok: false, reason: 'bad_slot' };
  const pet = loadPetState();
  const st = getCharState(pet, group, id);
  if (!st.unlocked || st[slot]) return { ok: false, reason: 'already_or_locked', pet };
  if (st.power < rule.minPower) return { ok: false, reason: 'low_power', minPower: rule.minPower, pet };
  if ((pet.coins || 0) < rule.coins) return { ok: false, reason: 'no_coins', cost: rule.coins, pet };
  pet.coins -= rule.coins;
  const key = group === 'helpers' ? 'helpers' : 'heroes';
  pet.roster[key][id] = { ...st, [slot]: true };
  return { ok: true, slot, cost: rule.coins, pet: savePetState(pet, true) };
}

export function getUnclaimedRecordsForChar(pet, group, id) {
  const st = getCharState(pet, group, id);
  const claimed = new Set(pet?.recordsClaimed || []);
  return RECORD_MILESTONES.filter((m) => st.wins >= m.wins && !claimed.has(`${id}:${m.wins}`));
}

export function claimRecordMilestone(group, id, winsTarget) {
  const m = RECORD_MILESTONES.find((x) => x.wins === Number(winsTarget));
  if (!m) return null;
  const pet = loadPetState();
  const st = getCharState(pet, group, id);
  const key = `${id}:${m.wins}`;
  if (st.wins < m.wins || (pet.recordsClaimed || []).includes(key)) return null;
  pet.recordsClaimed.push(key);
  pet.coins = (pet.coins || 0) + (m.coins || 0);
  pet.powerPoints = (pet.powerPoints || 0) + (m.pp || 0);
  if (m.emeralds) pet.emeralds = (pet.emeralds || 0) + m.emeralds;
  savePetState(pet, true);
  if (m.drop) addDropShards(7, { level: 7, stars: 3 });
  if (m.chaos) addChaosDrop(`record_${id}`);
  if (m.pack) addPokemonPack(m.pack);
  return { milestone: m, pet: loadPetState() };
}

export function unlockOrEquipSkin(group, id, skinId) {
  const meta = getCharMeta(group, id);
  const skin = meta?.skins?.find((s) => s.id === skinId);
  if (!meta || !skin) return { ok: false };
  const pet = loadPetState();
  const st = getCharState(pet, group, id);
  if (!st.unlocked) return { ok: false, reason: 'char_locked', pet };
  const key = group === 'helpers' ? 'helpers' : 'heroes';
  if (st.ownedSkins.includes(skinId) || skin.price === 0) {
    pet.roster[key][id] = { ...st, skin: skinId };
    return { ok: true, bought: false, pet: savePetState(pet, true) };
  }
  if (pet.emeralds < skin.price) return { ok: false, reason: 'no_emeralds', pet };
  pet.emeralds -= skin.price;
  pet.roster[key][id] = { ...st, skin: skinId, ownedSkins: [...st.ownedSkins, skinId] };
  return { ok: true, bought: true, pet: savePetState(pet, true) };
}

export function getPairTrickMeta(trickId) {
  return PAIR_TRICKS_CATALOG.find((t) => t.id === trickId) || PAIR_TRICKS_CATALOG[0];
}

export function getPairTrickDisplayName(trick, helperMeta = null) {
  if (!trick) return 'Wspólna Sztuczka';
  if (trick.useHelperAcc && helperMeta) return `Pogłaszcz ${helperMeta.accName || helperMeta.name}`;
  return trick.name;
}

export function getPairTricksState(pet = loadPetState()) {
  const rawList = Array.isArray(pet?.roster?.unlockedPairTricks) ? pet.roster.unlockedPairTricks : ['duo_wave'];
  const unlocked = [...new Set(['duo_wave', ...rawList.filter((id) => PAIR_TRICKS_CATALOG.some((t) => t.id === id))])];
  const active = unlocked.includes(pet?.roster?.activePairTrick) ? pet.roster.activePairTrick : unlocked[0];
  return { unlocked, active, ownedCount: unlocked.length, totalCount: PAIR_TRICKS_CATALOG.length };
}

export function selectActivePairTrick(trickId) {
  const meta = PAIR_TRICKS_CATALOG.find((t) => t.id === trickId);
  if (!meta) return { ok: false, reason: 'not_found' };
  const pet = loadPetState();
  const st = getPairTricksState(pet);
  if (!st.unlocked.includes(trickId)) return { ok: false, reason: 'locked', pet };
  pet.roster.activePairTrick = trickId;
  return { ok: true, trick: meta, pet: savePetState(pet, true) };
}

export function unlockPairTrick(trickId) {
  const meta = PAIR_TRICKS_CATALOG.find((t) => t.id === trickId);
  if (!meta) return { ok: false, reason: 'not_found' };
  const pet = loadPetState();
  const st = getPairTricksState(pet);
  if (st.unlocked.includes(trickId) || meta.priceCoins === 0) {
    pet.roster.activePairTrick = trickId;
    return { ok: true, bought: false, trick: meta, pet: savePetState(pet, true) };
  }
  if ((pet.coins || 0) < meta.priceCoins) return { ok: false, reason: 'no_coins', cost: meta.priceCoins, pet };
  pet.coins -= meta.priceCoins;
  pet.roster.unlockedPairTricks = [...st.unlocked, trickId];
  pet.roster.activePairTrick = trickId;
  return { ok: true, bought: true, cost: meta.priceCoins, trick: meta, pet: savePetState(pet, true) };
}

export function recordPairTrickPlayed(trickId) {
  const pet = loadPetState();
  const st = getPairTricksState(pet);
  if (st.unlocked.includes(trickId)) pet.roster.activePairTrick = trickId;
  pet.isSleeping = false;
  pet.mood = Math.min(100, (pet.mood || 80) + 4);
  if (pet.daily) pet.daily.petInteractionsToday = (pet.daily.petInteractionsToday || 0) + 1;
  return savePetState(pet, true);
}
