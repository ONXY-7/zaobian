/** 灶边内联 SVG 图标。全部用 currentColor 描边，离线可用、不依赖图标字体。 */

export const ICONS = {
  home: '<path d="M3.5 10.8 12 3.5l8.5 7.3"/><path d="M5.5 9v10.6a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9"/><path d="M9.5 20.6v-6h5v6"/>',
  pantry: '<path d="M4 10h16l-1.6 9.1a1.5 1.5 0 0 1-1.5 1.3H7.1a1.5 1.5 0 0 1-1.5-1.3L4 10Z"/><path d="m8.5 10 2-6.5M15.5 10l-2-6.5M9 14h6"/>',
  book: '<path d="M12 6.5C9.5 4.8 6.4 4.5 3.5 5.2v13.3c2.9-.7 6-.4 8.5 1.3 2.5-1.7 5.6-2 8.5-1.3V5.2c-2.9-.7-6-.4-8.5 1.3Z"/><path d="M12 6.5v13.3"/>',
  receipt: '<path d="M6 3.5h12a1 1 0 0 1 1 1v16l-2.4-1.5-2.3 1.5-2.3-1.5L9.7 20.5 7.4 19 5 20.5v-16a1 1 0 0 1 1-1Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  settings: '<path d="M4 6h9M18 6h2M4 12h2M10 12h10M4 18h6M15 18h5"/><circle cx="15.5" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="13" cy="18" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.3 4.3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 20c.4-3.4 2.4-5.2 5.5-5.2s5.1 1.8 5.5 5.2"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16.2 14.5c2.3.2 3.8 1.8 4.2 4.3"/>',
  'chevron-left': '<path d="m14.5 5-7 7 7 7"/>',
  'chevron-right': '<path d="m9.5 5 7 7-7 7"/>',
  'chevron-down': '<path d="m5 9 7 7 7-7"/>',
  heart: '<path d="M20.6 5.8a5 5 0 0 0-7.1 0L12 7.3l-1.5-1.5a5 5 0 0 0-7.1 7.1L12 21l8.6-8.1a5 5 0 0 0 0-7.1Z"/>',
  pencil: '<path d="M4 20h4l10.7-10.7a2.1 2.1 0 0 0 0-3L17.2 4.8a2.1 2.1 0 0 0-3 0L3.5 15.5V20Z"/><path d="m13.2 5.8 5 5M4 20h16"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13.5h9l1-13.5M10 11v6M14 11v6"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/>',
  sparkles: '<path d="m12 3 1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3ZM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2ZM5 14l.7 1.8 1.8.7-1.8.7L5 19l-.7-1.8-1.8-.7 1.8-.7L5 14Z"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.2 2.8 7.6 7 9.5 4.2-1.9 7-5.3 7-9.5V6l-7-3Z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
  leaf: '<path d="M20.5 4.5C12 4 5.5 7.5 5.5 14.5c0 2.3 1.7 4 4 4 7 0 11-6 11-14Z"/><path d="M4 21c2.2-5.2 5.8-8.8 11-11"/>',
  download: '<path d="M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15"/>',
  upload: '<path d="M12 15.5v-11M7.5 8.5 12 4l4.5 4.5M4.5 19.5h15"/>',
  'file-text': '<path d="M6 3.5h7l5 5V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20V3.5Z"/><path d="M13 3.5v5h5M9 12.5h6M9 16h6"/>',
  'arrow-right': '<path d="M4.5 12h15M13.5 6l6 6-6 6"/>',
  utensils: '<path d="M6 3v7M3.8 3v4a2.2 2.2 0 0 0 4.4 0V3M6 10v11M16.5 3c-1.7 1.7-2.5 4.1-2.5 7 0 2 .8 3.3 2.5 3.7V21M16.5 3v8.7"/>',
  flame: '<path d="M12.5 3.2c.5 3-1.8 4.5-2.8 6.4-1.2 2.3-.4 4.2.8 5.4.6-1.4 1.6-2.3 2.9-3 2.4 1.8 3.6 3.9 3.1 6.5-.4 1.8-2 3.3-4.5 3.5-4 .3-6.7-2.3-6.8-5.8-.1-4.7 3.7-7.1 7.3-13Z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M7.5 3v4M16.5 3v4M3.5 10h17"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.2"/>',
  alert: '<path d="M12 3.5 2.8 20h18.4L12 3.5Z"/><path d="M12 9.5v4.8M12 17.2v.2"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.3 8.2A7.2 7.2 0 0 1 19 11M5 13a7.2 7.2 0 0 0 12.7 2.8"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-10Z"/><path d="M4 9.5h16M14.5 14.5H18"/>',
  coins: '<ellipse cx="12" cy="6.5" rx="7.5" ry="3"/><path d="M4.5 6.5v5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-5M4.5 11.5v5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-5"/>',
  file: '<path d="M6 3.5h8l4.5 4.5V20a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5Z"/><path d="M14 3.5V8h4.5"/>'
};

export function icon(name, size = 22, className = '') {
  const body = ICONS[name] || '';
  return `<svg class="icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

/** 品牌标志：深绿底、奶白饭碗、暖橙蒸汽。 */
export function brandMark(size = 36) {
  return `<svg class="brand-svg" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="46" height="46" rx="14" fill="#1F4D3C"/>
    <path d="M15.8 21.5c0-2.9 1.8-3.2 1.8-5.6M24 21.5c0-2.9 1.8-3.2 1.8-5.6M32.2 21.5c0-2.9 1.8-3.2 1.8-5.6" stroke="#F2B56B" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M10.5 25.5h27a13.5 13.5 0 0 1-27 0Z" fill="#FFF8EC"/>
    <rect x="8" y="23" width="32" height="5.2" rx="2.6" fill="#FFF8EC"/>
    <path d="M31.8 12.7c1.8-2.3 4.8-2.8 7.3-2.4.2 2.9-1.4 5.6-4.4 6.1-1.5.2-2.8-.5-3.4-2 .7-.4 1.2-.9 1.6-1.5-.8.2-1.1-.1-1.1-.2Z" fill="#E9784A"/>
  </svg>`;
}
