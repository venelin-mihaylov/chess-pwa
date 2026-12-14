// Downtown icon set, style A: "solid duotone".
// Filled friendly shapes, body in --ic-base with an --ic-ink outline, accents in the street tint.
// Colours come only from the --ic-* CSS variables (set by the app per theme and per street).
// Classes a-spin / a-steam / a-wave / a-blink / a-bob / a-sun mark the parts that may be animated.

export const VIEWBOX = "0 0 64 64";

const I = "var(--ic-ink)", B = "var(--ic-base)", T = "var(--ic-tint)", U = "var(--ic-tint-2)";
const G = "var(--ic-glass)", GR = "var(--ic-green)", SK = "var(--ic-sky)", SA = "var(--ic-sand)", GO = "var(--ic-gold)";
const SH = `fill="${I}" stroke="none" opacity=".13"`; // soft shade, right/bottom side
const N = `fill="none"`;
// the drawing is fitted to 4..60 including the outline (stroke renders at 2.6)
const w = (s) => `<g transform="translate(1.6 1.6) scale(.95)" fill="${B}" stroke="${I}" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round">${s}</g>`;
const WAVES = `<path class="a-wave" ${N} d="M5 57c4.5-2.2 9-2.2 13.5 0s9 2.2 13.5 0 9-2.2 13.5 0 9 2.2 13.5 0"/>`;
const STEAM = (x1, x2, y) => `<g class="a-steam" ${N}><path d="M${x1} ${y}c-2.5-3 2.5-5.5 0-9M${x2} ${y}c-2.5-3 2.5-5.5 0-9"/></g>`;

const car = (c) => `<rect x="12" y="49" width="9" height="8" rx="2.5" fill="${I}"/><rect x="43" y="49" width="9" height="8" rx="2.5" fill="${I}"/>
<path fill="${G}" d="M14 40l4-9.5a4 4 0 0 1 3.7-2.5h20.6a4 4 0 0 1 3.7 2.5l4 9.5z"/>
<rect x="8" y="40" width="48" height="13" rx="5" fill="${c}"/><path ${SH} d="M9.5 48h45v1a3 3 0 0 1-3 3h-39a3 3 0 0 1-3-3z"/>
<path d="M27 46.5h10"/>`;
const blade = `<path d="M32 28c-3-5-3.5-12 0-21c3.5 9 3 16 0 21z"/>`;

