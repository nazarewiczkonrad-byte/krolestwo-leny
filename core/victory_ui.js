/**
 * Królestwo Leny v14.1 — Ekran „ZWYCIĘSTWO!” z aktywną Leną i Piorunem + Pucharki + Higiena Wzroku
 * Pokazuje: +🏆 Pucharki, +⚡ Punkty Mocy, +🪙 Monety, Wygrana ≥90%, oraz spokojny komunikat o limicie dnia!
 */

import { clamp, DROP_SHARDS_NEEDED, loadPetState } from './storage.js';
import { WIN_ACCURACY_MIN_PCT, MAX_DAILY_WINS } from './petstate.js';
import { brawlIcon } from './brawl_icons.js';
import { FAMILY_RIVALS } from './family_club.js';
import { getActivePlayerCard } from './playercard.js';
import { getActiveHeroAndHelper } from './roster.js';
import { hapticTap } from './haptics.js';
import { getCleanSpriteUrl } from './stage_25d.js';

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function hydrateVictoryDuo(container, heroSelector, helperSelector = null, pet = null) {
  const { heroSkin, helperSkin } = getActiveHeroAndHelper(pet || loadPetState());
  const heroEl = heroSelector ? container?.querySelector(heroSelector) : null;
  if (heroEl) {
    getCleanSpriteUrl(heroSkin?.img || './assets/img/lena_base.png').then((url) => {
      if (!url || !heroEl.isConnected) return;
      heroEl.src = url; heroEl.classList.add('ready');
    });
  }
  const helperEl = helperSelector ? container?.querySelector(helperSelector) : null;
  if (helperEl) {
    getCleanSpriteUrl(helperSkin?.img || './assets/img/piorun_base.png').then((url) => {
      if (!url || !helperEl.isConnected) return;
      helperEl.src = url; helperEl.classList.add('ready');
    });
  }
}

