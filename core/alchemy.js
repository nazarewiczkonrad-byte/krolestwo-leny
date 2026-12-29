/**
 * Królestwo Leny v9.0 — Kociołek Eliksirów (Crafting z Ogródka & Kropelek Światła!)
 * Krok 3 | 6 magicznych przepisów + poziomy komiksowy modal warzenia i picia eliksirów
 */

import { loadPetState, savePetState, addDropShards, calcLevelFromXp } from './storage.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticChest, hapticBubble } from './haptics.js';
import { flyTokensToTarget, showFloatingBanner } from './ui_juice.js';

export const ELIXIR_RECIPES = Object.freeze([
  { id: 'star_aura',    ico: '🌟', name: 'Gwiezdny Pył',      water: 2, blooms: 0, desc: 'Deszcz gwiazdek 3D + 15 Mood',    trick: 'spin',       mood: 15, energy: 10, xp: 12 },
  { id: 'bubble_party', ico: '🫧', name: 'Tęczowe Bańki',     water: 2, blooms: 0, desc: 'Czyste futerko 100% + 3D bańki',  trick: 'dance',      hygiene: 40, mood: 12, xp: 12 },
  { id: 'heart_glow',   ico: '💖', name: 'Eliksir Serduszek', water: 1, blooms: 1, desc: 'Wyrzut serduszek + 30 Energii',   trick: 'wink_heart', energy: 30, mood: 20, xp: 18 },
  { id: 'rainbow_hop',  ico: '🌈', name: 'Super Skok',        water: 2, blooms: 1, desc: 'Super Skok + zwinność Mruczka!',  trick: 'super_jump', slim: true, mood: 18, xp: 20 },
  { id: 'golden_spark', ico: '⚡', name: 'Złota Iskra',       water: 2, blooms: 2, desc: '+25 💎 i +1 Odłamek do 3D Dropu', trick: 'flip',       emeralds: 25, shards: 1, xp: 22 },
  { id: 'dream_cloud',  ico: '☁️', name: 'Słodka Chmurka',    water: 1, blooms: 2, desc: 'Pełna Energia 100% + 25 XP',      trick: 'juggle',     energy: 100, mood: 25, xp: 25 }
]);

function escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

export function brewElixir(elixirId) {
  const rec = ELIXIR_RECIPES.find((r) => r.id === elixirId); if (!rec) return { ok: false };
  const pet = loadPetState();
  const water = pet.gardenPlant?.waterDrops || 0;
  const blooms = pet.gardenPlant?.blooms?.length || 0;
  if (water < rec.water || blooms < rec.blooms) return { ok: false, missing: true };

  pet.gardenPlant.waterDrops -= rec.water;
  for (let i = 0; i < rec.blooms; i += 1) pet.gardenPlant.blooms.pop();
  pet.elixirs[rec.id] = (pet.elixirs[rec.id] || 0) + 1;
  const saved = savePetState(pet, true);
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { ok: true, pet: saved, recipe: rec };
}

export function drinkElixir(elixirId) {
  const rec = ELIXIR_RECIPES.find((r) => r.id === elixirId); if (!rec) return { ok: false };
  const pet = loadPetState();
  if ((pet.elixirs?.[rec.id] || 0) <= 0) return { ok: false };

  pet.elixirs[rec.id] -= 1;
  pet.activeElixir = rec.id;
  pet.activeElixirUntil = Date.now() + 5 * 60 * 1000;
  pet.isSleeping = false;
  if (rec.mood) pet.mood = Math.min(100, pet.mood + rec.mood);
  if (rec.energy) pet.energy = Math.min(100, pet.energy + rec.energy);
  if (rec.hygiene) { pet.hygiene = Math.min(100, pet.hygiene + rec.hygiene); pet.dirtSpots = 0; }
  if (rec.slim) { pet.weightKg = Math.max(3, (pet.weightKg || 4) - 1); pet.chubbiness = Math.max(12, (pet.chubbiness || 28) - 18); }
  if (rec.emeralds) pet.emeralds += rec.emeralds;
  if (rec.xp) { pet.xp += rec.xp; pet.level = calcLevelFromXp(pet.xp); }
  let saved = savePetState(pet, true);
  let shardsRes = null;
  if (rec.shards) { shardsRes = addDropShards(rec.shards, { level: 6, stars: 3 }); saved = shardsRes.pet; }
  if (isCloudConfigured()) syncPetState().catch(() => {});
  return { ok: true, pet: saved, recipe: rec, shardsRes };
}

