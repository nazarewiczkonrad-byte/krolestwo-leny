/**
 * Królestwo Leny v18.0 — Kinowy CHAOS DROP (styl Brawl Stars 2026!)
 * - Prawdziwy assets/ui/chaos_drop.png (kryształowa 6-ramienna gwiazda ze skrzydełkami!)
 * - Spadanie + squash & stretch + shockwave + screen shake + wybuch iskier!
 * - Fizyczne ROZSZCZEPIENIE na 2 / 4 / 8 skaczących gwiazd!
 * - Bezpośrednie otwieranie zdobytych Paczek Pokémon!
 */

import { loadPetState, savePetState, consumePendingChaosDrop, addPokemonPack } from './petstate.js';
import { CHAOS_DROP_ODDS, CHAOS_SPLIT_ODDS, rollWeighted } from './economy.js';
import { rollOnePokemonCard, grantRolledPokemonCard } from './pokemon_cards.js';
import { openPokemonPackModal } from './pokemon_binder.js';
import { loadCleanUiSprite } from './ui_sprites.js';
import { fmtEmeralds } from './drops.js';
import { isCloudConfigured, syncPetState } from './cloud.js';
import { hapticTap, hapticPou, hapticChest, hapticDropUpgrade } from './haptics.js';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function openPacksSequentially(count, onAllDone) {
  let left = Math.max(0, Math.round(Number(count) || 0));
  const next = () => {
    if (left <= 0) { onAllDone?.(); return; }
    left -= 1;
    const opened = openPokemonPackModal({ consumeInventory: true, onDone: next });
    if (!opened) onAllDone?.();
  };
  next();
}

function rollSingleChaosReward(tierId) {
  const r = Math.random();
  if (tierId === 'ultra') {
    if (r < 0.35) return { kind: 'pack' };
    if (r < 0.60) return { kind: 'emeralds', amount: 25 };
    if (r < 0.80) return { kind: 'coins', amount: 280 };
    return { kind: 'pp', amount: 150 };
  }
  if (tierId === 'legendary') {
    if (r < 0.28) return { kind: 'card', minRarity: 'holo' };
    if (r < 0.54) return { kind: 'emeralds', amount: 15 };
    if (r < 0.78) return { kind: 'coins', amount: 180 };
    return { kind: 'pp', amount: 95 };
  }
  if (tierId === 'mythic') {
    if (r < 0.20) return { kind: 'card', minRarity: 'common' };
    if (r < 0.45) return { kind: 'emeralds', amount: 8 };
    if (r < 0.74) return { kind: 'coins', amount: 110 };
    return { kind: 'pp', amount: 60 };
  }
  if (tierId === 'epic') {
    if (r < 0.22) return { kind: 'emeralds', amount: 4 };
    if (r < 0.62) return { kind: 'coins', amount: 65 };
    return { kind: 'pp', amount: 35 };
  }
  if (r < 0.56) return { kind: 'coins', amount: 35 };
  return { kind: 'pp', amount: 18 };
}

function applyChaosRewards(tierId, splitCount) {
  const results = [];
  let packsWon = 0;
  for (let i = 0; i < splitCount; i += 1) {
    const rw = rollSingleChaosReward(tierId);
    if (rw.kind === 'coins') {
      const p = loadPetState(); p.coins = (p.coins || 0) + rw.amount; savePetState(p, true);
      results.push({ ico: '🪙', text: `+${rw.amount} Monet` });
    } else if (rw.kind === 'pp') {
      const p = loadPetState(); p.powerPoints = (p.powerPoints || 0) + rw.amount; savePetState(p, true);
      results.push({ ico: '⚡', text: `+${rw.amount} Punktów Mocy` });
    } else if (rw.kind === 'emeralds') {
      const p = loadPetState(); p.emeralds = (p.emeralds || 0) + rw.amount; savePetState(p, true);
      results.push({ ico: '💎', text: `+${rw.amount} ${fmtEmeralds(rw.amount)}` });
    } else if (rw.kind === 'pack') {
      addPokemonPack(1); packsWon += 1;
      results.push({ ico: '📦', text: 'Paczka Kart Pokémon (2 NOWE!)' });
    } else if (rw.kind === 'card') {
      const pulled = grantRolledPokemonCard(rollOnePokemonCard(rw.minRarity));
      if (pulled) {
        if (pulled.jackpot) results.push({ ico: '👑', text: 'Pełny Klaser → +250🪙 +120⚡' });
        else if (pulled.isNew) results.push({ ico: '🃏', text: `NOWA: ${pulled.card.name}!` });
        else results.push({ ico: '🃏', text: `${pulled.card.name} → +${pulled.dupCoins || 0}🪙 +${pulled.dupPp || 0}⚡` });
      }
    }
  }
  return { results, packsWon };
}

