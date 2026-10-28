// Small line icons (24×24, currentColor).
const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  baby: svg('<circle cx="12" cy="9" r="5.5"/><path d="M9.6 9.2h.01M14.4 9.2h.01"/><path d="M10.3 11.6c.9.7 2.5.7 3.4 0"/><path d="M6.5 20c1-3 3-4.5 5.5-4.5s4.5 1.5 5.5 4.5"/><path d="M12 3.5c.8-1 2-1 2.4-.2"/>'),
  mom: svg('<circle cx="10" cy="4.5" r="2.2"/><path d="M9 8c-2 1-2.5 3-2.3 5.5L8 21"/><path d="M11 8c1.2.6 1.8 1.6 2 2.6 2.8.4 4.5 2.4 4.2 4.8-.3 2.2-2.4 3.4-5.2 3.2L12 21"/>'),
  tip: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.3 1 2.2h5.2c0-.9.4-1.7 1-2.2A6 6 0 0 0 12 3Z"/>'),
  steth: svg('<path d="M5 3v5a4 4 0 0 0 8 0V3"/><path d="M9 12v3a5 5 0 0 0 10 0v-2"/><circle cx="19" cy="11" r="2"/>'),
  calendar: svg('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  heart: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.3 4.5 7 4.5c2.1 0 3.5 1.1 5 3 1.5-1.9 2.9-3 5-3 3.7 0 5.9 3.8 4.5 7.2C19.5 16.4 12 21 12 21Z"/></svg>',
  camera: svg('<path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.6"/>'),
  sound: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  mute: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'),
  reset: svg('<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4.5V9h4.5"/>'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  moon: '<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true"><defs><radialGradient id="mg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3e6"/><stop offset="1" stop-color="#f7b9a6"/></radialGradient></defs><path d="M40 6a26 26 0 1 0 18 40A22 22 0 0 1 40 6Z" fill="url(#mg)"/><circle cx="50" cy="14" r="2" fill="#f7b9a6"/><circle cx="56" cy="24" r="1.3" fill="#f7b9a6"/></svg>',
  today: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/>'),
};
