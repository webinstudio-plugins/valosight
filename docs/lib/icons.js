const glyphs = {
  team: '<path d="M2 21v-3c0-6 13-6 13 0v3M16 4a4 4 0 0 1 0 8m2 2c3 1 4 2 4 6"/><circle cx="8" cy="8" r="4"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  flame: '<path d="M12 22c-10 0-10-9-5-15 0 3 1 4 2 4 2-3 4-6 2-10 12 8 12 21 1 21Z"/><path d="M12 22c-4 0-4-5 0-9 4 4 4 9 0 9Z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  route: '<path d="M6 18 21 3l-4 15-5-6-6-4 15-5"/><circle cx="5" cy="19" r="2"/>',
  compare: '<path d="M12 3v18M8 5H3v5h5M8 14H5v5h3M16 5h2v5h-2m0 4h5v5h-5"/>',
  grid: '<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',
  swap: '<path d="M3 7h17l-4-4M21 17H4l4 4"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 10-13h-8z"/>',
  label: '<path d="M3 8V4h18v4M12 4v16m-4 0h8"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  play: '<path d="M6 4v16l14-8z" fill="currentColor" stroke-width="1"/>',
  pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  restart: '<path d="M4 5v14M19 5 8 12l11 7z" fill="currentColor"/>',
  bars: '<path d="M4 21V10h3v11zm7 0V3h3v18zm7 0V7h3v14z"/>',
  rise: '<path d="m3 17 7-7 4 4 7-8m-6 0h6v6"/>',
  coins: '<ellipse cx="9" cy="6" rx="7" ry="3"/><path d="M2 6v8c0 2 4 3 7 3M2 10c0 2 4 3 7 3m7-7v3"/><circle cx="16" cy="16" r="6"/>',
  attack: '<path d="m4 20 3-3m-3-3 6 6M7 13l10-10h4v4L11 17M4 3h3l4 4m5 6 3 3m-4 2 4-4m-2 3 3 3"/>',
  flask: '<path d="M9 3h6M10 4v6l-6 9 1 2h14l1-2-6-9V4M8 14h8"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  filter: '<path d="M3 6h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="17" r="2"/>',
  trap: '<path d="M4 8v8m16 0V8M2 6l4-3v6m16-3-4-3v6M2 18l4 3v-6m16 3-4 3v-6M7 12h10M9 7l3 3 3-3m0 10-3-3-3 3"/>',
  recon: '<path d="m5 14 7-11 7 11M8 17l4 4 4-4M3 5l-2 5 2 5M21 5l2 5-2 5"/><circle cx="12" cy="13" r="2"/>',
  smokes: '<circle cx="12" cy="12" r="9"/><path d="m4 11 6-5 8 6M5 15l6-5 6 5 4-3M8 19l5-5 5 4"/>',
  stall: '<path d="M3 6l6 3 3-6 3 6 6-3-3 6 3 6-6-3-3 6-3-6-6 3 3-6z"/>',
  flashes: '<path d="M13 2l2 7 7 2-7 3-2 8-3-8-8-3 8-2Z"/>',
  warning: '<path d="M12 3 2 21h20ZM12 10v4m0 3v.1"/>',
  book: '<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  cross: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/><circle cx="12" cy="12" r="1"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  shield: '<path d="m12 3 8 3v5q0 6-8 10-8-4-8-10V6z"/><path d="m9 12 2 2 4-5"/>',
  db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 6v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  intel: '<path d="m13 2-9 12h7l-1 8 10-13h-8z"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 9v11"/>',
  arrow: '<path d="m8 4 8 8-8 8"/>', back: '<path d="m16 4-8 8 8 8"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2 6M4 4v7h7"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>', copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  print: '<path d="M6 8V3h12v5M6 17H3V9h18v8h-3"/><path d="M6 14h12v7H6z"/>',
  down: '<path d="M12 3v13m-5-5 5 5 5-5M4 18v3h16v-3"/>',
  valorant: '<path fill="currentColor" stroke="none" d="M2 4v10l6 7h8L2 4Zm20 0-9 11h6l3-4z"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2c0-8 16-8 16 0v2"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 1v3m8 8h3"/>'
};
export function icon(name, size = 16) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
}
export const logo = `<svg width="35" height="35" viewBox="0 0 40 40" aria-hidden="true"><path fill="#0095ff" d="m1 7 18 25 4-6L11 9zm37 0L22 18l5 5z"/><path fill="#ff4655" d="m22 3 4 6-5 6-4-6z"/></svg>`;
export function teamMark(id) {
  const paths = {
    "sentinels-vct": "M2 2h17l-4 4H7v3L2 14zm19 5v15H4l4-4h8v-5l-8 3V9l5-1v3z",
    "g2-vct": "M2 4l8 2 2-5 2 5 8-2-3 7 1 5-8 7-8-7 1-5zm4 5 3 5 3 2 3-2 3-5-6 3z",
    "cloud9-self": "M4 16c-5-5 3-12 8-7-1-8 10-8 10-1 0 3-3 5-6 5 6 5-2 12-7 7l3-2c2 2 5-1 3-3L9 11c-4-4-7 2-3 3 1 1 3 0 4-1l2 2c-3 4-6 4-8 1z"
  };
  const p = paths[id === "cloud9-gc" ? "cloud9-self" : id];
  return p ? `<svg class="team-mark ${id}" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="${p}"/></svg>` : icon("db", 15);
}