function chaosSvgFallback() {
  return `<svg viewBox="0 0 140 120" class="ch-img" aria-hidden="true"><polygon points="70,8 84,36 114,34 98,60 114,86 84,84 70,112 56,84 26,86 42,60 26,34 56,36" fill="#34d399" stroke="#1e1b4b" stroke-width="4" stroke-linejoin="round"/><circle cx="70" cy="60" r="24" fill="#38bdf8" stroke="#1e1b4b" stroke-width="4"/><path d="M56 57 Q60 51 64 57 M76 57 Q80 51 84 57" fill="none" stroke="#1e1b4b" stroke-width="4" stroke-linecap="round"/><path d="M58 67 Q70 79 82 67 Z" fill="#fff" stroke="#1e1b4b" stroke-width="2.5"/></svg>`;
}

function ensureChaosStyles() {
  const old = document.getElementById('kl-ch-styles');
  if (old) old.remove();
  const s = document.createElement('style'); s.id = 'kl-ch-styles';
  s.textContent = `
    .ch-ov { position:fixed; inset:0; z-index:10055; overflow:hidden; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:12px; color:#fff; background:radial-gradient(circle at 50% 45%, var(--ch-glow,#065f46) 0%, #17123d 56%, #050714 100%); transition:background .34s ease; touch-action:manipulation; user-select:none; }
    .ch-ov.shake { animation:chShake .36s cubic-bezier(.36,.07,.19,.97); }
    @keyframes chShake { 0%,100%{transform:translate3d(0,0,0)} 18%{transform:translate3d(-8px,4px,0) rotate(-.6deg)} 42%{transform:translate3d(8px,-5px,0) rotate(.6deg)} 68%{transform:translate3d(-5px,3px,0)} }
    .ch-rays { position:absolute; left:50%; top:50%; width:175vmax; height:175vmax; transform:translate(-50%,-50%); pointer-events:none; opacity:.3; background:repeating-conic-gradient(from 0deg, var(--ch-col,#34d399) 0deg 7deg, transparent 7deg 19deg); animation:chSpin 20s linear infinite; -webkit-mask-image:radial-gradient(circle,#000 0%,transparent 58%); mask-image:radial-gradient(circle,#000 0%,transparent 58%); }
    @keyframes chSpin { from{transform:translate(-50%,-50%) rotate(0deg)} to{transform:translate(-50%,-50%) rotate(360deg)} }
    .ch-fx { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:2; }
    .ch-flash { position:absolute; inset:0; background:#fff; opacity:0; pointer-events:none; z-index:22; transition:opacity .3s ease-out; }
    .ch-flash.on { opacity:.95; transition:none; }
    .ch-shock { position:absolute; left:50%; top:50%; width:80px; height:80px; border-radius:50%; border:6px solid var(--ch-col,#34d399); transform:translate(-50%,-50%) scale(.2); opacity:0; pointer-events:none; z-index:16; }
    .ch-shock.go { animation:chShock .58s cubic-bezier(.16,.88,.32,1) forwards; }
    @keyframes chShock { 0%{opacity:1;transform:translate(-50%,-50%) scale(.25);border-width:8px} 100%{opacity:0;transform:translate(-50%,-50%) scale(8.8);border-width:1px} }

    .ch-scene { position:relative; z-index:5; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:9px; width:100%; max-width:660px; text-align:center; }
    .ch-head { font-family:var(--sc-font,system-ui); font-weight:800; font-size:clamp(1.25rem,3.6vw,1.9rem); text-transform:uppercase; color:var(--ch-col,#34d399); text-shadow:0 3px 0 #090d1f; }
    .ch-sub { font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.86rem; color:#e2e8f0; text-shadow:0 2px 0 #090d1f; }
    .ch-wrap { position:relative; width:min(54vh, 248px); height:min(46vh, 210px); min-width:170px; min-height:150px; display:flex; align-items:center; justify-content:center; cursor:pointer; touch-action:none; }
    .ch-aura { position:absolute; inset:-18%; border-radius:50%; background:radial-gradient(circle, rgba(52,211,153,.52), rgba(192,132,252,.28) 48%, transparent 70%); filter:blur(14px); animation:chAura 1.7s ease-in-out infinite; pointer-events:none; }
    @keyframes chAura { 0%,100%{transform:scale(.92);opacity:.72} 50%{transform:scale(1.16);opacity:1} }
    .ch-box { position:relative; width:100%; height:100%; display:flex; align-items:center; justify-content:center; transform-origin:50% 70%; }
    .ch-box.falling { animation:chDropIn .68s cubic-bezier(.22,1.25,.35,1) both; }
    .ch-box.idle { animation:chWingFloat 2.1s ease-in-out infinite; }
    .ch-box.hit { animation:chBump .28s cubic-bezier(.2,1.5,.32,1); }
    @keyframes chDropIn { 0%{transform:translateY(-70vh) scale(.75,1.22);opacity:0} 58%{transform:translateY(10px) scale(1.16,.84);opacity:1} 100%{transform:translateY(0) scale(1,1);opacity:1} }
    @keyframes chWingFloat { 0%,100%{transform:translateY(0) rotate(-2deg)} 50%{transform:translateY(-11px) rotate(2deg)} }
    @keyframes chBump { 0%{transform:scale(1)} 32%{transform:scale(1.24,.78) rotate(-6deg)} 65%{transform:scale(.94,1.12) rotate(5deg)} 100%{transform:scale(1)} }
    .ch-img { width:100%; height:100%; object-fit:contain; filter:drop-shadow(0 12px 26px rgba(0,0,0,.56)); pointer-events:none; }

    /* Faza fizycznego ROZSZCZEPIENIA 2× / 4× / 8× */
    .ch-split-badge { padding:4px 16px; border-radius:999px; border:2.5px solid #090d1f; background:linear-gradient(180deg,#ffe84d,#f59e0b); color:#090d1f; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.96rem; box-shadow:0 3px 0 #090d1f; }
    .ch-split-grid { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:10px; max-width:min(94vw, 520px); padding:4px; }
    .ch-mini { position:relative; width:min(24vh, 96px); height:min(22vh, 88px); min-width:68px; min-height:64px; display:flex; align-items:center; justify-content:center; animation:chMiniPop .46s cubic-bezier(.18,1.5,.32,1) both; animation-delay:var(--dl,0ms); transition:transform .24s ease, opacity .24s ease; }
    .ch-mini.boom { transform:scale(1.65) rotate(14deg); opacity:0; }
    @keyframes chMiniPop { 0%{transform:scale(.15) translateY(0) rotate(-25deg);opacity:0} 100%{transform:scale(1) translateY(0) rotate(0);opacity:1} }

    .ch-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(148px,1fr)); gap:8px; width:min(94vw, 620px); max-height:46vh; overflow-y:auto; }
    .ch-item { background:rgba(9,13,31,.88); border:2.5px solid var(--ch-col,#34d399); border-radius:12px; padding:8px 10px; display:flex; align-items:center; gap:7px; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.8rem; box-shadow:0 4px 0 #090d1f; }
    .ch-btn { appearance:none; border:3px solid #090d1f; border-radius:13px; padding:10px 24px; background:linear-gradient(180deg,#ffe84d,#e88d12); color:#1a1002; font-family:var(--sc-font,system-ui); font-weight:800; font-size:0.96rem; cursor:pointer; box-shadow:0 4.5px 0 #7c3b04; }
    @media (prefers-reduced-motion:reduce) { .ch-rays, .ch-aura, .ch-box, .ch-mini { animation:none !important; } }
  `;
  document.head.appendChild(s);
}