const RAW = {
  "Corner Shop": `<rect x="10" y="24" width="44" height="32" rx="3"/>
<rect x="16" y="37" width="13" height="11" rx="1.5" fill="${G}"/><rect x="35" y="37" width="12" height="19" rx="1.5" fill="${U}"/><path d="M38.5 46.5v1"/>
<path fill="${T}" d="M14 9h36l8 14a6.5 6.5 0 0 1-13 0a6.5 6.5 0 0 1-13 0a6.5 6.5 0 0 1-13 0a6.5 6.5 0 0 1-13 0z"/>
<path fill="${B}" d="M23 9h9v14a6.5 6.5 0 0 1-13 0zM41 9h9l8 14a6.5 6.5 0 0 1-13 0z"/>`,

  "Bakery": `${STEAM(25, 38, 19)}
<path fill="${T}" d="M7 39c0-9 10-15 25-15s25 6 25 15c0 6-4 11-10 11H17c-6 0-10-5-10-11z"/>
<path ${SH} d="M8.5 42c2 3 5 4.5 9 4.5h29c4 0 7-1.5 9-4.5c-1 4-4 6.7-8.5 6.7H17c-4.5 0-7.5-2.7-8.5-6.7z"/>
<g fill="${U}" stroke-width="2"><ellipse cx="22.7" cy="34" rx="2" ry="5" transform="rotate(-24 22.7 34)"/><ellipse cx="32.2" cy="32.5" rx="2" ry="5" transform="rotate(-24 32.2 32.5)"/><ellipse cx="41.7" cy="34" rx="2" ry="5" transform="rotate(-24 41.7 34)"/></g>`,

  "Café": `${STEAM(25, 35, 19)}
<path ${N} d="M44 30h4a6 6 0 0 1 0 12h-5"/>
<path d="M14 25h32v11c0 9-6 16-14 16h-4c-8 0-14-7-14-16z"/>
<path fill="${T}" d="M14 25h32v7H14z"/><path ${SH} d="M39 33h5.7v3c0 8.5-5.5 14.7-12.7 14.7c5-2.7 7-8.7 7-14.7z"/>
<rect x="8" y="52" width="44" height="5.5" rx="2.7" fill="${U}"/>`,

  "Bookshop": `<rect x="6" y="20" width="52" height="35" rx="3" fill="${T}"/>
<path d="M32 22c-5-4.5-12-5.5-22-4.5v30c10-1 17 0 22 4.5c5-4.5 12-5.5 22-4.5v-30c-10-1-17 0-22 4.5z"/>
<path ${SH} d="M32 22c5-4.5 12-5.5 22-4.5v30c-10-1-17 0-22 4.5z"/><path d="M32 22v30"/>
<path stroke-width="2.2" opacity=".45" d="M15.5 26c4 0 7.5.8 11 2.5M15.5 33c4 0 7.5.8 11 2.5M15.5 40c4 0 7.5.8 11 2.5"/>
<path fill="${T}" d="M40 19.3v13.2l3.5-3 3.5 3V17.8"/>`,

  "Fashion Store": `<path ${N} d="M32 16v-3.5a3.5 3.5 0 1 0-3.5-3.5"/>
<path fill="${T}" d="M25 16c2 5.5 12 5.5 14 0l4 4-4.5 10L51 52c-12 5-26 5-38 0l12.5-22L21 20z"/>
<path ${SH} d="M38.5 30L51 52c-6 2.5-12.5 3.7-19 3.7c5-6 7-15 6.5-25.7z"/>
<path fill="${B}" d="M25.5 28h13v4.5h-13z"/>`,

  "Shoe Shop": `<path fill="${T}" d="M7 46V23a2 2 0 0 1 3.6-1.2c2.5 3.5 7.5 3.5 10-.3l4-3.5a2 2 0 0 1 2.8.2L40 32c4 3 8 3.5 12 5c3.5 1.2 5 4 5 9z"/>
<path fill="${U}" d="M46.5 35c-2.5 3-3.2 7-2.5 11H57c0-5-1.5-7.8-5-9c-2-.7-3.8-1.2-5.5-2z"/>
<path d="M5.5 46h53v3.5a5 5 0 0 1-5 5h-43a5 5 0 0 1-5-5z"/><path ${SH} d="M7 50.5h50.2a3.7 3.7 0 0 1-3.7 2.7h-43a3.7 3.7 0 0 1-3.5-2.7z"/>
<path stroke-width="3" d="M27.5 23.5l-4.5 4.5M33 28.5l-4.5 4.5M38.5 33.5l-4.5 4.5"/>`,

  "Supermarket": `<rect x="24" y="8" width="10" height="16" rx="2"/><circle cx="43.5" cy="14" r="6" fill="${GR}"/>
<path ${N} d="M5 10h4.5a3 3 0 0 1 2.9 2.3l1.4 5.7"/>
<path fill="${T}" d="M13.5 18h43a2 2 0 0 1 1.9 2.6l-4.8 16.3a3 3 0 0 1-2.9 2.1H21.8a3 3 0 0 1-2.9-2.3z"/>
<path ${SH} d="M17.5 31h37.7l-1.7 5.6a1.7 1.7 0 0 1-1.7 1.2h-30a1.7 1.7 0 0 1-1.7-1.3z"/>
<path stroke-width="2.2" d="M28 22.5v12M36 22.5v12M44 22.5v12"/>
<path ${N} d="M21 39l-2 5.5a1.5 1.5 0 0 0 1.4 2H52"/>
<circle cx="24" cy="53" r="3.8"/><circle cx="47" cy="53" r="3.8"/>`,

  "Cinema": `<rect x="8" y="34" width="48" height="23" rx="3.5"/><path ${SH} d="M9.3 50h45.4v3.5a2.2 2.2 0 0 1-2.2 2.2h-41a2.2 2.2 0 0 1-2.2-2.2z"/>
<path class="a-blink" fill="${T}" d="M27.5 39.5l10 5.5-10 5.5z"/>
<rect x="8" y="26" width="48" height="8" rx="1.5" fill="${T}"/><path stroke="none" fill="${B}" d="M19 27.3h8l-3 5.4h-8zM35 27.3h8l-3 5.4h-8zM51 27.3h3.7v5.4H48z"/>
<rect x="8" y="26" width="48" height="8" rx="1.5" ${N}/>
<g transform="rotate(-12 8 26)"><rect x="8" y="18" width="48" height="8" rx="1.5" fill="${T}"/><path stroke="none" fill="${B}" d="M16 19.3h8l3 5.4h-8zM32 19.3h8l3 5.4h-8zM48 19.3h6.7v5.4H51z"/><rect x="8" y="18" width="48" height="8" rx="1.5" ${N}/></g>`,

  "Gym": `<g transform="rotate(-28 32 32)"><rect x="5" y="29" width="54" height="6" rx="3"/>
<rect x="8.5" y="21" width="8" height="22" rx="3.5" fill="${U}"/><rect x="47.5" y="21" width="8" height="22" rx="3.5" fill="${U}"/>
<rect x="15.5" y="14.5" width="10" height="35" rx="4" fill="${T}"/><rect x="38.5" y="14.5" width="10" height="35" rx="4" fill="${T}"/>
<path ${SH} d="M16.8 36h7.4v9.5a2.7 2.7 0 0 1-2.7 2.7h-2a2.7 2.7 0 0 1-2.7-2.7zM39.8 36h7.4v9.5a2.7 2.7 0 0 1-2.7 2.7h-2a2.7 2.7 0 0 1-2.7-2.7z"/></g>`,

  "Restaurant": `<circle cx="32" cy="32" r="16.5"/><circle cx="32" cy="32" r="9.5" fill="${T}"/>
<path ${SH} d="M32 47.2a15.2 15.2 0 0 0 15.2-15.2a15.2 15.2 0 0 0-1-5.4a16 16 0 0 1-21 19.3a15.2 15.2 0 0 0 6.8 1.3z"/>
<g stroke-width="3.2"><path ${N} d="M4.5 9v9a4.2 4.2 0 0 0 8.4 0V9M8.7 9v46"/>
<path d="M56 55V9c-4 3.5-5.5 10-5.5 17c0 4 2 6.5 5.5 6.5"/></g>`,

  "Hotel": `<path d="M32 12V4.5"/><path class="a-wave" fill="${T}" d="M32 4.5h11.5l-3 3.5 3 3.5H32z"/>
<rect x="16" y="12" width="32" height="44" rx="3"/><path ${SH} d="M41 13.3h5.7v41.4H41z"/>
<g fill="${G}" stroke-width="2.2"><rect x="21" y="17.5" width="6" height="6.5" rx="1"/><rect x="29" y="17.5" width="6" height="6.5" rx="1"/><rect x="37" y="17.5" width="6" height="6.5" rx="1"/>
<rect x="21" y="27.5" width="6" height="6.5" rx="1"/><rect x="29" y="27.5" width="6" height="6.5" rx="1"/><rect x="37" y="27.5" width="6" height="6.5" rx="1"/></g>
<rect x="27.5" y="45" width="9" height="11" rx="1" fill="${U}"/>
<rect x="22" y="39" width="20" height="6" rx="2.5" fill="${T}"/><path d="M6 56h52"/>`,

  "Shopping Mall": `<path ${N} d="M15 21v-3a6.5 6.5 0 0 1 13 0v3"/><rect x="8" y="21" width="27" height="30" rx="3" fill="${U}"/>
<rect x="23" y="29" width="33" height="28" rx="3.5" fill="${T}"/><path ${SH} d="M24.3 49h30.4v4.5a2.2 2.2 0 0 1-2.2 2.2h-26a2.2 2.2 0 0 1-2.2-2.2z"/>
<path ${N} d="M32 35.5v2a7.5 7.5 0 0 0 15 0v-2"/>`,

  "Beach Bar": `<circle cx="44.5" cy="21" r="7.5" fill="${GO}"/><path stroke-width="2" d="M44.5 21v-7M44.5 21l5-5M44.5 21h7"/>
<path d="M24 34L20 11"/><path class="a-wave" fill="${U}" d="M8 17.5a14 14 0 0 1 23-7.5z"/>
<path d="M18 21h28l-3.2 31.3a3 3 0 0 1-3 2.7H24.2a3 3 0 0 1-3-2.7z"/>
<path fill="${T}" d="M19 30.5h26l-2.2 21.8a3 3 0 0 1-3 2.7H24.2a3 3 0 0 1-3-2.7z"/>
<path ${SH} d="M38.5 31.8h5l-2 20a1.7 1.7 0 0 1-1.7 1.9h-4c2-5 2.7-14 2.7-21.9z"/>
<rect x="25" y="37" width="7" height="7" rx="1.5" fill="${B}" opacity=".8" stroke-width="2"/>`,

  "Surf Shop": `<g transform="rotate(16 32 30)"><path fill="${U}" d="M32 4c8 9 11.5 19 11.5 29c0 9-4 17-11.5 23c-7.5-6-11.5-14-11.5-23c0-10 3.5-20 11.5-29z"/>
<path fill="${T}" stroke="none" d="M21 27h22c.5 2.5.5 5 .5 8h-23c0-3 0-5.5.5-8z"/><path stroke-width="2.2" d="M20.8 27h22.4M20.5 35h23"/><path d="M32 5v50"/>
<path ${N} d="M32 4c8 9 11.5 19 11.5 29c0 9-4 17-11.5 23c-7.5-6-11.5-14-11.5-23c0-10 3.5-20 11.5-29z"/></g>
<path class="a-wave" fill="${SK}" d="M4 49c4.5-3.5 9.5-3.5 14 0s9.5 3.5 14 0 9.5-3.5 14 0 9.5 3.5 14 0v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/>`,

  "Marina": `<g class="a-bob"><path d="M31 6v37"/><path fill="${T}" d="M35 7c8.5 8 13.5 18 14.5 30H35z"/><path fill="${U}" d="M27 13c-6 6-10.5 14-11.5 24H27z"/>
<path d="M7 42h50l-5.5 9a5 5 0 0 1-4.3 2.5H16.8a5 5 0 0 1-4.3-2.5z"/><path ${SH} d="M11 47.5h42.5l-2.5 3.5c-.7 1-2 1.3-3 1.3H16.5c-1.2 0-2.3-.5-3-1.3z"/></g>${WAVES}`,

  "Garden Villa": `<rect x="27" y="29" width="27" height="26" rx="2"/><path ${SH} d="M48 31h4.7v23H48z"/>
<path fill="${T}" d="M22.5 31.5L40.5 13l18 18.5z"/>
<rect x="32" y="40" width="8" height="15" rx="1" fill="${U}"/><rect x="43.5" y="38" width="7" height="7" rx="1" fill="${G}"/>
<path stroke-width="3.4" d="M15 55V40"/><circle cx="15" cy="29" r="10.5" fill="${GR}"/><path ${SH} d="M22.5 22.5a9.2 9.2 0 0 1-12 13.5a9.2 9.2 0 0 0 12-13.5z"/>
<path fill="${GR}" d="M43 55.5a5.5 5.5 0 0 1 6-8a5.5 5.5 0 0 1 9.5 3.5a3.2 3.2 0 0 1-.5 4.5z"/><path d="M5 56h54"/>`,

  "Pool Villa": `<rect x="12" y="14" width="40" height="23" rx="2"/><rect x="17" y="21" width="19" height="16" rx="1" fill="${G}"/><path d="M26.5 21v16"/>
<rect x="40" y="23" width="7.5" height="14" rx="1" fill="${U}"/>
<rect x="6" y="8" width="52" height="7" rx="2.5" fill="${T}"/><path d="M5 37.5h54"/>
<rect x="6" y="43" width="52" height="15" rx="5.5" fill="${SK}"/>
<path class="a-wave" ${N} stroke-width="2.2" opacity=".55" d="M13 51c2.5-2 5-2 7.5 0s5 2 7.5 0 5-2 7.5 0"/>
<path ${N} d="M43 51v-9.5a3.5 3.5 0 0 1 7 0V51"/>`,

  "Sea-View Villa": `<circle class="a-sun" cx="15" cy="23" r="7.5" fill="${GO}"/>
<path fill="${SK}" d="M4 44h30v14H8a4 4 0 0 1-4-4z"/><path class="a-wave" ${N} stroke-width="2.2" opacity=".55" d="M9 51c2-1.7 4-1.7 6 0s4 1.7 6 0"/>
<path fill="${GR}" d="M21 58c6-4 4-11 8-15.5c1.5-1.7 3-2.5 5.5-2.5H60v14a4 4 0 0 1-4 4z"/>
<rect x="32" y="24" width="24" height="16" rx="2"/><rect x="36.5" y="29" width="15" height="7" rx="1" fill="${G}"/>
<path fill="${T}" d="M28.5 25.5L44 11l15.5 14.5z"/>`,

  "Train Station": `<path ${N} d="M24 47l-7 11M40 47l7 11M19.5 54.5h25"/>
<path d="M15 14a8 8 0 0 1 8-8h18a8 8 0 0 1 8 8v27a6 6 0 0 1-6 6H21a6 6 0 0 1-6-6z"/>
<path fill="${T}" d="M15 31h34v10a6 6 0 0 1-6 6H21a6 6 0 0 1-6-6z"/><path ${SH} d="M16.3 41.5h31.4a4.7 4.7 0 0 1-4.7 4.2H21a4.7 4.7 0 0 1-4.7-4.2z"/>
<rect x="20" y="12" width="24" height="14" rx="3.5" fill="${G}"/>
<circle cx="22.5" cy="38" r="2.8" fill="${GO}" stroke-width="2.2"/><circle cx="41.5" cy="38" r="2.8" fill="${GO}" stroke-width="2.2"/><path d="M29 38h6"/>`,

  "Bus Station": `<g class="a-bob"><rect x="4.5" y="15" width="55" height="33" rx="6.5"/>
<path fill="${T}" d="M4.5 33h55v7h-55z"/><path ${SH} d="M5.8 41.3h52.4v.7a5.2 5.2 0 0 1-5.2 4.7H11a5.2 5.2 0 0 1-5.2-4.7z"/>
<g fill="${G}" stroke-width="2.2"><rect x="9.5" y="20" width="9.5" height="9.5" rx="1.5"/><rect x="22" y="20" width="9.5" height="9.5" rx="1.5"/><rect x="34.5" y="20" width="9.5" height="9.5" rx="1.5"/>
<path d="M47.5 20h4.5a3.5 3.5 0 0 1 3.5 3.5v6h-8z"/></g>
<circle cx="17" cy="48" r="5.5"/><circle cx="47" cy="48" r="5.5"/><circle cx="17" cy="48" r="1" fill="${I}"/><circle cx="47" cy="48" r="1" fill="${I}"/></g>`,

  "Ferry Port": `<circle class="a-steam" cx="48" cy="8" r="2.8" fill="${U}" stroke-width="2.2"/>
<g class="a-bob"><rect x="37" y="14" width="9" height="13" rx="1.5" fill="${T}"/><rect x="15" y="18" width="18" height="10" rx="2"/><path fill="${G}" stroke-width="2.2" d="M19.5 22h9v6h-9z"/>
<rect x="10" y="27" width="42" height="12" rx="2.5"/>
<g fill="${G}" stroke-width="2.2"><rect x="15" y="30.5" width="7" height="5" rx="1.2"/><rect x="25.5" y="30.5" width="7" height="5" rx="1.2"/><rect x="36" y="30.5" width="7" height="5" rx="1.2"/></g>
<path d="M4.5 39h55l-5 11a5 5 0 0 1-4.5 3H14a5 5 0 0 1-4.5-3z"/><path stroke="${T}" stroke-width="4" d="M11.5 45.5h41"/><path ${N} d="M4.5 39h55l-5 11a5 5 0 0 1-4.5 3H14a5 5 0 0 1-4.5-3z"/></g>${WAVES}`,

  "Airport": `<g transform="rotate(45 32 32)"><path fill="${T}" d="M28 23L6.5 37v6.5L28 37zM36 23l21.5 14v6.5L36 37zM28 48l-6.5 5v5l10.5-3 10.5 3v-5L36 48z"/>
<path d="M32 4c-3 0-4.5 4.5-4.5 8.5v38.5l4.5 3.5 4.5-3.5V12.5c0-4-1.5-8.5-4.5-8.5z"/>
<path ${SH} d="M33 5.5c1.5 1.5 2.2 4.5 2.2 7v38l-2.2 1.8z"/><path fill="${G}" stroke-width="2.2" d="M29.3 14a2.7 3.2 0 0 1 5.4 0z"/></g>`,

  "Solar Farm": `<g class="a-sun"><circle cx="45" cy="16" r="5.5" fill="${GO}"/><path d="M45 5v2M45 25v2M34 16h2M54 16h2M37.2 8.2l1.5 1.5M52.8 8.2l-1.5 1.5M37.2 23.8l1.5-1.5M52.8 23.8l-1.5-1.5"/></g>
<path d="M32 49v8M23 57h18"/>
<path fill="${SK}" d="M15.5 29h33a2 2 0 0 1 1.9 1.3l7 18a2 2 0 0 1-1.9 2.7h-47a2 2 0 0 1-1.9-2.7l7-18a2 2 0 0 1 1.9-1.3z"/>
<path stroke-width="2.2" d="M32 29v22M10.5 40h43M23.5 29l-4 22M40.5 29l4 22"/>`,

  "Wind Farm": `<path d="M30 57l1-27h2l1 27z"/>
<path fill="${GR}" d="M5 58c7-6 16-7.5 27-5.5c9 1.6 18 .5 27 5.5z"/>
<g class="a-spin"><circle cx="32" cy="28" r="22" fill="none" stroke="none"/>${blade}<g transform="rotate(120 32 28)">${blade}</g><g transform="rotate(240 32 28)">${blade}</g></g>
<circle cx="32" cy="28" r="3.2" fill="${T}"/>`,

  "Breaking News": `<path d="M47 22h6a3 3 0 0 1 3 3v24.5a4.5 4.5 0 0 1-9 0z"/><path ${SH} d="M48.3 23.3h4.7a1.7 1.7 0 0 1 1.7 1.7v24.5a3.2 3.2 0 0 1-6.4 0z"/>
<path d="M8 13a3 3 0 0 1 3-3h33a3 3 0 0 1 3 3v36.5a4.5 4.5 0 0 0 4.5 4.5H13a5 5 0 0 1-5-5z"/>
<rect class="a-blink" x="14" y="16" width="27" height="8" rx="2" fill="${T}"/>
<rect x="14" y="29.5" width="12" height="11" rx="1.5" fill="${U}"/>
<path d="M31.5 31h9.5M31.5 38h9.5M14.5 46.5h26"/>`,

  "Parking Fine": `<rect x="24.5" y="34" width="5" height="22" rx="1"/><path d="M19 56.5h16"/>
<rect x="9" y="6" width="36" height="30" rx="6" fill="${SK}"/><rect x="14.5" y="11" width="25" height="20" rx="3" stroke="none"/>
<path ${N} stroke-width="4.2" d="M22 28V14.5h6.5a4.5 4.5 0 0 1 0 9H22"/>
<g transform="rotate(12 47 43)"><rect x="38" y="30" width="18" height="25" rx="2.5" fill="${GO}"/><path d="M42.5 37h9M42.5 43h9M42.5 49h5"/></g>`,

  "Start": `<path stroke-width="3.4" d="M14 7v51"/><path d="M8 58h12"/>
<g class="a-wave"><path fill="${GR}" d="M14 10c8-4 14 3.5 22 1s11-3.5 20-1v24c-9-2.5-12-1.5-20 1s-14-5-22-1z"/>
<path ${SH} d="M15.3 29c8-3 13 4 20.7 1.5s11-3 18.7-1.3v3.1c-7.5-1.7-11-1-18.7 1.4s-13-4.7-20.7-1.2z"/>
<path ${N} stroke-width="3.2" d="M26 22.5h17M37.5 17l5.5 5.5-5.5 5.5"/></g>`,

  "Traffic Jam": `<g transform="translate(6.4 -18) scale(.8)">${car(U)}<g class="a-blink"><circle cx="16.5" cy="46.5" r="2.8" fill="${GO}" stroke-width="2.2"/><circle cx="47.5" cy="46.5" r="2.8" fill="${GO}" stroke-width="2.2"/></g></g>
${car(T)}<circle cx="16.5" cy="46.5" r="2.8" fill="${GO}" stroke-width="2.2"/><circle cx="47.5" cy="46.5" r="2.8" fill="${GO}" stroke-width="2.2"/>`,

  "City Park": `<rect x="19" y="36" width="6" height="20" rx="1" fill="${SA}"/>
<circle cx="22" cy="23" r="16" fill="${GR}"/><path ${SH} d="M33.5 13a14.7 14.7 0 0 1-19 22a14.7 14.7 0 0 0 19-22z"/>
<path d="M41 48v8M55 48v8"/><rect x="37.5" y="43.5" width="21" height="4.5" rx="2" fill="${T}"/><rect x="39" y="34.5" width="18" height="4.5" rx="2" fill="${T}"/><path d="M5 56.5h54"/>`,

  "Wrong Turn": `<rect x="29.5" y="44" width="5" height="14" rx="1"/>
<rect x="16.5" y="11" width="31" height="31" rx="5.5" fill="${GO}" transform="rotate(45 32 26.5)"/>
<rect x="20.5" y="15" width="23" height="23" rx="3" stroke="none" transform="rotate(45 32 26.5)"/>
<path ${N} stroke-width="3.4" d="M27 33.5V26a5 5 0 0 1 10 0v6M33 28.5l4 4 4-4"/>`,

};

const fin = (s) => w(s.replace(/\n/g, ""));

export const ICONS = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [k, fin(v)]));

export const CARD = fin(`<rect x="13" y="5" width="30" height="54" rx="6.5"/><rect x="17.5" y="12" width="21" height="36" rx="2" fill="${G}"/><path d="M25 53.5h6"/>
<rect x="25" y="18" width="33" height="19" rx="5" fill="${T}"/><path d="M31.5 25h14M31.5 31h9"/>
<circle class="a-blink" cx="55.5" cy="19" r="4.5" fill="${GO}"/>`);
