'use strict';
// All creature and pack pictures are original SVG drawings generated here.
const artCache = {};
const uri = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

function creatureArt(sp) {
  if (artCache[sp.id]) return artCache[sp.id];
  const E = ELEMENTS[sp.el], r = sp.rarity, v = sp.variant;
  const O = '#22312a', f = E.c1, d = E.c2;
  const st = `stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const P = (path, fill = f) => `<path d="${path}" fill="${fill}" ${st}/>`;
  const C = (x, y, rad, fill) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" ${st}/>`;
  const El = (x, y, rx, ry, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${st}/>`;
  const both = s => s + `<g transform="translate(200 0) scale(-1 1)">${s}</g>`;

  // background and scenery
  let out = `<rect width="200" height="160" fill="${E.bg}"/>`;
  if (r >= 3) for (let i = 0; i < 12; i++)
    out += `<path d="M100 90 L${100 + 180 * Math.cos(i * .5236)} ${90 + 180 * Math.sin(i * .5236)} L${100 + 180 * Math.cos(i * .5236 + .22)} ${90 + 180 * Math.sin(i * .5236 + .22)}Z" fill="${f}" opacity=".3"/>`;
  for (let i = 0; i < 7; i++) {
    const x = (sp.seed * 37 + i * 53) % 190 + 5, y = (sp.seed * 17 + i * 29) % 80 + 8;
    out += `<circle cx="${x}" cy="${y}" r="${2 + (i % 3)}" fill="${d}" opacity=".3"/>`;
  }
  out += `<path d="M0 132 Q60 116 110 132 T200 128 V160 H0Z" fill="${d}" opacity=".35"/>`;
  out += `<ellipse cx="100" cy="142" rx="52" ry="8" fill="#000" opacity=".18"/>`;

  // wings (behind the body)
  if (r >= 4 || v === 4 || sp.el === 'wind')
    out += both(P('M68 92 Q20 40 14 70 Q30 74 22 88 Q38 88 34 102 Q52 98 70 112Z', r >= 4 ? d : '#ffffff'));
  // tail
  const tails = [
    P('M135 118 Q182 122 172 80 Q160 104 132 100Z'),
    P('M134 116 Q165 125 168 104 L188 112 L180 90 L160 96 Q158 108 136 102Z', d),
    P('M135 120 Q190 135 178 92 Q176 118 138 104Z') + C(178, 88, 10, d),
    P('M136 118 L160 112 L156 100 L174 96 L170 82 L190 70 L182 96 L170 104 L172 116 L140 128Z', d)
  ];
  out += tails[sp.seed % 4];

  // head features (behind the head)
  const ears = [
    both(P('M70 70 L52 24 L92 52Z') + P('M68 60 L60 38 L82 52Z', d)),
    both(El(64, 40, 13, 30, f) + El(64, 40, 6, 19, d)),
    both(C(62, 52, 19, f) + C(62, 52, 9, d)),
    both(P('M74 60 Q40 52 46 20 Q58 42 90 48Z', '#f6ead2')),
    both(`<path d="M82 56 Q70 30 58 24" fill="none" ${st}/>` + C(58, 24, 8, d)),
    both(P('M66 72 Q22 56 20 96 Q44 98 62 90Z', d))
  ];
  out += ears[v];

  // element crest on top of the head
  const crest = {
    fire: P('M82 54 Q74 30 90 34 Q88 14 104 8 Q100 28 114 30 Q122 20 120 40 Q126 46 116 56Z', '#ffb12e'),
    water: P('M100 12 Q122 40 114 50 Q100 62 86 50 Q78 40 100 12Z', d),
    wind: `<path d="M84 46 Q82 20 110 24 Q128 30 114 40 Q104 44 104 34" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/>`,
    nature: P('M100 52 Q68 44 72 18 Q100 18 100 52Z', '#58b947') + P('M100 52 Q132 44 128 18 Q100 18 100 52Z', '#8edc62'),
    electric: P('M106 6 L84 36 L98 36 L90 58 L120 26 L104 26 L116 6Z', '#fff04d'),
    ice: P('M80 54 L86 26 L94 46 L101 12 L108 46 L117 24 L121 54Z', '#e9fbff'),
    earth: P('M76 56 L82 34 L98 40 L106 22 L120 38 L124 56Z', d),
    shadow: P('M82 54 Q70 20 96 30 Q92 12 112 14 Q102 26 114 32 Q134 24 120 54Z', d),
    light: `<ellipse cx="100" cy="26" rx="28" ry="8" fill="none" stroke="#f2b705" stroke-width="6"/>`
  };
  out += crest[sp.el];

  // body: six different shapes, so the five creatures of one element all look different
  const type = (Math.floor(sp.seed / 5) + r) % 6;
  const feet = () => both(El(76, 137, 15, 8, d));
  const paws = () => both(P('M62 100 Q42 108 50 122 Q62 122 68 112Z'));
  const belly = y => `<ellipse cx="100" cy="${y}" rx="23" ry="16" fill="#fff" opacity=".55"/>`;
  if (type === 0) {        // chubby
    out += El(100, 94, 46, 44, f) + belly(115) + feet() + paws();
  } else if (type === 1) { // big head, small body
    out += feet() + El(100, 119, 27, 22, f) + both(P('M80 110 Q56 112 60 128 Q72 126 82 120Z')) + El(100, 84, 45, 37, f) + belly(126);
  } else if (type === 2) { // floating spirit
    out += P('M58 90 Q58 46 100 46 Q142 46 142 90 L150 134 Q136 122 126 136 Q112 122 100 138 Q88 122 74 136 Q64 122 50 134Z') +
      both(P('M60 94 Q36 90 32 108 Q50 104 62 112Z', d)) + belly(117);
  } else if (type === 3) { // coiled serpent
    out += El(100, 130, 56, 15, d) + El(100, 118, 42, 14, f) + El(100, 84, 39, 38, f) +
      `<path d="M72 118 q8 7 16 0 q12 8 24 0 q8 7 16 0" fill="none" stroke="${O}" stroke-width="2.5" opacity=".5"/>`;
  } else if (type === 4) { // four-legged
    out += both(P('M44 112 L40 140 L57 140 L60 116Z', d) + P('M66 118 L66 141 L84 141 L84 120Z')) +
      El(100, 114, 62, 22, f) + El(100, 86, 40, 37, f) + belly(116);
  } else {                 // golem with big fists
    out += feet() + P('M70 52 L130 52 L146 76 L138 132 L62 132 L54 76Z') +
      both(P('M58 84 L36 92 L32 112 L58 108Z') + C(40, 118, 15, d)) + belly(116);
  }
  if (sp.seed % 3 === 1 && type !== 1) out += both(C(70, 101, 4, d) + C(69, 114, 3, d));
  if (sp.seed % 3 === 2 && type < 3) out += `<path d="M88 116 l12 8 12-8" fill="none" stroke="${d}" stroke-width="3"/>`;

  // face
  const eye = x => r >= 3
    ? `<path d="M${x - 11} 76 L${x + 11} 82 Q${x + 8} 96 ${x - 2} 94 Q${x - 12} 90 ${x - 11} 76Z" fill="#fff" ${st}/><circle cx="${x}" cy="87" r="5" fill="${O}"/><circle cx="${x - 1}" cy="85" r="1.8" fill="#fff"/>`
    : `<ellipse cx="${x}" cy="84" rx="10" ry="12" fill="#fff" ${st}/><circle cx="${x + 1}" cy="86" r="6.5" fill="${O}"/><circle cx="${x - 1}" cy="82" r="2.8" fill="#fff"/>`;
  if (r >= 3) out += eye(81) + `<g transform="translate(200 0) scale(-1 1)">${eye(81)}</g>`;
  else if (sp.seed % 11 === 7) out += eye(100);
  else out += eye(81) + eye(119);
  out += both(`<ellipse cx="68" cy="100" rx="7" ry="4" fill="#ff6f7d" opacity=".55"/>`);
  const mouths = [
    `<path d="M90 100 Q100 110 110 100" fill="none" ${st}/>`,
    P('M88 99 Q100 118 112 99Z', '#8c2f3b'),
    P('M90 98 L100 110 L110 98 L100 102Z', '#ffb02e'),
    `<path d="M88 100 Q94 108 100 100 Q106 108 112 100" fill="none" ${st}/>`
  ];
  out += mouths[(sp.seed + r) % 4];
  if (r >= 2) out += both(P('M88 106 L92 114 L95 107Z', '#fff'));
  if (r >= 4) out += P('M82 62 L84 46 L92 55 L100 42 L108 55 L116 46 L118 62Z', '#ffd23f') + C(100, 56, 3.5, '#e8455a');

  return (artCache[sp.id] = uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160">${out}</svg>`));
}