function createFxCanvas(parent) {
  const cv = document.createElement('canvas'); cv.className = 'ch-fx'; parent.appendChild(cv);
  const ctx = cv.getContext('2d');
  const parts = [];
  let raf = 0; let stopped = false; let prev = performance.now();
  const resize = () => { cv.width = window.innerWidth || 800; cv.height = window.innerHeight || 400; };
  resize(); window.addEventListener('resize', resize, { passive: true });
  const loop = (now) => {
    if (stopped) return; raf = requestAnimationFrame(loop);
    const dt = Math.min(0.04, Math.max(0.001, (now - prev) / 1000)); prev = now;
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt;
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col;
      if (p.shape === 'star') {
        ctx.beginPath();
        for (let k = 0; k < 8; k += 1) {
          const rr = k % 2 === 0 ? p.r * 1.45 : p.r * 0.55;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
      } else { ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); }
      ctx.restore();
    }
  };
  raf = requestAnimationFrame(loop);
  return {
    burst(count, cols, power = 380, cx = cv.width / 2, cy = cv.height / 2) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = power * (0.3 + Math.random() * 0.9);
        parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, g: 340, r: 4.5 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, life: 0.85 + Math.random() * 0.65, max: 1.45, col: cols[i % cols.length], shape: i % 2 === 0 ? 'star' : 'rect' });
      }
    },
    destroy() { stopped = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); }
  };
}