function ensureAlchemyStyles() {
  if (document.getElementById('kl-alc-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-alc-styles';
  s.textContent = `
    .kl-alc-bg { position:fixed; inset:0; z-index:10040; background:rgba(9,13,34,.92); backdrop-filter:blur(8px); display:flex; align-items:center; justify-content:center; padding:12px; box-sizing:border-box; }
    .kl-alc-card { width:min(96vw, 720px); max-height:92dvh; display:flex; flex-direction:column; gap:10px; background:linear-gradient(155deg,#272063,#141a42); border:3px solid #12172c; border-radius:22px; padding:14px 16px; color:#fff; box-shadow:0 8px 0 #0c1024, 0 22px 50px rgba(0,0,0,.65); box-sizing:border-box; }
    .kl-alc-head { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
    .kl-alc-ing { display:inline-flex; align-items:center; gap:8px; background:#111838; border:2px solid #ffe047; border-radius:12px; padding:4px 11px; font-size:0.84rem; font-weight:900; color:#ffe680; }
    .kl-alc-grid { flex:1; overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr)); gap:9px; padding-right:2px; }
    .kl-alc-item { background:#131b40; border:2px solid #2b3870; border-radius:15px; padding:10px; display:flex; flex-direction:column; gap:6px; }
    .kl-alc-item.has { border-color:#5ef09b; background:linear-gradient(160deg,#19403b,#141c42); }
    .kl-alc-btns { display:flex; gap:6px; margin-top:auto; }
    .kl-alc-btn { flex:1; appearance:none; border:2px solid #12172c; border-radius:10px; padding:6px 8px; font-size:0.78rem; font-weight:900; cursor:pointer; background:linear-gradient(180deg,#54d4ff,#1f6ed9); color:#fff; box-shadow:0 3px 0 #0e387a; }
    .kl-alc-btn.gold { background:linear-gradient(180deg,#ffe047,#e89012); color:#1b1002; box-shadow:0 3px 0 #874104; }
    .kl-alc-btn:disabled { opacity:.42; cursor:not-allowed; }
  `;
  document.head.appendChild(s);
}

export function openAlchemyModal({ onDrink = null, onStateChanged = null } = {}) {
  ensureAlchemyStyles();
  const overlay = document.createElement('div');
  overlay.className = 'kl-alc-bg';
  document.body.appendChild(overlay);
  const close = () => overlay.remove();

  function render() {
    const pet = loadPetState();
    const water = pet.gardenPlant?.waterDrops || 0;
    const blooms = pet.gardenPlant?.blooms?.length || 0;

    overlay.innerHTML = `
      <div class="kl-alc-card" role="dialog" aria-modal="true" aria-label="Kociołek Eliksirów">
        <div class="kl-alc-head">
          <strong style="font-size:1.12rem;color:#ffe680;">🧪 Kociołek Eliksirów Mruczka</strong>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="kl-alc-ing">💧 ${water} Kropelek &nbsp;•&nbsp; 🌸 ${blooms} Rozkwitów</span>
            <button type="button" class="kl-alc-btn" id="kl-alc-close" style="flex:0;padding:5px 11px;">✕</button>
          </div>
        </div>
        <div class="kl-alc-grid">
          ${ELIXIR_RECIPES.map((r) => {
            const own = pet.elixirs?.[r.id] || 0;
            const canBrew = water >= r.water && blooms >= r.blooms;
            const costStr = `${r.water}×💧${r.blooms > 0 ? ` + ${r.blooms}×🌸` : ''}`;
            return `
              <div class="kl-alc-item ${own > 0 ? 'has' : ''}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <strong style="font-size:0.88rem;color:#fff5d6;">${r.ico} ${escapeHtml(r.name)}</strong>
                  ${own > 0 ? `<span style="font-size:0.74rem;font-weight:900;color:#6ff2a6;">Masz: ×${own}</span>` : ''}
                </div>
                <div style="font-size:0.75rem;color:#c7d8f7;line-height:1.3;">${escapeHtml(r.desc)}</div>
                <div style="font-size:0.72rem;color:#ffe478;font-weight:800;">Przepis: ${costStr}</div>
                <div class="kl-alc-btns">
                  <button type="button" class="kl-alc-btn" data-brew="${r.id}" ${canBrew ? '' : 'disabled'}>🧪 Uwarz</button>
                  ${own > 0 ? `<button type="button" class="kl-alc-btn gold" data-drink="${r.id}">✨ Wypij!</button>` : ''}
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;

    overlay.querySelector('#kl-alc-close')?.addEventListener('click', () => { hapticTap(); close(); });
    overlay.querySelectorAll('[data-brew]').forEach((b) => b.addEventListener('click', () => {
      const res = brewElixir(b.dataset.brew); if (!res.ok) return;
      hapticBubble(); showFloatingBanner(`Uwarzono: ${res.recipe.name}!`, { icon: res.recipe.ico });
      onStateChanged?.(); render();
    }));
    overlay.querySelectorAll('[data-drink]').forEach((b) => b.addEventListener('click', () => {
      const res = drinkElixir(b.dataset.drink); if (!res.ok) return;
      hapticChest();
      if (res.recipe.emeralds) flyTokensToTarget({ fromEl: b, toEl: document.getElementById('bs-emeralds'), icon: '💎', count: 6 });
      showFloatingBanner(`Mruczek wypił ${res.recipe.name}!`, { icon: res.recipe.ico });
      onStateChanged?.(); close(); onDrink?.(res);
    }));
  }

  render();
}
