/**
 * Królestwo Leny v5.5 — Potrzeby Pupila jak w prawdziwym Pou (odmowa gdy pełny!)
 * Krok 8.1 | Bezsłowna komunikacja, 1 darmowe jabłko dziennie, zero body-shamingu
 */

import {
  clamp,
  getTodayKey,
  loadPetState,
  savePetState
} from './storage.js';

export const FOOD_CATALOG = Object.freeze([
  // Zdrowe — sycą, dodają energii i pomagają być zwinnym (-pulchność)
  { id: 'food_apple',    group: 'healthy', ico: '🍏', name: 'Jabłuszko', price: 3,  hunger: 18, energy: 6,  mood: 6,  chub: -7, freeDaily: true },
  { id: 'food_water',    group: 'healthy', ico: '💧', name: 'Woda',      price: 2,  hunger: 8,  energy: 10, mood: 4,  chub: -5 },
  { id: 'food_carrot',   group: 'healthy', ico: '🥕', name: 'Marchewka', price: 3,  hunger: 16, energy: 8,  mood: 5,  chub: -9 },
  { id: 'food_soup',     group: 'healthy', ico: '🥣', name: 'Zupka',     price: 5,  hunger: 28, energy: 12, mood: 8,  chub: -6 },
  { id: 'food_smoothie', group: 'healthy', ico: '🫐', name: 'Koktajl',   price: 6,  hunger: 22, energy: 16, mood: 12, chub: -8 },

  // Smakołyki — dużo radości i śmieszny okrąglutki Pączuś (+pulchność)
  { id: 'food_cupcake',  group: 'treat',   ico: '🧁', name: 'Babeczka',  price: 7,  hunger: 20, energy: 4,  mood: 16, chub: 14 },
  { id: 'food_donut',    group: 'treat',   ico: '🍩', name: 'Pączek',    price: 9,  hunger: 24, energy: 2,  mood: 18, chub: 18 },
  { id: 'food_pizza',    group: 'treat',   ico: '🍕', name: 'Pizza',     price: 11, hunger: 32, energy: 5,  mood: 15, chub: 16 },
  { id: 'food_icecream', group: 'treat',   ico: '🍦', name: 'Lody',      price: 10, hunger: 18, energy: 2,  mood: 20, chub: 15 }
]);

export function getFoodById(foodId) {
  return FOOD_CATALOG.find((f) => f.id === foodId) || null;
}

export function isFreeAppleAvailable(pet = loadPetState()) {
  return pet.freeAppleDate !== getTodayKey();
}

export function getFoodEffectivePrice(food, pet = loadPetState()) {
  if (!food) return 0;
  if (food.freeDaily && isFreeAppleAvailable(pet)) return 0;
  return food.price;
}

export function canAffordFood(foodId, pet = loadPetState()) {
  const f = getFoodById(foodId);
  if (!f) return false;
  return pet.emeralds >= getFoodEffectivePrice(f, pet);
}

export function getBodyShapeInfo(chubbiness = 28) {
  const c = clamp(chubbiness, 0, 100, 28);
  if (c >= 70) return { key: 'chubby', label: 'Pulchniutki Pączuś', ico: '🎈' };
  if (c >= 40) return { key: 'soft',   label: 'W sam raz!',         ico: '😊' };
  return { key: 'fit', label: 'Zwinny i lekki', ico: '⚡' };
}

export function applyLazyNeedsDecay(rawPet = loadPetState()) {
  const now = Date.now();
  const prev = Number(rawPet.lastNeedsTickAt) || now;
  const elapsedHours = clamp((now - prev) / 3600000, 0, 24, 0);
  if (elapsedHours < 0.03) return rawPet;

  const pet = { ...rawPet };
  pet.hunger = Math.round(clamp(pet.hunger - elapsedHours * 3.5, 25, 100, 82));
  pet.hygiene = Math.round(clamp(pet.hygiene - elapsedHours * 2.2, 30, 100, 90));
  pet.mood = Math.round(clamp(pet.mood - elapsedHours * 1.2, 45, 100, 95));

  if (pet.isSleeping) {
    pet.energy = Math.round(clamp(pet.energy + elapsedHours * 24, 25, 100, 100));
    if (pet.energy >= 100) pet.isSleeping = false;
  } else {
    pet.energy = Math.round(clamp(pet.energy - elapsedHours * 2.0, 25, 100, 90));
  }

  const targetDirt = pet.hygiene >= 82 ? 0 : (pet.hygiene >= 65 ? 1 : (pet.hygiene >= 48 ? 2 : (pet.hygiene >= 36 ? 3 : 4)));
  pet.dirtSpots = Math.max(pet.dirtSpots || 0, targetDirt);
  pet.lastNeedsTickAt = now;
  return savePetState(pet, false);
}