export function openChaosDropModal({ onComplete = null } = {}) {
  const drop = consumePendingChaosDrop();
  if (!drop) return false;
  ensureChaosStyles();

  const finalTier = rollWeighted(CHAOS_DROP_ODDS);
  const split = rollWeighted(CHAOS_SPLIT_ODDS);
  const tierOrder = ['super_rare', 'epic', 'mythic', 'legendary', 'ultra'];
  const finalIdx = tierOrder.indexOf(finalTier.id);

  let taps = 0; const maxTaps = 3; let closed = false; let chaosUrl = null;
  const overlay = document.createElement('div');
  overlay.className = 'ch-ov';
  overlay.innerHTML = `<div class="ch-rays"></div><div class="ch-shock" id="ch-shock"></div><div class="ch-flash" id="ch-flash"></div><div class="ch-scene" id="ch-scene"></div>`;
  document.body.appendChild(overlay);

  const fx = createFxCanvas(overlay);
  const sceneEl = overlay.querySelector('#ch-scene');
  const flashEl = overlay.querySelector('#ch-flash');
  const shockEl = overlay.querySelector('#ch-shock');

  loadCleanUiSprite('chaosDrop', 640).then((sp) => {
    if (closed || !sp?.url) return;
    chaosUrl = sp.url;
    sceneEl.querySelectorAll('.ch-img-target').forEach((el) => { el.src = sp.url; });
  });

  const doFlash = () => { flashEl.classList.add('on'); window.setTimeout(() => flashEl.classList.remove('on'), 60); };
  const doShock = () => { shockEl.classList.remove('go'); void shockEl.offsetWidth; shockEl.classList.add('go'); };
  const doShake = () => { overlay.classList.remove('shake'); void overlay.offsetWidth; overlay.classList.add('shake'); };
  const spriteHtml = () => (chaosUrl ? `<img class="ch-img ch-img-target" src="${chaosUrl}" alt="Chaos Drop" draggable="false" />` : chaosSvgFallback());

  const shownTierAtTap = (t) => {
    const idx = Math.min(finalIdx, Math.floor((t / maxTaps) * (finalIdx + 1)));
    return CHAOS_DROP_ODDS.find((o) => o.id === tierOrder[idx]) || CHAOS_DROP_ODDS[0];
  };

  function renderTap(mode = 'idle') {
    const vis = shownTierAtTap(taps);
    overlay.style.setProperty('--ch-col', vis.col);
    overlay.style.setProperty('--ch-glow', vis.col + '66');
    sceneEl.innerHTML = `
      <div class="ch-head">CHAOS DROP &bull; ${escapeHtml(vis.label)}</div>
      <div class="ch-wrap" id="ch-tap">
        <div class="ch-aura"></div>
        <div class="ch-box ${mode}" id="ch-box">${spriteHtml()}</div>
      </div>
      <div class="ch-sub">DOTKNIJ! (${taps}/${maxTaps})</div>`;

    const box = sceneEl.querySelector('#ch-box');
    if (mode === 'falling') window.setTimeout(() => { if (!closed && box.isConnected) { box.classList.remove('falling'); box.classList.add('idle'); } }, 690);
    if (mode === 'hit') window.setTimeout(() => { if (!closed && box.isConnected) { box.classList.remove('hit'); box.classList.add('idle'); } }, 290);

    sceneEl.querySelector('#ch-tap')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (closed) return;
      taps += 1;
      if (taps < maxTaps) {
        hapticDropUpgrade();
        doShake(); doShock();
        fx.burst(38, ['#34d399', '#5ce1ff', '#ff6ad5', '#ffe84d', '#ffffff'], 360, e.clientX, e.clientY);
        renderTap('hit');
      } else {
        doSplitOrReveal();
      }
    });
  }

  // FAZA ROZSZCZEPIENIA 2× / 4× / 8×!
  function doSplitOrReveal() {
    overlay.style.setProperty('--ch-col', finalTier.col);
    overlay.style.setProperty('--ch-glow', finalTier.col + '77');
    doFlash(); doShock(); doShake();
    fx.burst(110, ['#34d399', '#5ce1ff', '#ff6ad5', '#ffe84d', '#ffffff'], 490);

    if (split.count <= 1) { reveal(); return; }

    hapticDropUpgrade();
    sceneEl.innerHTML = `
      <div class="ch-head">${escapeHtml(finalTier.label)}!</div>
      <div class="ch-split-badge">ROZSZCZEPIENIE ×${split.count}!</div>
      <div class="ch-split-grid">
        ${Array.from({ length: split.count }, (_, i) => `<div class="ch-mini" style="--dl:${i * 75}ms;" data-mi="${i}">${spriteHtml()}</div>`).join('')}
      </div>
      <div class="ch-sub">💥 DOTKNIJ, ABY ROZBIĆ WSZYSTKIE!</div>`;

    const minis = [...sceneEl.querySelectorAll('.ch-mini')];
    let bursting = false;
    const popAll = () => {
      if (bursting || closed) return;
      bursting = true;
      minis.forEach((m, i) => {
        window.setTimeout(() => {
          if (closed) return;
          m.classList.add('boom');
          const r = m.getBoundingClientRect();
          hapticPou();
          fx.burst(22, ['#34d399', '#5ce1ff', '#ff6ad5', '#ffe84d', '#fff'], 320, r.left + r.width / 2, r.top + r.height / 2);
        }, i * 105);
      });
      window.setTimeout(() => { if (!closed) reveal(); }, minis.length * 105 + 320);
    };

    sceneEl.addEventListener('pointerdown', popAll, { once: true });
    window.setTimeout(popAll, 1450);
  }

  function reveal() {
    hapticChest();
    const { results, packsWon } = applyChaosRewards(finalTier.id, split.count);
    if (isCloudConfigured()) syncPetState().catch(() => {});
    overlay.style.setProperty('--ch-col', finalTier.col);
    overlay.style.setProperty('--ch-glow', finalTier.col + '77');
    const btnLbl = packsWon > 1
      ? `📦 OTWÓRZ PACZKI (×${packsWon})!`
      : (packsWon === 1 ? '📦 OTWÓRZ PACZKĘ!' : 'SUPER! ZBIERAM!');

    sceneEl.innerHTML = `
      <div class="ch-head">${escapeHtml(finalTier.label)}!</div>
      ${split.count > 1 ? `<div class="ch-split-badge">ROZSZCZEPIENIE ×${split.count}!</div>` : ''}
      <div class="ch-list">
        ${results.map((e) => `<div class="ch-item"><span style="font-size:1.35rem;">${e.ico}</span><span>${escapeHtml(e.text)}</span></div>`).join('')}
      </div>
      <button type="button" class="ch-btn" id="ch-ok">${btnLbl}</button>`;
    doFlash();
    sceneEl.querySelector('#ch-ok')?.addEventListener('click', () => {
      if (closed) return;
      closed = true;
      hapticTap();
      fx.destroy();
      overlay.remove();
      if (packsWon > 0) {
        openPacksSequentially(packsWon, () => onComplete?.({ tier: finalTier, split: split.count, earned: results }));
        return;
      }
      onComplete?.({ tier: finalTier, split: split.count, earned: results });
    });
  }

  renderTap('falling');
  return true;
}