function ensureVictoryStyles() {
  if (document.getElementById('kl-vic-styles')) return;
  const s = document.createElement('style'); s.id = 'kl-vic-styles';
  s.textContent = `
    .sc-vic-ov { position:fixed; inset:0; z-index:10; display:flex; flex-direction:column; justify-content:space-between; padding:max(10px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left)); box-sizing:border-box; overflow-y:auto; color:#fff; }
    .sc-vic-blue { background-color:#0753e0; background-image:var(--sc-pattern),radial-gradient(circle at 50% 35%,#36a8ff 0%,#0b5ce8 54%,#062c8a 100%); background-size:120px 120px,100% 100%; animation:scPatternDrift 18s linear infinite; }
    .sc-vic-conf { position:fixed; inset:0; width:100%; height:100%; pointer-events:none; z-index:0; }
    .sc-vic-layer { position:relative; z-index:2; flex:1 1 auto; display:flex; flex-direction:column; justify-content:space-between; gap:8px; width:100%; max-width:960px; margin:0 auto; }
    .sc-vic-head { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
    .sc-vic-big { margin:0; font-family:var(--sc-font,system-ui); font-size:clamp(1.65rem,4.6vw,2.65rem); font-weight:800; font-style:italic; text-transform:uppercase; color:#fff; letter-spacing:1px; line-height:0.95; text-shadow:-2px -2px 0 #090d1f,2px -2px 0 #090d1f,-2px 2px 0 #090d1f,2px 2px 0 #090d1f,0 5px 0 #090d1f; animation:scVicPop .36s cubic-bezier(.18,1.35,.35,1); }
    .sc-vic-big.gold { color:#ffe84d; }
    .sc-vic-stars { display:inline-flex; align-items:center; gap:6px; }
    .sc-vic-star { display:inline-flex; animation:scVicPop .42s cubic-bezier(.18,1.4,.35,1) both; filter:drop-shadow(0 4px 0 #090d1f); }
    .sc-vic-star.off { opacity:0.32; filter:grayscale(1) drop-shadow(0 2px 0 #090d1f); }
    @keyframes scVicPop { 0% { transform:scale(0.35) rotate(-6deg); opacity:0; } 100% { transform:scale(1) rotate(0); opacity:1; } }

    .sc-vic-hero-img { display:none; object-fit:contain; object-position:center bottom; pointer-events:none; filter:drop-shadow(0 6px 0 rgba(9,13,31,.45)); animation:scVicPop .48s .08s cubic-bezier(.18,1.38,.35,1) both; }
    .sc-vic-hero-img.ready { display:block; }
    .sc-duel-grid { flex:1 1 auto; display:grid; grid-template-columns:1fr 1fr; gap:18px; align-items:end; justify-items:center; padding:2px 0; }
    .sc-duel-side { position:relative; width:100%; max-width:295px; display:flex; flex-direction:column; align-items:center; gap:4px; }
    .sc-duel-hero { height:clamp(98px, 26vh, 165px); width:auto; margin-bottom:-14px; position:relative; z-index:3; }
    .sc-mvp-rib { position:relative; z-index:4; display:inline-flex; align-items:center; gap:5px; padding:3px 13px; border-radius:999px; border:3px solid #090d1f; background:linear-gradient(180deg,#fff05c,#f59e0b); color:#090d1f; font-family:var(--sc-font,system-ui); font-size:0.72rem; font-weight:800; text-transform:uppercase; box-shadow:0 4px 0 #090d1f; transform:skewX(-7deg); }
    .sc-duel-card { width:100%; border:3.5px solid #090d1f; border-radius:16px; background:rgba(9,13,31,.82); box-shadow:0 6px 0 #090d1f; padding:10px 14px; text-align:center; }
    .sc-duel-card.win { border-color:#ffe84d; box-shadow:0 0 0 2px #090d1f,0 6px 0 #090d1f,0 0 22px rgba(255,232,77,.55); }
    .sc-duel-av { width:64px; height:64px; margin:0 auto 5px; border-radius:16px; border:3px solid #090d1f; background:linear-gradient(180deg,#38bdf8,#1d4ed8); display:flex; align-items:center; justify-content:center; font-size:2.3rem; box-shadow:0 4px 0 #090d1f; }
    .sc-duel-av.red { background:linear-gradient(180deg,#ff6b81,#be123c); }
    .sc-duel-score { font-family:var(--sc-font,system-ui); font-weight:800; font-size:1.9rem; color:#ffe84d; text-shadow:0 3px 0 #090d1f; line-height:1.05; }

    .sc-vic-grid { flex:1 1 auto; display:grid; grid-template-columns:auto 1.12fr 0.95fr; gap:12px; align-items:stretch; }
    .sc-vic-grid.nohero { grid-template-columns:1.12fr 1fr; }
    .sc-vic-hero-col { position:relative; display:flex; align-items:flex-end; justify-content:center; min-width:140px; max-width:235px; }
    .sc-vic-round-hero { height:clamp(140px, 44vh, 245px); width:auto; position:relative; z-index:2; }
    .sc-vic-round-pet { height:clamp(62px, 19vh, 108px); width:auto; margin-left:-26px; margin-bottom:2px; position:relative; z-index:3; animation-delay:.16s; }
    .sc-vic-panel { background:linear-gradient(180deg,#152a68,#0d1b47); border:3px solid #090d1f; border-radius:16px; padding:11px 13px; box-shadow:0 5px 0 #090d1f,inset 0 2px 0 rgba(255,255,255,.22); display:flex; flex-direction:column; gap:8px; justify-content:center; }
    .sc-vic-kpis { display:grid; grid-template-columns:repeat(2,1fr); gap:7px; }
    .sc-vic-kpi { background:#0a122e; border:2px solid #090d1f; border-radius:10px; padding:6px 8px; text-align:center; }
    .sc-vic-k { font-size:0.66rem; font-weight:800; color:#9ec5ff; text-transform:uppercase; }
    .sc-vic-v { font-family:var(--sc-font,system-ui); font-size:1.12rem; font-weight:800; color:#ffe84d; margin-top:1px; }
    .sc-vic-pills { display:flex; flex-wrap:wrap; gap:5px; justify-content:center; }
    .sc-vic-pill { display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:999px; border:2px solid #090d1f; background:#1c3170; color:#fff; font-family:var(--sc-font,system-ui); font-size:0.7rem; font-weight:800; }
    .sc-vic-pill.hot { background:#15803d; color:#d8ffe6; }
    .sc-vic-pill.pp { background:#6b21a8; color:#f5d0fe; }
    .sc-vic-pill.trp { background:#92400e; color:#fef08a; }
    .sc-vic-cap { background:rgba(21,128,61,.32); border:2px solid #4ade80; border-radius:10px; padding:6px 9px; font-size:0.74rem; font-weight:800; color:#dcfce7; text-align:center; }
    .sc-vic-shbar { display:flex; gap:4px; justify-content:center; }
    .sc-vic-sh { width:22px; height:22px; border-radius:6px; border:2px solid #090d1f; background:#090f26; display:flex; align-items:center; justify-content:center; font-size:0.8rem; color:#475569; }
    .sc-vic-sh.on { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; }
    .sc-vic-dropbtn { appearance:none; width:100%; border:3px solid #090d1f; border-radius:12px; padding:10px 12px; background:linear-gradient(180deg,#ff6ad5,#a818c7); color:#fff; font-family:var(--sc-font,system-ui); font-size:0.9rem; font-weight:800; text-transform:uppercase; cursor:pointer; box-shadow:0 5px 0 #5b0c70; display:inline-flex; align-items:center; justify-content:center; gap:7px; animation:bsBobDrop 1.4s ease-in-out infinite; }
    .sc-vic-dropbtn:disabled { animation:none; opacity:.78; cursor:default; }
    .sc-vic-faces { display:grid; grid-template-columns:repeat(4,1fr); gap:5px; }
    .sc-vic-face { appearance:none; border:2px solid #090d1f; background:#0c1433; color:#e6eeff; border-radius:9px; padding:6px 2px; font-size:0.68rem; font-weight:800; cursor:pointer; }
    .sc-vic-face.active { background:linear-gradient(180deg,#fff05c,#e89012); color:#090d1f; }
    .sc-vic-foot { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
    .sc-vic-btn { appearance:none; min-width:118px; height:46px; padding:0 18px; border-radius:12px; border:3px solid #090d1f; font-family:var(--sc-font,system-ui); font-size:0.92rem; font-weight:800; text-transform:uppercase; cursor:pointer; transform:skewX(-7deg); display:inline-flex; align-items:center; justify-content:center; gap:6px; }
    .sc-vic-btn > span { transform:skewX(7deg); display:inline-flex; align-items:center; gap:6px; }
    .sc-vic-btn:active { transform:skewX(-7deg) translateY(3px); }
    .sc-vic-pill-info { padding:5px 12px; border-radius:10px; border:2px solid #090d1f; background:rgba(9,13,31,.82); font-family:var(--sc-font,system-ui); font-size:0.74rem; color:#ffe866; }
    @media (max-width: 680px) { .sc-vic-hero-col { display:none; } .sc-vic-grid { grid-template-columns:1.12fr 1fr; } }
    @media (max-width: 560px) { .sc-vic-grid, .sc-duel-grid { grid-template-columns:1fr; } .sc-duel-av { width:54px; height:54px; font-size:2rem; } }
    @media (max-height: 430px) { .sc-vic-big { font-size:1.7rem; } .sc-duel-hero { height:88px; } .sc-vic-round-hero { height:152px; } .sc-vic-round-pet { height:68px; margin-left:-18px; } .sc-duel-av { width:48px; height:48px; font-size:1.85rem; } .sc-duel-score { font-size:1.55rem; } .sc-vic-btn { height:40px; font-size:0.84rem; } }
  `;
  document.head.appendChild(s);
}

