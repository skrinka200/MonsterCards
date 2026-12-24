'use strict';
// All creature and pack pictures are original SVG drawings generated here.
const artCache = {};
const uri = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

function mix(a, b, t) {
  const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const x = n(a), y = n(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

function creatureArt(sp) {
  if (artCache[sp.id]) return artCache[sp.id];
  const E = ELEMENTS[sp.el], r = sp.rarity, v = sp.variant, seed = sp.seed;
  const O = '#0c100e', INK = '#141a17';
  const skin = mix(E.c2, INK, .18), dark = mix(E.c2, INK, .55), lite = mix(E.c1, INK, .08);
  const bone = '#d9d2bd', glow = ['fire', 'shadow', 'poison'].includes(sp.el) ? '#ff3b30' : sp.el === 'psychic' ? '#ff5cf0' : '#ffd21f';
  const st = `stroke="${O}" stroke-width="2.5" stroke-linejoin="miter" stroke-linecap="round"`;
  const P = (d, fill = 'url(#b)') => `<path d="${d}" fill="${fill}" ${st}/>`;
  const line = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const both = s => s + `<g transform="translate(200 0) scale(-1 1)">${s}</g>`;
  const claws = (x, y) => P(`M${x - 9} ${y - 3} L${x - 12} ${y + 8} L${x - 4} ${y} L${x - 2} ${y + 10} L${x + 3} ${y} L${x + 9} ${y + 8} L${x + 8} ${y - 3}Z`, bone);

  let out = `<defs><radialGradient id="g" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="${mix(E.c1, INK, .25)}"/><stop offset=".55" stop-color="${mix(E.c2, INK, .6)}"/><stop offset="1" stop-color="#0b0f0d"/></radialGradient>` +
    `<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lite}"/><stop offset=".5" stop-color="${skin}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>` +
    `<rect width="200" height="160" fill="url(#g)"/>`;
  if (r >= 3) for (let i = 0; i < 9; i++) {
    const a = i * .698 + seed, pt = t => `${100 + 190 * Math.cos(t)} ${80 + 190 * Math.sin(t)}`;
    out += `<path d="M100 80 L${pt(a)} L${pt(a + .14)}Z" fill="${r === 4 ? '#ffcf4a' : E.c1}" opacity=".16"/>`;
  }
  // element particles
  const bit = {
    fire: 'M0 8 Q-6 0 0 -10 Q1 -3 5 -2 Q8 5 0 8Z', water: 'M0 -9 Q7 3 0 7 Q-7 3 0 -9Z', wind: 'M-12 2 Q0 -8 12 -2 Q0 -3 -12 2Z',
    nature: 'M-8 6 Q-6 -8 9 -7 Q7 7 -8 6Z', electric: 'M2 -11 L-6 2 L0 1 L-3 11 L7 -3 L1 -2Z', ice: 'M0 -11 L4 0 L0 11 L-4 0Z',
    earth: 'M-7 5 L-4 -6 L5 -7 L8 3 L1 7Z', shadow: 'M-9 4 Q-5 -9 6 -5 Q-2 -2 2 8 Q-5 9 -9 4Z', light: 'M0 -11 L2 -2 L11 0 L2 2 L0 11 L-2 2 L-11 0 L-2 -2Z',
    poison: 'M0 -8 Q9 4 0 8 Q-9 4 0 -8Z', metal: 'M-6 -3 L0 -7 L6 -3 L6 4 L0 8 L-6 4Z', psychic: 'M0 -8 Q11 0 0 8 Q-11 0 0 -8Z M0 -3 Q-4 0 0 3 Q4 0 0 -3Z'
  }[sp.el];
  for (let i = 0; i < 6 + r; i++) {
    const side = i % 2 ? 1 : -1, x = 100 + side * (52 + (seed * 13 + i * 31) % 44), y = 12 + (seed * 23 + i * 47) % 108;
    out += `<path d="${bit}" transform="translate(${x} ${y}) rotate(${(seed + i * 67) % 60 - 30}) scale(${.6 + (i % 3) * .25})" fill="${E.c1}" opacity=".7"/>`;
  }
  out += `<path d="M0 138 L28 130 L52 141 L86 136 L124 144 L158 132 L200 140 V160 H0Z" fill="#090c0b" opacity=".85"/>`;
  out += `<ellipse cx="100" cy="145" rx="66" ry="7" fill="#000" opacity=".5"/>`;

  const type = (seed * 3 + v + Math.floor(seed / 7)) % 7;
  let mon = '';
  // wings behind the body
  if (type === 4 || r >= 4 || (r >= 2 && sp.el === 'wind'))
    mon += both(P('M84 80 L46 28 L4 14 L20 40 L8 52 L28 60 L18 80 L42 76 L40 100 L62 88 L82 104Z', dark) +
      line('M82 82 L46 28 L20 40 M46 28 L28 60 M46 28 L42 76 M46 28 L62 88', lite, 2.5));

  // tail
  if (type !== 2 && type !== 6) mon += [
    P('M124 112 Q170 124 176 82 L188 66 L170 74 L162 62 L164 84 Q158 108 126 98Z'),
    P('M124 114 Q160 134 180 112 L194 116 L188 96 L172 90 L178 104 Q158 116 130 98Z') + P('M188 96 L198 78 L180 90Z', bone),
    P('M122 116 Q184 138 172 78 Q166 60 148 66 L162 74 Q170 110 128 100Z') + P('M148 66 L134 76 L158 80Z', bone),
    P('M124 112 L150 116 L156 104 L170 112 L174 94 L190 98 L186 74 L198 62 L178 70 L172 86 L158 90 L150 102 L126 98Z', dark)
  ][seed % 4];

  if (type === 0) {          // hulking four-legged beast
    mon += both(P('M66 100 L42 110 L46 128 L38 142 L58 142 L62 128 L72 118Z', dark) + claws(48, 140));
    mon += P('M54 72 L72 58 L128 58 L146 72 L144 106 L122 126 L78 126 L56 106Z');
    mon += both(P('M58 84 L76 96 L80 122 L90 140 L68 142 L64 122 L52 106Z') + claws(78, 140));
    mon += line('M84 108 L100 118 L116 108 M88 120 L100 127 L112 120', O, 2);
  } else if (type === 1) {   // upright raptor
    mon += both(P('M80 110 L62 118 L74 130 L64 142 L84 142 L86 130 L96 118Z', dark) + claws(74, 140));
    mon += P('M76 68 L124 68 L132 92 L116 126 L84 126 L68 92Z');
    mon += both(P('M76 72 L50 80 L38 104 L48 108 L58 92 L78 92Z') + claws(42, 108));
    mon += line('M88 100 H112 M90 109 H110 M93 118 H107', mix(E.c1, '#ffffff', .25), 3);
  } else if (type === 2) {   // serpent
    mon += P('M38 140 Q34 114 76 118 L142 122 Q180 126 162 142 L150 146 Q150 134 126 134 L70 138Z', dark);
    mon += P('M58 136 Q44 108 92 108 Q120 106 112 90 L84 74 L94 54 L122 66 Q152 92 134 114 Q122 128 94 126 Q76 126 80 140Z');
    mon += line('M96 84 Q124 90 126 104 M88 116 L94 124 M104 115 L110 124 M119 110 L127 118', mix(E.c1, '#ffffff', .2), 3);
    mon += P('M122 66 L140 62 L134 78 L150 84 L140 94 L152 106 L134 110Z', bone);
  } else if (type === 3) {   // golem
    mon += both(P('M70 118 L62 142 L90 142 L90 120Z', dark));
    mon += P('M62 60 L100 52 L138 60 L148 82 L128 98 L124 124 L76 124 L72 98 L52 82Z');
    mon += both(P('M58 66 L32 70 L22 96 L44 100 L58 90Z') + P('M16 98 L46 94 L54 118 L44 134 L18 132 L8 114Z', dark) + line('M20 116 H42 M24 125 H40', O, 2));
    mon += line('M100 98 L92 108 L102 112 L96 122 M118 78 L128 82 L124 90', glow, 2.5);
  } else if (type === 4) {   // drake
    mon += both(P('M82 112 L66 126 L70 142 L86 142 L86 128 L96 120Z', dark) + claws(77, 140));
    mon += P('M80 64 L120 64 L130 96 L114 128 L86 128 L70 96Z');
    mon += line('M90 90 L100 95 L110 90 M91 103 L100 108 L109 103 M93 115 L100 119 L107 115', bone, 3);
  } else if (type === 5) {   // many-legged stalker
    mon += both([['M76 96 L40 62 L14 92 L4 126', 8], ['M76 104 L38 90 L22 120 L20 142', 8], ['M80 114 L54 108 L46 128 L52 144', 7]]
      .map(([d, w]) => line(d, O, w + 5) + line(d, skin, w)).join(''));
    mon += P('M62 92 Q62 66 100 64 Q138 66 138 92 Q136 130 100 132 Q64 130 62 92Z');
    mon += P('M100 92 L86 106 L100 102 L92 122 L100 116 L108 122 L100 102 L114 106Z', glow);
  } else {                   // wraith
    mon += P('M68 60 L132 60 L150 96 L166 140 L146 126 L138 146 L124 128 L112 148 L100 130 L86 148 L76 128 L60 146 L54 126 L34 140 L50 96Z');
    mon += both(line('M68 76 L40 92 L34 116', O, 13) + line('M68 76 L40 92 L34 116', dark, 8) + claws(34, 118));
    mon += line('M82 100 Q100 110 118 100 M86 112 Q100 120 114 112', E.c1, 2);
  }

  // head: horns first, then skull, eyes and jaws
  let head = both([
    P('M82 46 L58 8 L66 36 L96 40Z', bone),
    P('M78 50 Q40 52 36 14 Q48 34 88 36Z', bone),
    P('M84 44 L74 6 L96 38Z', bone) + P('M76 52 L42 34 L78 42Z', bone),
    P('M76 48 L44 46 L32 22 L48 36 L50 14 L60 38 L90 40Z', bone),
    P('M80 50 L50 22 L60 50 L40 56 L72 66Z', dark),
    P('M80 46 Q54 40 56 64 Q42 30 70 26 Q84 28 94 40Z', bone)
  ][v]);
  const shape = (seed + v + r) % 4;
  head += P([
    'M72 44 L90 34 L110 34 L128 44 L134 66 L118 82 L112 100 L100 108 L88 100 L82 82 L66 66Z',
    'M68 46 L84 32 L116 32 L132 46 L136 72 L122 78 L122 96 L100 104 L78 96 L78 78 L64 72Z',
    'M74 40 L100 28 L126 40 L130 64 L116 76 L100 112 L84 76 L70 64Z',
    'M62 50 L82 36 L100 42 L118 36 L138 50 L128 80 L112 98 L88 98 L72 80Z'
  ][shape]);
  head += `<path d="M94 38 L100 62 L106 38Z" fill="${dark}"/>`;
  const eye = `<path d="M74 58 L95 68 L90 74 L78 71Z" fill="${glow}" stroke="${O}" stroke-width="2"/><path d="M87 66 L85 73" stroke="${O}" stroke-width="3"/>` +
    line('M70 52 L97 66', O, 6);
  head += both(eye);
  if (r >= 3) head += `<path d="M95 52 L100 41 L105 52 L100 58Z" fill="${glow}" stroke="${O}" stroke-width="2"/>`;
  if (shape === 2) head += line('M86 82 L100 88 L114 82', O, 3) + P('M91 87 L93 98 L97 89Z M103 89 L107 98 L109 87Z', bone);
  else if (seed % 3 === 0) head += P('M80 82 L100 86 L120 82 L112 99 L100 103 L88 99Z', '#3a0a0c') +
    P('M82 83 L86 93 L90 84 L95 90 L100 86 L105 90 L110 84 L114 93 L118 83Z M90 99 L94 91 L97 101 L103 101 L106 91 L110 99Z', bone);
  else if (seed % 3 === 1) head += line('M82 86 L90 90 L96 86 L104 86 L110 90 L118 86', O, 3) + P('M86 88 L89 102 L94 88Z M106 88 L111 102 L114 88Z', bone);
  else head += line('M80 84 L90 91 L100 86 L110 91 L120 84', O, 3) + line('M93 75 L96 79 M107 75 L104 79', O, 3);
  if (seed % 5 === 2) head += line('M108 44 L120 62 L116 78', '#f1c9b8', 2.5);   // scar
  if (r >= 4) head += P('M76 38 L72 12 L86 26 L92 6 L100 24 L108 6 L114 26 L128 12 L124 38 L100 32Z', '#e8a317');
  mon += `<g transform="translate(100 ${type === 2 ? 52 : 58}) scale(${type === 3 ? .68 : .8}) translate(-100 -66)">${head}</g>`;

  const size = [.86, .9, .95, 1, 1.03][r];
  out += `<g transform="translate(100 146) scale(${size}) translate(-100 -146)">${mon}</g>`;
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
${p.els ? `<text x="60" y="81" font-size="36" text-anchor="middle">${ELEMENTS[p.els[0]].icon}</text>` : `<path d="M60 48 L66 61 L80 63 L70 73 L73 87 L60 80 L47 87 L50 73 L40 63 L54 61Z" fill="${b}" stroke="#22312a" stroke-width="2.5" stroke-linejoin="round"/>`}
<text x="60" y="115" font-family="Arial,sans-serif" font-size="13" font-weight="900" text-anchor="middle" fill="#fff" stroke="#22312a" stroke-width="3" paint-order="stroke">${p.cards} CARDS</text>
<path d="M18 20 L40 20 L18 80Z" fill="#fff" opacity=".35"/></svg>`));
}
