/**
 * Królestwo Leny v12.0 — Ikony Super Jakości 1:1 Brawl Stars (wielowarstwowe SVG z tuszem #090d1f)
 * Emeraldy (gem), Monety (coin), Stragan Szatni, Karty, Bilet Karnetu, Misje, Okulary R/G
 */

const INK = '#090d1f';

const ICON_BODY = Object.freeze({
  hanger: `<path d="M12 5.8a2.5 2.5 0 1 1 2.4 2.5c-.6 0-1.1.4-1.2 1l-.1.7" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/><path d="M12 5.8a2.5 2.5 0 1 1 2.4 2.5c-.6 0-1.1.4-1.2 1l-.1.7" fill="none" stroke="#e2e8f0" stroke-width="1.4" stroke-linecap="round"/><path d="M12 9.8 2.6 17.3c-1 .8-.4 2.4.9 2.4h17c1.3 0 1.9-1.6.9-2.4L12 9.8z" fill="#38bdf8" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M12 11.8 6.4 16.8h11.2L12 11.8z" fill="#0ea5e9"/><path d="M11.6 11.6 6.4 16.2" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.82"/>`,

  // Stragan 1:1 jak SHOP w Brawl Stars!
  wardrobe: `<rect x="4" y="9.2" width="16" height="11.2" rx="1.6" fill="#334155" stroke="${INK}" stroke-width="2.5"/><rect x="6.2" y="12.2" width="11.6" height="6.2" rx="1" fill="#38bdf8" stroke="${INK}" stroke-width="2"/><path d="M2.4 9.5 4.6 3.8h14.8l2.2 5.7z" fill="#ef4444" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M8 3.8 7 9.5h3.5L11 3.8zm5 0 .5 5.7H17l-1-5.7z" fill="#ffffff"/><path d="M2.4 9.5c0 1.6 1.2 2.4 2.4 2.4s2.4-.8 2.4-2.4c0 1.6 1.2 2.4 2.4 2.4s2.4-.8 2.4-2.4c0 1.6 1.2 2.4 2.4 2.4s2.4-.8 2.4-2.4c0 1.6 1.2 2.4 2.4 2.4s2.4-.8 2.4-2.4H2.4z" fill="#ffbe1a" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M6.4 5.4h4.5" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>`,

  // Skrzynia skarbów + błyszczący zamek
  chest: `<rect x="2.6" y="9" width="18.8" height="11.6" rx="2.6" fill="#d97706" stroke="${INK}" stroke-width="2.5"/><rect x="4.6" y="12.5" width="14.8" height="6.2" rx="1.2" fill="#92400e" opacity="0.45"/><path d="M2.6 10.6c0-3.7 2.2-6 5.4-6h8c3.2 0 5.4 2.3 5.4 6v1.4H2.6v-1.4z" fill="#ffe047" stroke="${INK}" stroke-width="2.5"/><rect x="2.6" y="10.8" width="18.8" height="2.8" fill="${INK}" opacity="0.32"/><rect x="9.4" y="9.8" width="5.2" height="6.4" rx="1.3" fill="#fff05c" stroke="${INK}" stroke-width="2.2"/><circle cx="12" cy="12.9" r="1.2" fill="${INK}"/><path d="M5.4 6.8h6" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.88"/>`,

  // Podkładka 1:1 jak QUESTS / MISJE w Brawl Stars
  quests: `<rect x="4.5" y="4.2" width="15" height="17" rx="2.4" fill="#fb923c" stroke="${INK}" stroke-width="2.5"/><rect x="6.5" y="6.4" width="11" height="12.6" rx="1.2" fill="#ffffff" stroke="${INK}" stroke-width="1.8"/><rect x="8.5" y="2.2" width="7" height="3.6" rx="1.2" fill="#94a3b8" stroke="${INK}" stroke-width="2"/><path d="m8.4 13.2 2.6 2.6 5-5.4" fill="none" stroke="#0ea5e9" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,

  potion: `<rect x="8.6" y="2.4" width="6.8" height="3.4" rx="1.2" fill="#d97706" stroke="${INK}" stroke-width="2.3"/><path d="M9.6 5.8v3.3L3.8 17.6a3.3 3.3 0 0 0 2.8 4.9h10.8a3.3 3.3 0 0 0 2.8-4.9l-5.8-8.5V5.8z" fill="#7dd3fc" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M5.8 15.2h12.4l1.3 2.2a1.8 1.8 0 0 1-1.6 2.8H6.1a1.8 1.8 0 0 1-1.6-2.8l1.3-2.2z" fill="#ec4899" stroke="${INK}" stroke-width="1.5"/><circle cx="9.4" cy="17.2" r="1.4" fill="#ffe84d"/><circle cx="14.6" cy="18.2" r="1.2" fill="#ffffff"/><path d="M7.6 12.6 9.4 9.8" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" opacity="0.88"/>`,

  camera: `<path d="M7.2 6.4 8.8 3.6h6.4l1.6 2.8H20a2.4 2.4 0 0 1 2.4 2.4v9.8A2.4 2.4 0 0 1 20 21H4a2.4 2.4 0 0 1-2.4-2.4V8.8A2.4 2.4 0 0 1 4 6.4h3.2z" fill="#38bdf8" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M3 16.5h18v2.8a1.2 1.2 0 0 1-1.2 1.2H4.2A1.2 1.2 0 0 1 3 19.3v-2.8z" fill="#0284c7"/><circle cx="12" cy="13.5" r="4.8" fill="#1e293b" stroke="${INK}" stroke-width="2.4"/><circle cx="12" cy="13.5" r="2.9" fill="#7dd3fc"/><circle cx="10.7" cy="12.2" r="1.15" fill="#ffffff"/><circle cx="18.4" cy="9.4" r="1.4" fill="#ffe047" stroke="${INK}" stroke-width="1.2"/>`,

  gym: `<rect x="2" y="7.2" width="4.2" height="9.6" rx="1.6" fill="#4ade80" stroke="${INK}" stroke-width="2.4"/><rect x="17.8" y="7.2" width="4.2" height="9.6" rx="1.6" fill="#4ade80" stroke="${INK}" stroke-width="2.4"/><rect x="5.6" y="4.8" width="3.8" height="14.4" rx="1.5" fill="#16a34a" stroke="${INK}" stroke-width="2.4"/><rect x="14.6" y="4.8" width="3.8" height="14.4" rx="1.5" fill="#16a34a" stroke="${INK}" stroke-width="2.4"/><rect x="9.4" y="10" width="5.2" height="4" rx="1" fill="#e2e8f0" stroke="${INK}" stroke-width="2.2"/><path d="M7 6.5v5" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.82"/>`,

  // Uśmiechnięty Starr Drop!
  drop: `<path d="M12 1.6 15.3 8l7 1-5.1 4.9 1.2 7L12 17.5l-6.4 3.4 1.2-7L1.7 9l7-1L12 1.6z" fill="#ffe047" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M12 4.3 14 8.2l3.8.6" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.88"/><circle cx="9.7" cy="11.7" r="1.25" fill="${INK}"/><circle cx="14.3" cy="11.7" r="1.25" fill="${INK}"/><path d="M10.1 14.3c1.1 1.2 2.7 1.2 3.8 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`,

  star: `<path d="M12 2 15.2 8.4l7 1-5 4.8 1.2 7L12 17.8 5.6 21.2l1.2-7-5-4.8 7-1L12 2z" fill="#ffd836" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M12 4.6 13.8 8.3l3.9.6" fill="none" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" opacity="0.86"/>`,

  crown: `<path d="M2.8 18.2 2 7.2 8 11.4 12 3.8l4 7.6 6-4.2-.8 11H2.8z" fill="#ffe047" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><rect x="2.8" y="17.6" width="18.4" height="3.4" rx="1.2" fill="#f59e0b" stroke="${INK}" stroke-width="2.3"/><circle cx="12" cy="13.8" r="2" fill="#ff3b78" stroke="${INK}" stroke-width="1.5"/><circle cx="7.2" cy="14.8" r="1.35" fill="#38bdf8" stroke="${INK}" stroke-width="1.2"/><circle cx="16.8" cy="14.8" r="1.35" fill="#38bdf8" stroke="${INK}" stroke-width="1.2"/>`,

  // Błyszczący szmaragdowy EMERALD (nie kryształ!) 1:1 z Brawl Stars
  gem: `<path d="M7.2 3h9.6l5 6.4L12 21.4 2.2 9.4 7.2 3z" fill="#10b981" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M7.2 3h9.6l-2.4 6.4H9.6L7.2 3z" fill="#6ee7b7"/><path d="M2.2 9.4h7.4L12 21.4 2.2 9.4z" fill="#34d399"/><path d="M14.4 9.4h7.4L12 21.4l2.4-12z" fill="#059669"/><path d="M7.2 3 9.6 9.4 12 21.4M16.8 3l-2.4 6.4L12 21.4M2.2 9.4h19.6" stroke="${INK}" stroke-width="1.5" fill="none" opacity="0.55"/><path d="M9.6 5.2h4.8" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" opacity="0.88"/>`,

  // Nowa złota MONETA 1:1 z Brawl Stars!
  coin: `<circle cx="12" cy="12.6" r="9.4" fill="#d97706" stroke="${INK}" stroke-width="2.5"/><circle cx="12" cy="11.4" r="9" fill="#ffe84d" stroke="${INK}" stroke-width="2.5"/><circle cx="12" cy="11.4" r="6.3" fill="#fbbf24" stroke="#d97706" stroke-width="1.4"/><path d="M12 7.2 13.3 9.8l2.8.4-2 2 .5 2.8-2.6-1.3L9.4 15l.5-2.8-2-2 2.8-.4L12 7.2z" fill="#fff7c2" stroke="#b45309" stroke-width="1.1" stroke-linejoin="round"/><path d="M7.4 6.2a6.4 6.4 0 0 1 6-1.6" fill="none" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" opacity="0.85"/>`,

  trophy: `<path d="M6.2 3.8h11.6v6.4a5.8 5.8 0 0 1-11.6 0V3.8z" fill="#ffe047" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M6.2 5.8H3a2.7 2.7 0 0 0 2.8 4.8M17.8 5.8H21a2.7 2.7 0 0 1-2.8 4.8" fill="none" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/><rect x="10" y="15.4" width="4" height="3.2" fill="#f59e0b" stroke="${INK}" stroke-width="2"/><rect x="7" y="18.2" width="10" height="3.2" rx="1.2" fill="#d97706" stroke="${INK}" stroke-width="2.2"/><path d="M8.8 6.2v3.8" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>`,

  glasses: `<rect x="1.8" y="7.8" width="8.6" height="7.8" rx="2.4" fill="#22c55e" stroke="${INK}" stroke-width="2.4"/><rect x="13.6" y="7.8" width="8.6" height="7.8" rx="2.4" fill="#ef4444" stroke="${INK}" stroke-width="2.4"/><path d="M10.4 11.4h3.2" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M3.6 9.8h3M15.4 9.8h3" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>`,

  patch: `<rect x="1.8" y="7.8" width="8.6" height="7.8" rx="2.4" fill="#38bdf8" stroke="${INK}" stroke-width="2.4"/><rect x="13.6" y="7.8" width="8.6" height="7.8" rx="2.4" fill="#f1f5f9" stroke="${INK}" stroke-width="2.4"/><path d="M10.4 11.4h3.2" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="m15 9.8 5.6 4M20.6 9.8l-5.6 4" stroke="#94a3b8" stroke-width="1.7" stroke-linecap="round"/><path d="M3.6 9.8h3" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>`,

  glasses_normal: `<rect x="1.8" y="7.8" width="8.6" height="7.8" rx="2.4" fill="#bae6fd" stroke="${INK}" stroke-width="2.4"/><rect x="13.6" y="7.8" width="8.6" height="7.8" rx="2.4" fill="#bae6fd" stroke="${INK}" stroke-width="2.4"/><path d="M10.4 11.4h3.2" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M3.8 9.8 6.8 13.4M15.6 9.8l3 3.6" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round"/>`,

  lock: `<path d="M7.5 10.5V7.8a4.5 4.5 0 0 1 9 0v2.7" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M7.5 10.5V7.8a4.5 4.5 0 0 1 9 0v2.7" fill="none" stroke="#e2e8f0" stroke-width="1.5"/><rect x="4.3" y="10.2" width="15.4" height="11" rx="2.6" fill="#fbbf24" stroke="${INK}" stroke-width="2.5"/><rect x="6" y="11.5" width="12" height="2" rx="1" fill="#fff3b0" opacity="0.65"/><circle cx="12" cy="15.2" r="1.8" fill="${INK}"/><rect x="11.2" y="15.8" width="1.6" height="3.2" rx="0.6" fill="${INK}"/>`,

  back: `<path d="M15.8 4 6.4 12l9.4 8v-4.4L11.6 12l4.2-3.6V4z" fill="#ffffff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`,

  home: `<path d="M12 3 2.6 10.8h2.6v9.4h5.2v-5.4h3.2v5.4h5.2v-9.4h2.6L12 3z" fill="#ffe047" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M12 3 2.6 10.8h18.8L12 3z" fill="#ef4444" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`,

  heart: `<path d="M12 20.6 4 13a5.2 5.2 0 0 1 0-7.4 5 5 0 0 1 7.2.2L12 6.7l.8-.9a5 5 0 0 1 7.2-.2 5.2 5.2 0 0 1 0 7.4L12 20.6z" fill="#ff4d94" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M7 7.1a2.3 2.3 0 0 0-1.5 2.5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.86"/>`,

  bolt: `<path d="M14 1.8 4.2 13.5h6.5L9.6 22.2 20 10.2h-6.5L14 1.8z" fill="#ffe84d" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M12.2 6 8 11.4" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.86"/>`,

  apple: `<path d="M12 6.8c2.2-2 5.8-1.4 7 1.4 1.6 3.7-.3 10.1-3.8 11.7-1.2.6-2.1.2-3.2-.2-1.1.4-2 .8-3.2.2C5.3 18.3 3.4 11.9 5 8.2c1.2-2.8 4.8-3.4 7-1.4z" fill="#4ade80" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M12 6.8V3.4" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="15.5" cy="4.2" rx="2.6" ry="1.4" transform="rotate(-24 15.5 4.2)" fill="#22c55e" stroke="${INK}" stroke-width="1.6"/><path d="M7.6 9.5a4 4 0 0 0-.6 3.6" fill="none" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" opacity="0.8"/>`,

  bubble: `<circle cx="11.4" cy="12.6" r="8.2" fill="#7dd3fc" stroke="${INK}" stroke-width="2.4"/><path d="M7.4 9.2a5.2 5.2 0 0 1 5.2-2" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round"/><circle cx="18.6" cy="5.5" r="2.6" fill="#e0f2fe" stroke="${INK}" stroke-width="2"/>`,

  moon: `<path d="M17.8 14.5A7.6 7.6 0 0 1 9.5 6.2a7.5 7.5 0 0 1 .4-2.4A8.4 8.4 0 1 0 20.2 14.1a7.5 7.5 0 0 1-2.4.4z" fill="#ffe84d" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="17.8" cy="6.2" r="1.5" fill="#fff8c4"/>`,

  sun: `<circle cx="12" cy="12" r="5" fill="#ffe047" stroke="${INK}" stroke-width="2.4"/><path d="M12 2.4v2.4M12 19.2v2.4M2.4 12h2.4M19.2 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2 17.1 6.9M6.9 17.1l-1.7 1.7" stroke="#ffbe1a" stroke-width="2.8" stroke-linecap="round"/>`,

  water: `<path d="M12 2.2S4.6 10.6 4.6 14.8a7.4 7.4 0 0 0 14.8 0C19.4 10.6 12 2.2 12 2.2z" fill="#38bdf8" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M8.4 13.6a3.6 3.6 0 0 0 2.6 4.4" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.86"/>`,

  // 3 kolorowe karty 1:1 jak BRAWLERS / ZADYMIARZE!
  card: `<rect x="2.2" y="5.6" width="11.2" height="14.8" rx="2.2" transform="rotate(-10 7.8 13)" fill="#ef4444" stroke="${INK}" stroke-width="2.3"/><rect x="10.6" y="5.6" width="11.2" height="14.8" rx="2.2" transform="rotate(10 16.2 13)" fill="#38bdf8" stroke="${INK}" stroke-width="2.3"/><rect x="6.2" y="3.2" width="11.6" height="16.4" rx="2.4" fill="#ffe84d" stroke="${INK}" stroke-width="2.5"/><path d="M12 7.2 13.4 10l3.1.4-2.2 2.2.5 3.1L12 14.2 9.2 15.7l.5-3.1-2.2-2.2 3.1-.4L12 7.2z" fill="#a855f7" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`,

  shield: `<path d="M12 2.2 20.5 5.4v6.8c0 5.1-3.6 8.6-8.5 10.2C7.1 20.8 3.5 17.3 3.5 12.2V5.4L12 2.2z" fill="#38bdf8" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M12 5.2v13.8" stroke="#bae6fd" stroke-width="2" opacity="0.55"/><path d="M12 7.6 13.7 11l3.6.5-2.6 2.5.6 3.6L12 15.8l-3.3 1.8.6-3.6L6.7 11.5l3.6-.5L12 7.6z" fill="#ffe047" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,

  play: `<path d="M6 3.6 20.4 12 6 20.4V3.6z" fill="#ffffff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`,

  // Złoty Bilet 1:1 jak BRAWL PASS!
  ticket: `<path d="M2.4 6.2h19.2v4.1a2.1 2.1 0 0 0 0 3.4v4.1H2.4v-4.1a2.1 2.1 0 0 0 0-3.4V6.2z" fill="#ffe84d" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M2.4 13.7h19.2v4.1H2.4v-4.1z" fill="#f59e0b" opacity="0.55"/><path d="M9.4 6.4v11.2" stroke="${INK}" stroke-width="2" stroke-dasharray="2.4 2"/><path d="M15.4 9.1 16.6 11.4l2.5.4-1.8 1.7.4 2.4-2.3-1.2-2.3 1.2.4-2.4-1.8-1.7 2.5-.4 1.2-2.3z" fill="#38bdf8" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,

  // 3 kolorowe buźki 1:1 jak FRIENDS!
  friends: `<circle cx="7" cy="9.5" r="4.2" fill="#38bdf8" stroke="${INK}" stroke-width="2.2"/><circle cx="5.7" cy="9.2" r="0.7" fill="${INK}"/><circle cx="8.3" cy="9.2" r="0.7" fill="${INK}"/><path d="M5.6 11c.8.7 2 .7 2.8 0" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/><circle cx="17" cy="9.5" r="4.2" fill="#ff7ac6" stroke="${INK}" stroke-width="2.2"/><circle cx="15.7" cy="9.2" r="0.7" fill="${INK}"/><circle cx="18.3" cy="9.2" r="0.7" fill="${INK}"/><path d="M15.6 11c.8.7 2 .7 2.8 0" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/><circle cx="12" cy="14.5" r="4.6" fill="#ffe84d" stroke="${INK}" stroke-width="2.3"/><circle cx="10.5" cy="14" r="0.8" fill="${INK}"/><circle cx="13.5" cy="14" r="0.8" fill="${INK}"/><path d="M10.4 16c1 .9 2.2.9 3.2 0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`,

  // Radosne sztuczki ✨
  trick: `<path d="M12 2.4 14.3 8.2 20 10.5 14.3 12.8 12 18.6 9.7 12.8 4 10.5 9.7 8.2 12 2.4z" fill="#ffe84d" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/><path d="M18.8 15.2 19.8 17.5 22 18.5 19.8 19.5 18.8 21.8 17.8 19.5 15.6 18.5 17.8 17.5 18.8 15.2z" fill="#ff7ac6" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="6.2" cy="18.2" r="2.1" fill="#5ce1ff" stroke="${INK}" stroke-width="1.5"/>`,

  gear: `<circle cx="12" cy="12" r="7.6" fill="none" stroke="#e2e8f0" stroke-width="3.8" stroke-dasharray="3.2 2.6"/><circle cx="12" cy="12" r="7.6" fill="none" stroke="${INK}" stroke-width="1.6"/><circle cx="12" cy="12" r="3.6" fill="#38bdf8" stroke="${INK}" stroke-width="2.2"/>`
});

export function hasBrawlIcon(name) {
  return Boolean(ICON_BODY[name]);
}

export function brawlIcon(name, size = 24, className = '') {
  const body = ICON_BODY[name] || ICON_BODY.star;
  const s = Math.max(12, Math.round(Number(size) || 24));
  const cls = className ? ` class="${className}"` : '';
  return `<svg${cls} width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" style="display:block;flex-shrink:0;overflow:visible;filter:drop-shadow(0 2px 0 rgba(9,13,31,0.55));">${body}</svg>`;
}

export function getBrawlIconList() {
  return Object.keys(ICON_BODY);
}