function startConfettiLoop(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d'); if (!ctx) return () => {};
  const w = Math.max(300, Math.round(window.innerWidth || 640));
  const h = Math.max(240, Math.round(window.innerHeight || 480));
  canvas.width = w; canvas.height = h;
  const cols = ['#ffe84d', '#63f56e', '#5ce1ff', '#ff5ca8', '#c084fc'];
  const parts = Array.from({ length: 58 }, (_, i) => ({
    x: (w * ((i + 0.5) / 58)) + (Math.random() - 0.5) * 28, y: -15 - Math.random() * 140,
    vx: (Math.random() - 0.5) * 90, vy: 110 + Math.random() * 160,
    rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 8,
    w: 7 + Math.random() * 6, h: 4 + Math.random() * 5,
    color: cols[i % cols.length], life: 2.9 + Math.random() * 1.2
  }));
  let rafId = 0; let stopped = false; let prev = performance.now();
  const step = (now) => {
    if (stopped || !canvas.isConnected) return;
    const dt = Math.min(0.04, Math.max(0, (now - prev) / 1000)); prev = now;
    ctx.clearRect(0, 0, w, h); let alive = 0;
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0 || p.y > h + 20) continue; alive += 1;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 85 * dt; p.rot += p.vrot * dt;
      ctx.save(); ctx.globalAlpha = clamp(p.life / 0.8, 0, 0.9, 0.9);
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (alive > 0) rafId = window.requestAnimationFrame(step);
  };
  rafId = window.requestAnimationFrame(step);
  return () => { stopped = true; window.cancelAnimationFrame(rafId); };
}

