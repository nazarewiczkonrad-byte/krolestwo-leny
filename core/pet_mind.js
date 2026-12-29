/**
 * Królestwo Leny v9.0 — Osobowość, Pamięć Relacji i Komiksowe Dymki Mruczka
 * Krok 2 | Krótkie, 3–6 wyrazowe myśli dopasowane do sytuacji Leny + dymek komiksowy Brawl Stars
 */

import { getTodayKey, daysBetweenKeys, DROP_SHARDS_NEEDED } from './storage.js';

const ZONE_LINES = Object.freeze({
  nose:  ['A-psik! 🤧', 'Łaskocze w nosek! 😆', 'Buziak w nosek! 💕'],
  ears:  ['Uszka w górę! 🐾', 'Słyszę gwiazdki! ✨', 'Hihi, nie za uszka! 😄'],
  belly: ['Hihi, łaskotki! 💛', 'Ale chichoczę! 😆', 'Mięciutki brzuszek! 🎈'],
  head:  ['Mrrr… kocham to! 💖', 'Najlepsze głaskanie! ✨', 'Jesteś super, Lena! 💛']
});

const IDLE_LINES = Object.freeze([
  'Zróbmy super rundkę! ⚡',
  'Obróć mnie 360°! 🌀',
  'Podbijmy 3D piłkę! ⚽',
  'Sprawdź moją Szafę! 👗',
  'Gotowa na przygodę? 🚀'
]);

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function getZoneReactionSpeech(zone = 'head') {
  return pick(ZONE_LINES[zone] || ZONE_LINES.head);
}

export function getBallStreakSpeech(streak, isNewBest = false, bonusGranted = false) {
  if (bonusGranted) return `🔥 SERIA ×${streak}! Bonus +3 💎!`;
  if (isNewBest && streak >= 4) return `🏆 NOWY REKORD PIŁKI: ×${streak}!`;
  if (streak >= 5) return `⚡ Niesamowite! Seria ×${streak}!`;
  if (streak >= 3) return `⚽ Super odbicie ×${streak}!`;
  return streak === 2 ? '⚽ ×2! Podawaj dalej!' : '⚽ Łapię!';
}

export function getGreetingBubble(pet) {
  if (!pet) return 'Hej Lena! 🐾';
  const today = getTodayKey();
  if (pet.isSleeping) return 'Słodkich snów… 💤';
  if (pet.streakSavedDate === today) return '❄️ Tarcza uratowała serię!';
  if (pet.lastPlayedDate && daysBetweenKeys(pet.lastPlayedDate, today) >= 2) return 'Tęskniłem, Lena! 💛';
  if (pet.lastRecordEvent?.date === today && pet.lastRecordEvent.gameName) return `🏆 Rekord w ${pet.lastRecordEvent.gameName}!`;
  if ((pet.pendingDrops?.length || 0) > 0) return '🌟 Czeka na Ciebie 3D Drop!';
  if ((pet.dropShards || 0) === DROP_SHARDS_NEEDED - 1) return '⭐ Brakuje 1 Odłamka do Dropu!';
  if ((pet.poopCount || 0) > 0) return 'Ups! Posprzątasz? 💩';
  if (pet.hunger < 55) return 'Chrupnąłbym coś! 🍏';
  if (pet.hygiene < 55 || (pet.dirtSpots || 0) >= 2) return 'Czas na kąpiel! 🫧';
  const day = new Date().getDay();
  if ((day === 0 || day === 6) && (pet.daily?.roundsToday || 0) === 0) return '🏆 Dziś Turniej Rodziny!';
  if ((pet.gardenPlant?.waterDrops || 0) > 0 && pet.gardenPlant?.stage >= 2) return '🌸 Kwiatek zaraz zakwitnie!';
  return pick(IDLE_LINES);
}

function ensureSpeechStyles() {
  if (document.getElementById('kl-speech-styles')) return;
  const s = document.createElement('style');
  s.id = 'kl-speech-styles';
  s.textContent = `
    .kl-pet-bubble { position:absolute; top:max(54px, calc(env(safe-area-inset-top) + 46px)); left:50%; transform:translateX(-50%) scale(.82); z-index:7; pointer-events:none; background:linear-gradient(180deg,#ffffff,#eef5ff); color:#141936; border:3px solid #0e1224; border-radius:16px; padding:6px 14px; font-weight:900; font-size:0.84rem; white-space:nowrap; max-width:74vw; overflow:hidden; text-overflow:ellipsis; box-shadow:0 5px 0 #0e1224, 0 10px 22px rgba(0,0,0,.4); opacity:0; transition:opacity .22s ease, transform .26s cubic-bezier(.2,1.35,.4,1); }
    .kl-pet-bubble::after { content:''; position:absolute; bottom:-9px; left:50%; transform:translateX(-50%) rotate(45deg); width:14px; height:14px; background:#eef5ff; border-right:3px solid #0e1224; border-bottom:3px solid #0e1224; }
    .kl-pet-bubble.show { opacity:1; transform:translateX(-50%) scale(1); }
    .bs-lobby.drawer-open .kl-pet-bubble { opacity:0 !important; }
  `;
  document.head.appendChild(s);
}

export function createPetSpeechBubble(parentEl) {
  ensureSpeechStyles();
  const el = document.createElement('div');
  el.className = 'kl-pet-bubble';
  parentEl?.appendChild(el);
  let hideTimer = null;

  return {
    say(text, durationMs = 2600) {
      if (!text || !el.isConnected) return;
      el.textContent = String(text);
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => { el.classList.remove('show'); hideTimer = null; }, durationMs);
    },
    destroy() {
      if (hideTimer !== null) { window.clearTimeout(hideTimer); hideTimer = null; }
      el.remove();
    }
  };
}
