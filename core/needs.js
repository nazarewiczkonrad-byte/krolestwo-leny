/**
 * Królestwo Leny v5.0 — Żywe potrzeby Pupila jak w Pou (Głód, Czystość, Energia, Pulchność!)
 * Krok 7.1 | Zero stresu i zero winy: miękkie podłogi 25–30%, zabawna pozytywna forma „Pączuś”!
 */

import {
  clamp,
  getTodayKey,
  loadPetState,
  savePetState
} from './storage.js';

export const FOOD_CATALOG = Object.freeze([
  // Zdrowe — sycą, dodają energii i pomagają wrócić do zwinnej formy (-pulchność!)
  { id: 'food_apple',    group: 'healthy', ico: '🍏', name: 'Jabłuszko',  price: 3,  hunger: 18, energy: 6,  mood: 6,  chub: -7,  freeDaily: true },
  { id: 'food_water',    group: 'healthy', ico: '💧', name: 'Woda',       price: 2,  hunger: 8,  energy: 10, mood: 4,  chub: -5 },
  { id: 'food_carrot',   group: 'healthy', ico: '🥕', name: 'Marchewka',  price: 3,  hunger: 16, energy: 8,  mood: 5,  chub: -9 },
  { id: 'food_soup',     group: 'healthy', ico: '🥣', name: 'Zupka',      price: 5,  hunger: 28, energy: 12, mood: 8,  chub: -6 },
  { id: 'food_smoothie', group: 'healthy', ico: '🫐', name: 'Koktajl',    price: 6,  hunger: 22, energy: 16, mood: 12, chub: -8 },

  // Smakołyki — dają dużo radości i robią zabawnego, okrąglutkiego Pączusia (+pulchność!)
  { id: 'food_cupcake',  group: 'treat',   ico: '🧁', name: 'Babeczka',   price: 7,  hunger: 20, energy: 4,  mood: 16, chub: 14 },
  { id: 'food_donut',    group: 'treat',   ico: '🍩', name: 'Pączek',     price: 9,  hunger: 24, energy: 2,  mood: 18, chub: 18 },
  { id: 'food_pizza',    group: 'treat',   ico: '🍕', name: 'Pizza',      price: 11, hunger: 32, energy: 5,  mood: 15, chub: 16 },
  { id: 'food_icecream', group: 'treat',   ico: '🍦', name: 'Lody',       price: 10, hunger: 18, energy: 2,  mood: 20, chub: 15 }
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

/**
 * Pozytywny, zabawny opis sylwetki pupila (zero body-shamingu!).
 */
export function getBodyShapeInfo(chubbiness = 28) {
  const c = clamp(chubbiness, 0, 100, 28);
  if (c >= 70) return { key: 'chubby', label: 'Pulchniutki Pączuś', ico: '🎈' };
  if (c >= 40) return { key: 'soft',   label: 'W sam raz!',         ico: '😊' };
  return { key: 'fit', label: 'Zwinny i lekki', ico: '⚡' };
}

/**
 * Leniwy upływ potrzeb w czasie rzeczywistym (bez timerów w tle, offline-safe, max 24 h skok).
 */
export function applyLazyNeedsDecay(rawPet = loadPetState()) {
  const now = Date.now();
  const prev = Number(rawPet.lastNeedsTickAt) || now;
  const elapsedHours = clamp((now - prev) / 3600000, 0, 24, 0);

  if (elapsedHours < 0.03) return rawPet; // < ~2 minuty — nic nie zmieniaj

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

  // Delikatnie dopasuj liczbę plamek błotka do czystości
  const targetDirt = pet.hygiene >= 82 ? 0 : (pet.hygiene >= 65 ? 1 : (pet.hygiene >= 48 ? 2 : (pet.hygiene >= 36 ? 3 : 4)));
  pet.dirtSpots = Math.max(pet.dirtSpots || 0, targetDirt);
  pet.lastNeedsTickAt = now;

  return savePetState(pet, false);
}

/**
 * Karmienie pupila (z 1 darmowym jabłkiem dziennie + efektami sylwetki Pączusia!).
 */
export function feedPet(foodId) {
  const food = getFoodById(foodId);
  if (!food) return { ok: false, msg: 'Nie znaleziono jedzenia.' };

  const pet = applyLazyNeedsDecay(loadPetState());
  const cost = getFoodEffectivePrice(food, pet);
  if (pet.emeralds < cost) {
    return { ok: false, msg: `Brakuje Szmaragdów (${cost} 💎). Zagraj rundę lub zjedz darmowe jabłko!` };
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
  const shape = getBodyShapeInfo(saved.chubbiness);
  const extra = food.chub > 0
    ? (saved.chubbiness >= 70 ? ` • Ale okrąglutki Pączuś! ${shape.ico}` : ' • Pychotka!')
    : ' • Zwinna energia!';

  return {
    ok: true,
    pet: saved,
    anim: 'feed',
    foodIco: food.ico,
    msg: `${food.ico} Mniam! ${saved.petName} zjadł: ${food.name}${extra}`
  };
}

/**
 * Zakończenie kąpieli (gąbka + prysznic spłukały pianę i błotko!).
 */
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
  return { ok: true, pet: saved, anim: 'clean', msg: `✨ Ale błyszczy! ${saved.petName} pachnie jak świeże chmurki!` };
}

/**
 * Włączenie / wyłączenie lampki w sypialni (szybka drzemka ładuje Energię!).
 */
export function togglePetSleep() {
  const pet = applyLazyNeedsDecay(loadPetState());
  pet.isSleeping = !pet.isSleeping;
  if (pet.isSleeping) {
    pet.daily.sleptToday = (pet.daily.sleptToday || 0) + 1;
  }
  pet.lastNeedsTickAt = Date.now();
  const saved = savePetState(pet, true);
  return {
    ok: true,
    pet: saved,
    msg: saved.isSleeping
      ? `🌙 Dobranoc! ${saved.petName} zasypia i zbiera energię (Zzz...)`
      : `☀️ Dzień dobry! ${saved.petName} gotowy do zabawy!`
  };
}

/**
 * Krótki impuls energii podczas aktywnego spania na ekranie (łagodne ładowanie na oczach Leny!).
 */
export function tickActiveSleepBoost(dtSec) {
  const pet = loadPetState();
  if (!pet.isSleeping || pet.energy >= 100) return pet;
  pet.energy = clamp(pet.energy + dtSec * 3.5, 25, 100, 100);
  if (pet.energy >= 100) {
    pet.energy = 100;
    pet.isSleeping = false;
  }
  pet.lastNeedsTickAt = Date.now();
  return savePetState(pet, false);
}

/**
 * Odbijanie piłeczki na łące — zabawa, humor i zdrowy ruch!
 */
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
 * Krótka, zabawna podpowiedź (1 zdanie — zero ścian tekstu!).
 */
export function getNeedHintLine(pet) {
  if (pet.isSleeping) return '🌙 Ciii... śpię słodko i zbieram energię!';
  if (pet.hygiene < 55 || pet.dirtSpots >= 2) return '🛁 Umyjesz mnie gąbką i prysznicem?';
  if (pet.hunger < 55) return '🍎 Burczy mi w brzuszku! Dasz jabłuszko?';
  if (pet.energy < 50) return '😴 Ziewa mi się... zgasimy lampkę albo zrobimy 20-20-20?';
  if (pet.chubbiness >= 70) return '🎈 Ale jestem pączusiem! Poodbijamy piłkę lub poćwiczymy oczka?';
  return '✨ Jestem szczęśliwy i gotowy na przygodę!';
}