export function renderDuelVictoryScreen(overlay, {
  pet, rivalName, lenaScore, lenaAcc, rivalScore, rivalAcc,
  coopGain, goalScore, goalTarget, h2h, onRematch, onExit
}) {
  ensureVictoryStyles();
  const lenaWon = lenaScore > rivalScore; const tie = lenaScore === rivalScore;
  const rivalObj = FAMILY_RIVALS.find((r) => r.id === rivalName) || { ico: '🧑' };
  const card = getActivePlayerCard(pet);
  const { heroMeta } = getActiveHeroAndHelper(pet);
  const headline = lenaWon ? 'ZWYCIĘSTWO!' : (tie ? 'REMIS!' : `${rivalName.toUpperCase()} WYGRYWA!`);

  overlay.className = 'kl-eng-overlay sc-vic-ov sc-bg-victory-split';
  overlay.innerHTML = `
    <canvas class="sc-vic-conf" id="sc-vic-conf"></canvas>
    <div class="sc-vic-layer">
      <div class="sc-vic-head">
        <h2 class="sc-vic-big ${lenaWon || tie ? 'gold' : ''}">${escapeHtml(headline)}</h2>
        <span class="sc-vic-pill-info">🤝 +${coopGain} pkt (${goalScore}/${goalTarget})</span>
      </div>
      <div class="sc-duel-grid">
        <div class="sc-duel-side">
          <img class="sc-vic-hero-img sc-duel-hero" id="sc-duel-lena-img" alt="${escapeHtml(heroMeta.name)}" draggable="false" />
          ${lenaWon || tie ? `<div class="sc-mvp-rib">${brawlIcon('crown', 16)} GWIAZDA MECZU</div>` : '<div style="height:26px;"></div>'}
          <div class="sc-duel-card ${lenaWon || tie ? 'win' : ''}">
            <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.95rem;color:#93c5fd;">${escapeHtml(heroMeta.name.toUpperCase())} • POZ. ${card.level}</div>
            <div class="sc-duel-score">${lenaScore}</div>
            <div style="font-size:0.74rem;font-weight:800;color:#dbeafe;">Celność: ${lenaAcc}%</div>
          </div>
        </div>
        <div class="sc-duel-side">
          ${!lenaWon || tie ? `<div class="sc-mvp-rib">${brawlIcon('crown', 16)} GWIAZDA MECZU</div>` : '<div style="height:26px;"></div>'}
          <div class="sc-duel-card ${!lenaWon || tie ? 'win' : ''}">
            <div class="sc-duel-av red">${rivalObj.ico}</div>
            <div style="font-family:var(--sc-font,system-ui);font-weight:800;font-size:0.95rem;color:#fda4af;">${escapeHtml(rivalName.toUpperCase())}</div>
            <div class="sc-duel-score">${rivalScore}</div>
            <div style="font-size:0.74rem;font-weight:800;color:#ffe4e6;">Celność: ${rivalAcc}%</div>
          </div>
        </div>
      </div>
      <div class="sc-vic-foot">
        <span class="sc-vic-pill-info">⚔️ Lena ${h2h.lena} : ${h2h.rival} ${escapeHtml(rivalName)} &bull; Tura gościa nie wchodzi do statystyk</span>
        <div style="display:flex;gap:9px;">
          <button type="button" class="sc-vic-btn sc-btn-yellow" id="sc-duel-rematch"><span>🔄 REWANŻ</span></button>
          <button type="button" class="sc-vic-btn sc-btn-blue" id="sc-duel-exit"><span>DALEJ</span></button>
        </div>
      </div>
    </div>`;

  hydrateVictoryDuo(overlay, '#sc-duel-lena-img', null, pet);
  overlay.querySelector('#sc-duel-rematch')?.addEventListener('click', () => { hapticTap(); onRematch?.(); });
  overlay.querySelector('#sc-duel-exit')?.addEventListener('click', () => { hapticTap(); onExit?.(); });
  return startConfettiLoop(overlay.querySelector('#sc-vic-conf'));
}