/**
 * Karmienie pupila:
 * - Jeśli brzuszek pełny (>= 98%): zwraca { ok: false, full: true } -> pupil kręci głową „nie”!
 */
export function feedPet(foodId, opts = {}) {
  const food = getFoodById(foodId);
  if (!food) return { ok: false, full: false, noMoney: false, msg: '❓' };

  const pet = applyLazyNeedsDecay(loadPetState());
  if (!opts.force && pet.hunger >= 98) {
    return { ok: false, full: true, noMoney: false, pet, msg: '🙅' };
  }

  const cost = getFoodEffectivePrice(food, pet);
  if (pet.emeralds < cost) {
    return { ok: false, full: false, noMoney: true, pet, msg: `💎 ${cost}` };
  }

  pet.emeralds -= cost;
  if (food.freeDaily && cost === 0) pet.freeAppleDate = getTodayKey();
  pet.isSleeping = false;
  pet.hunger = Math.round(clamp(pet.hunger + food.hunger, 25, 100, 100));
  pet.energy = Math.round(clamp(pet.energy + food.energy, 25, 100, 100));
  pet.mood = Math.round(clamp(pet.mood + food.mood, 40, 100, 100));
  pet.chubbiness = Math.round(clamp(pet.chubbiness + food.chub, 0, 100, 28));
  pet.lastNeedsTickAt = Date.now();
  pet.daily.fedToday = (pet.daily.fedToday || 0) + 1;
  pet.daily.petInteractionsToday = (pet.daily.petInteractionsToday || 0) + 1;

  const saved = savePetState(pet, true);
  return { ok: true, full: false, noMoney: false, pet: saved, anim: 'feed', foodIco: food.ico, isTreat: food.chub > 0 };
}

export function finishPetBath() {
  const pet = applyLazyNeedsDecay(loadPetState());
  const wasDirty = pet.hygiene < 95 || pet.dirtSpots > 0;
  pet.hygiene = 100;
  pet.dirtSpots = 0;
  pet.mood = Math.round(clamp(pet.mood + (wasDirty ? 10 : 4), 40, 100, 100));
  pet.lastNeedsTickAt = Date.now();
  pet.daily.washedToday = (pet.daily.washedToday || 0) + 1;
  pet.daily.petInteractionsToday = (pet.daily.petInteractionsToday || 0) + 1;
  if (wasDirty) pet.xp += 6;
  const saved = savePetState(pet, true);
  return { ok: true, pet: saved, anim: 'clean' };
}

export function togglePetSleep() {
  const pet = applyLazyNeedsDecay(loadPetState());
  pet.isSleeping = !pet.isSleeping;
  if (pet.isSleeping) pet.daily.sleptToday = (pet.daily.sleptToday || 0) + 1;
  pet.lastNeedsTickAt = Date.now();
  return { ok: true, pet: savePetState(pet, true) };
}

export function tickActiveSleepBoost(dtSec) {
  const pet = loadPetState();
  if (!pet.isSleeping || pet.energy >= 100) return pet;
  pet.energy = clamp(pet.energy + dtSec * 3.5, 25, 100, 100);
  if (pet.energy >= 100) { pet.energy = 100; pet.isSleeping = false; }
  pet.lastNeedsTickAt = Date.now();
  return savePetState(pet, false);
}

export function recordBallBounce() {
  const pet = applyLazyNeedsDecay(loadPetState());
  pet.isSleeping = false;
  pet.chubbiness = Math.round(clamp(pet.chubbiness - 4, 0, 100, 28));
  pet.mood = Math.round(clamp(pet.mood + 4, 40, 100, 100));
  pet.energy = Math.round(clamp(pet.energy - 1, 25, 100, 90));
  pet.lastNeedsTickAt = Date.now();
  pet.daily.ballBouncesToday = (pet.daily.ballBouncesToday || 0) + 1;
  pet.daily.petInteractionsToday = (pet.daily.petInteractionsToday || 0) + 1;
  return savePetState(pet, false);
}

/**
 * Zwraca WYŁĄCZNIE 1 ikonkę do bezsłownej chmurki myśli nad pupilem (null = szczęśliwy bez chmurki!).
 */
export function getNeedThoughtIcon(pet) {
  if (pet.isSleeping) return null;
  if (pet.hygiene < 58 || pet.dirtSpots >= 2) return '🫧';
  if (pet.hunger < 58) return '🍏';
  if (pet.energy < 48) return '🌙';
  if (pet.chubbiness >= 74) return '⚽';
  return null;
}

export function getNeedHintLine(pet) {
  const ico = getNeedThoughtIcon(pet);
  return ico || '💛';
}