function packArt(p) {
  const key = 'pack-' + p.id;
  if (artCache[key]) return artCache[key];
  const [a, b] = p.c;
  let teeth = 'M10 14';
  for (let x = 10; x < 110; x += 10) teeth += ` l5 -10 l5 10`;
  teeth += ' V136';
  for (let x = 110; x > 10; x -= 10) teeth += ` l-5 10 l-5 -10`;
  return (artCache[key] = uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 150">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs>
<path d="${teeth}Z" fill="url(#g)" stroke="#22312a" stroke-width="3" stroke-linejoin="round"/>
<path d="M10 28 H110 M10 122 H110" stroke="#fff" stroke-width="2" opacity=".6"/>
<circle cx="60" cy="68" r="28" fill="#fff" opacity=".92" stroke="#22312a" stroke-width="3"/>
<path d="M60 48 L66 61 L80 63 L70 73 L73 87 L60 80 L47 87 L50 73 L40 63 L54 61Z" fill="${b}" stroke="#22312a" stroke-width="2.5" stroke-linejoin="round"/>
<text x="60" y="115" font-family="Arial,sans-serif" font-size="13" font-weight="900" text-anchor="middle" fill="#fff" stroke="#22312a" stroke-width="3" paint-order="stroke">${p.cards} CARDS</text>
<path d="M18 20 L40 20 L18 80Z" fill="#fff" opacity=".35"/></svg>`));
}