export function renderRoundVictoryScreen(overlay, {
  isTest, valid, invalidReason, therapyMode, versusParent, rivalName, level,
  session, reward, queuedDrop, offerEase, lowAccEncourage, isPlGame, plLabel, plValFormatted,
  unlockedAll5Locks, unlockedNext, savedLocally, onFatigue, onOpenDrop,
  onDuelNext, onEase, onNextLevel, onAgain, onExit
}) {
  ensureVictoryStyles();
  const titleTxt = versusParent ? 'KONIEC TURY LENY!' : (valid ? (therapyMode === 'patch' ? 'TAŚMA UKOŃCZONA!' : (reward?.countedAsWin ? 'WYGRANA!' : 'RUNDA UKOŃCZONA!')) : 'RUNDA NIEAKTYWNA');
  const starsHtml = valid ? [0, 1, 2].map((i) => `<span class="sc-vic-star ${i < session.starsEarned ? '' : 'off'}" style="animation-delay:${i * 110}ms;">${brawlIcon('star', 38)}</span>`).join('') : '';
  const shards = reward?.shardsAfter ?? 0;

  const rewardPills = (reward && !reward.dailyCapReached) ? [
    reward.prestigeEarned ? '<span class="sc-vic-pill hot">👑 PRESTIŻ 1000 🏆!</span>' : '',
    reward.countedAsWin ? `<span class="sc-vic-pill hot">🏅 WYGRANA ${reward.winsToday}/${MAX_DAILY_WINS}</span>` : '',
    reward.trophiesGain ? `<span class="sc-vic-pill trp">🏆 +${reward.trophiesGain}${reward.streakBonus ? ` (🔥+${reward.streakBonus})` : ''}</span>` : '',
    reward.powerPointsGain ? `<span class="sc-vic-pill pp">⚡ +${reward.powerPointsGain}</span>` : '',
    reward.coinGain ? `<span class="sc-vic-pill">🪙 +${reward.coinGain}</span>` : '',
    reward.emeraldGain ? `<span class="sc-vic-pill">${brawlIcon('gem', 13)} +${reward.emeraldGain}</span>` : '',
    reward.newScoreRecord ? '<span class="sc-vic-pill hot">🔥 REKORD!</span>' : '',
    reward.leveledUp ? `<span class="sc-vic-pill hot">🎉 POZ. ${reward.levelAfter}!</span>` : '',
    unlockedNext ? `<span class="sc-vic-pill hot">🔓 POZ. ${level + 1}!</span>` : ''
  ].filter(Boolean).join('') : '';

  overlay.className = 'kl-eng-overlay sc-vic-ov sc-vic-blue';
  overlay.innerHTML = `
    ${valid ? '<canvas class="sc-vic-conf" id="sc-vic-conf"></canvas>' : ''}
    <div class="sc-vic-layer">
      <div class="sc-vic-head">
        <div>
          <h2 class="sc-vic-big ${valid ? 'gold' : ''}">${escapeHtml(titleTxt)}</h2>
          ${isTest ? '<span class="sc-vic-pill-info" style="margin-top:4px;display:inline-block;">🧪 TRYB TESTOWY — nie zapisano</span>' : ''}
        </div>
        <div class="sc-vic-stars">${starsHtml}</div>
      </div>
      ${!valid ? `<div class="sc-vic-panel"><p style="margin:0;font-weight:800;color:#ffe866;">${escapeHtml(invalidReason)}</p></div>` : ''}
      <div class="sc-vic-grid ${valid ? '' : 'nohero'}">
        ${valid ? `
          <div class="sc-vic-hero-col">
            <img class="sc-vic-hero-img sc-vic-round-hero" id="sc-round-lena-img" alt="Lena" draggable="false" />
            <img class="sc-vic-hero-img sc-vic-round-pet" id="sc-round-pet-img" alt="Piorun" draggable="false" />
          </div>` : ''}
        <div class="sc-vic-panel">
          <div class="sc-vic-kpis">
            <div class="sc-vic-kpi"><div class="sc-vic-k">Skuteczność</div><div class="sc-vic-v">${session.accuracyPct}%</div></div>
            <div class="sc-vic-kpi"><div class="sc-vic-k">Traf / Pudła</div><div class="sc-vic-v">${session.hits} / ${session.misses}</div></div>
            <div class="sc-vic-kpi"><div class="sc-vic-k">Reakcja</div><div class="sc-vic-v">${session.medianReactionMs ? `${session.medianReactionMs} ms` : '—'}</div></div>
            <div class="sc-vic-kpi"><div class="sc-vic-k">Punkty</div><div class="sc-vic-v">${session.score}</div></div>
          </div>
          ${reward?.dailyCapReached
            ? '<div class="sc-vic-cap">✅ Dzisiejszy cel czasu oczu osiągnięty! Nowe nagrody i pucharki czekają jutro.</div>'
            : (rewardPills ? `<div class="sc-vic-pills">${rewardPills}</div>` : '')}
          ${valid && reward && !reward.dailyCapReached && !reward.countedAsWin && !reward.lowAttention
            ? `<div style="font-size:0.72rem;font-weight:800;color:#bae6fd;text-align:center;">🎯 Do Wygranej Dnia (pasek nad GRAJ) potrzeba ≥${WIN_ACCURACY_MIN_PCT}% skuteczności!</div>` : ''}
          ${lowAccEncourage ? `<div style="font-size:0.74rem;font-weight:800;color:#bbf7d2;text-align:center;">🌟 Oczy się rozgrzewają — brawo za wytrwałość!</div>` : ''}
          ${isPlGame && session.plThresholdValue !== null ? `<div style="font-size:0.74rem;font-weight:800;color:#bae6fd;text-align:center;">🎯 ${escapeHtml(plLabel)}: ${escapeHtml(plValFormatted)}${reward?.improvedPlThreshold ? ' • 🏆 REKORD!' : ''}${unlockedAll5Locks ? ' • 🗝️ +5💎!' : ''}</div>` : ''}
        </div>
        <div class="sc-vic-panel">
          ${queuedDrop
            ? `<button type="button" class="sc-vic-dropbtn" id="sc-vic-drop">${brawlIcon('drop', 24)} 7/7! OTWÓRZ DROP!</button>`
            : (reward && !reward.dailyCapReached ? `<div style="text-align:center;"><div style="font-family:var(--sc-font,system-ui);font-size:0.74rem;font-weight:800;color:#ffe866;margin-bottom:4px;">ODŁAMKI DO DROPU: ${shards}/${DROP_SHARDS_NEEDED}</div><div class="sc-vic-shbar">${Array.from({ length: DROP_SHARDS_NEEDED }, (_, i) => `<span class="sc-vic-sh ${i < shards ? 'on' : ''}">★</span>`).join('')}</div></div>` : '')}
          ${savedLocally ? `<div><div style="font-size:0.72rem;font-weight:800;color:#dbeafe;text-align:center;margin-bottom:4px;">Jak się czują Twoje oczy?</div><div class="sc-vic-faces"><button type="button" class="sc-vic-face active" data-fat="1">😄 Świeże</button><button type="button" class="sc-vic-face" data-fat="2">🙂 OK</button><button type="button" class="sc-vic-face" data-fat="4">🥱 Zmęcz.</button><button type="button" class="sc-vic-face" data-fat="5">😵 Podw.</button></div></div>` : ''}
        </div>
      </div>
      <div class="sc-vic-foot">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${offerEase && !versusParent ? `<button type="button" class="sc-vic-btn sc-btn-blue" id="sc-vic-ease"><span>🌱 POZ. ${level - 1}</span></button>` : ''}
          ${!versusParent ? `<button type="button" class="sc-vic-btn sc-btn-blue" id="sc-vic-again"><span>🔄 JESZCZE RAZ</span></button>` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${versusParent
            ? `<button type="button" class="sc-vic-btn sc-btn-yellow" id="sc-vic-duelnext"><span>🧑 KOLEJ: ${escapeHtml(rivalName)}!</span></button>`
            : (unlockedNext ? `<button type="button" class="sc-vic-btn sc-btn-yellow" id="sc-vic-next"><span>🚀 POZ. ${level + 1}</span></button>` : '')}
          <button type="button" class="sc-vic-btn ${unlockedNext || versusParent ? 'sc-btn-blue' : 'sc-btn-yellow'}" id="sc-vic-exit"><span>DALEJ</span></button>
        </div>
      </div>
    </div>`;

  if (valid) hydrateVictoryDuo(overlay, '#sc-round-lena-img', '#sc-round-pet-img', reward?.petState);
  const dropBtn = overlay.querySelector('#sc-vic-drop');
  dropBtn?.addEventListener('click', () => { hapticTap(); dropBtn.disabled = true; onOpenDrop?.(() => { dropBtn.textContent = '✓ DROP OTWARTY!'; }); });
  overlay.querySelectorAll('[data-fat]').forEach((btn) => btn.addEventListener('click', () => {
    hapticTap(); const f = Number(btn.dataset.fat) || 1;
    overlay.querySelectorAll('[data-fat]').forEach((b) => b.classList.toggle('active', Number(b.dataset.fat) === f));
    onFatigue?.(f);
  }));
  overlay.querySelector('#sc-vic-duelnext')?.addEventListener('click', () => { hapticTap(); onDuelNext?.(); });
  overlay.querySelector('#sc-vic-ease')?.addEventListener('click', () => { hapticTap(); onEase?.(); });
  overlay.querySelector('#sc-vic-next')?.addEventListener('click', () => { hapticTap(); onNextLevel?.(); });
  overlay.querySelector('#sc-vic-again')?.addEventListener('click', () => { hapticTap(); onAgain?.(); });
  overlay.querySelector('#sc-vic-exit')?.addEventListener('click', () => { hapticTap(); onExit?.(); });
  return valid ? startConfettiLoop(overlay.querySelector('#sc-vic-conf')) : () => {};
}
