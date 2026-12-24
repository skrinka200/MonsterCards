'use strict';
// All creature and pack pictures are original SVG drawings generated here.
const artCache = {};
const uri = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

function mix(a, b, t) {
  const n = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const x = n(a), y = n(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// Body plan of every species, in the same order as NAMES (one letter per creature).
// a hound, b bird, c spider, d drake, e serpent, f fish, g golem, h kraken, i mantis, j crab,
// k bat, l wraith, m plant, n scorpion, o eye, p brute, q toad, r horned bull, s jellyfish
const BODY = {
  fire:     'apbqdapbgboafjlig' + 'drp' + 'qnahekrjdl' + 'qardblrgkb',
  water:    'sfehfafjfesfajeqsifh' + 'qflhfefqsd' + 'qfffpsjfhe',
  wind:     'obl' + 'bdksrbioiaadskrhb' + 'bibklbklbe' + 'baakdbklpe',
  nature:   'mmnrmpremmimargqipqm' + 'mhaimmerpa' + 'miegmqampd',
  electric: 'iapabiegdokipsgsalfo' + 'eobcdiqcrp' + 'qafrpobrdl',
  ice:      'lpaedonrelkpjrqpagbd' + 'ajrlgiabld' + 'qabrpafpdl',
  earth:    'gqcggaarrponjregckgdqerhpfndle' + 'qengpgargd',
  shadow:   'oahkoaknleocabamiihl' + 'alalhekcdl' + 'llaldocbhp',
  light:    'oiabppcaboofsbdajarg' + 'rgajbkebid' + 'okadpbbreb',
  poison:   'eqeqlnsnqesoced' + 'qacrl' + 'ikhmpjpedl' + 'qandpqckie',
  metal:    'icfrgaapbgohrbgjeipl' + 'acgedpoarg' + 'oabgpqrfdg',
  psychic:  'coshokliheosiahblcodsroabpfkog' + 'qoaehobjlp'
};

function creatureArt(sp) {
  if (artCache[sp.id]) return artCache[sp.id];
  const E = ELEMENTS[sp.el], r = sp.rarity, v = sp.variant, seed = sp.seed;
  const O = '#0c100e', INK = '#141a17';
  const index = NAMES[sp.el].findIndex(n => n[0] === sp.name), plan = BODY[sp.el][index];
  // creatures sharing a body plan and element take turns through these coats and crests
  const nth = [...BODY[sp.el].slice(0, index)].filter(k => k === plan).length;
  const base = [E.c2, mix(E.c2, '#e8e2d0', .42), mix(E.c2, '#000000', .42), mix(E.c2, E.c1, .65), mix(E.c2, '#8a1c1c', .5)][nth % 5];
  const skin = mix(base, INK, .18), dark = mix(base, INK, .55), lite = mix(nth % 5 ? base : E.c1, nth % 5 ? '#ffffff' : INK, nth % 5 ? .18 : .08);
  const bone = '#d9d2bd', glow = ['fire', 'shadow', 'poison'].includes(sp.el) ? '#ff3b30' : sp.el === 'psychic' ? '#ff5cf0' : '#ffd21f';
  const st = `stroke="${O}" stroke-width="2.5" stroke-linejoin="miter" stroke-linecap="round"`;
  const P = (d, fill = 'url(#b)') => `<path d="${d}" fill="${fill}" ${st}/>`;
  const C = (x, y, rad, fill = 'url(#b)') => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" ${st}/>`;
  const line = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const limb = (d, w, color = skin) => line(d, O, w + 5) + line(d, color, w);
  const both = s => s + `<g transform="translate(200 0) scale(-1 1)">${s}</g>`;
  const claws = (x, y) => P(`M${x - 8} ${y - 3} L${x - 11} ${y + 7} L${x - 3} ${y} L${x - 1} ${y + 9} L${x + 3} ${y} L${x + 9} ${y + 7} L${x + 7} ${y - 3}Z`, bone);
  // narrow glowing eye; dir 1 slants down to the right, -1 down to the left
  const eye = (x, y, dir = 1, s = 1) => `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})">` +
    P('M-10 -5 L9 2 L4 7 L-7 4Z', glow) + line('M2 0 L1 5', O, 2.5) + line('M-13 -9 L11 -1', O, 4) + '</g>';
  // row of teeth between two x positions, pointing down (h > 0) or up (h < 0)
  const teeth = (x1, x2, y, h, n = 6) => {
    const w = (x2 - x1) / n;
    let d = `M${x1} ${y}`;
    for (let i = 0; i < n; i++) d += ` L${x1 + w * (i + .5)} ${y + h} L${x1 + w * (i + 1)} ${y}`;
    return P(d + 'Z', bone);
  };
  const mouth = '#3a0a0c';

  const PLANS = {
    a: () => // hound, side view
      P('M146 92 Q186 86 180 52 L194 64 Q198 104 150 110Z', dark) +
      limb('M136 104 L156 122 L146 141', 9, dark) + limb('M86 106 L90 124 L80 141', 9, dark) +
      P('M62 78 L96 68 L104 56 L112 70 L124 62 L128 76 L152 84 L156 108 L128 116 L90 112 L68 114Z') +
      limb('M140 104 L130 124 L140 142', 11) + limb('M76 106 L62 122 L64 142', 11) + claws(138, 140) + claws(60, 140) +
      P('M70 52 L76 22 L86 56Z M54 54 L50 30 L66 56Z', dark) +
      P('M88 58 L72 46 L52 52 L20 72 L18 82 L48 82 L68 98 L90 90Z') +
      P('M20 86 L50 88 L68 100 L34 104Z', dark) + teeth(22, 56, 82, 8, 5) + teeth(30, 58, 96, -7, 4) + eye(55, 65, 1) + line('M22 76 L28 75', O, 3),
    b: () => // bird of prey, wings spread
      both(P('M84 74 L56 40 L8 24 L22 44 L6 52 L28 64 L12 76 L38 82 L28 98 L54 94 L52 110 L86 100Z', dark) + line('M80 80 L44 48 L14 30', lite, 2.5)) +
      P('M88 112 L80 152 L94 138 L100 156 L106 138 L120 152 L112 112Z', dark) +
      P('M100 54 L124 76 L118 112 L100 126 L82 112 L76 76Z') + line('M90 88 L100 95 L110 88 M90 100 L100 107 L110 100', E.c1, 2.5) +
      both(limb('M90 118 L84 134', 6, '#c9962b') + claws(83, 134)) +
      P('M80 46 L76 18 L90 32 L100 10 L110 32 L124 18 L120 46 L112 66 L88 66Z') +
      P('M90 52 L100 46 L110 52 L106 70 L100 82 L97 68Z', '#e0a526') + both(eye(87, 47, 1, .85)),
    c: () => // spider, front view
      both([['M78 100 L46 56 L22 78 L12 136', 7], ['M76 108 L36 86 L20 112 L28 146', 7], ['M80 116 L52 106 L44 128 L54 150', 7]]
        .map(([d, w]) => limb(d, w) + line(d.split(' L').slice(0, 2).join(' L'), lite, 2)).join('')) +
      C(100, 66, 36) + P('M100 40 L86 62 L100 58 L90 80 L100 70 L110 80 L100 58 L114 62Z', glow) +
      P('M72 96 Q100 76 128 96 L122 122 L100 130 L78 122Z', dark) +
      [[86, 100, 6], [114, 100, 6], [96, 94, 3.5], [104, 94, 3.5], [78, 108, 3], [122, 108, 3]].map(([x, y, q]) => C(x, y, q, glow)).join('') +
      both(P('M88 122 L78 138 L90 148 L86 136 L96 126Z', bone)),
    d: () => // winged drake
      both(P('M84 80 L46 28 L4 14 L20 40 L8 52 L28 60 L18 80 L42 76 L40 100 L62 88 L82 104Z', dark) +
        line('M82 82 L46 28 L20 40 M46 28 L28 60 M46 28 L42 76 M46 28 L62 88', lite, 2.5)) +
      P('M118 122 Q170 136 184 100 L196 108 L190 82 L170 92 L178 100 Q160 120 124 104Z') +
      both(P('M82 112 L66 126 L70 142 L86 142 L86 128 L96 120Z', dark) + claws(77, 140)) +
      P('M84 66 L116 66 L130 98 L114 128 L86 128 L70 98Z') + line('M90 92 L100 97 L110 92 M91 104 L100 109 L109 104', bone, 3) +
      both(P('M84 40 Q54 34 50 6 Q64 26 92 28Z', bone)) +
      P('M80 36 L100 26 L120 36 L122 56 L110 68 L108 82 L100 88 L92 82 L90 68 L78 56Z') +
      both(eye(89, 48, 1, .8)) + teeth(91, 109, 76, 8, 4) + line('M95 68 L97 71 M105 68 L103 71', O, 2.5),
    e: () => // hooded serpent
      P('M40 142 Q34 112 82 116 L144 120 Q184 132 160 146 L60 150Z', dark) +
      P('M62 134 Q60 108 100 108 Q122 104 112 88 L88 80 L112 66 L126 86 Q146 118 112 128 Q92 130 96 144Z') +
      P('M100 14 Q148 22 146 60 Q142 86 114 100 L86 100 Q58 86 54 60 Q52 22 100 14Z', dark) +
      both(line('M86 54 L64 40 M84 66 L60 62 M86 78 L66 82', E.c1, 3)) +
      P('M100 30 L120 44 L114 74 L100 86 L86 74 L80 44Z') + both(eye(90, 50, 1, .75)) +
      P('M88 68 L100 72 L112 68 L106 84 L100 87 L94 84Z', mouth) + both(P('M89 69 L93 86 L97 71Z', bone)) +
      line('M100 84 L100 100 L93 110 M100 100 L107 110', '#ff3b30', 2.5),
    f: () => // predator fish, side view
      P('M148 82 L190 40 L178 82 L194 122 L148 96Z', dark) +
      P('M84 50 L112 10 L116 46 L134 26 L138 54Z', dark) + P('M96 116 L106 146 L128 112Z', dark) +
      P('M14 74 Q50 36 110 46 Q146 56 158 82 Q140 112 98 122 Q60 126 36 112 L62 96 L14 74Z') +
      P('M16 76 L66 94 L38 112 L20 104Z', mouth) + teeth(18, 62, 77, 9, 6) + teeth(24, 52, 110, -9, 4) +
      line('M84 66 Q92 80 84 96 M96 68 Q104 82 96 98 M108 70 Q116 84 108 100', O, 2.5) +
      P('M92 98 L124 134 L122 98Z', dark) + eye(58, 66, 1),
    g: () => // stone or iron golem with a single visor
      both(P('M70 118 L60 143 L92 143 L90 118Z', dark)) +
      P('M62 52 L138 52 L150 92 L128 98 L122 124 L78 124 L72 98 L50 92Z') +
      both(P('M56 56 L26 58 L14 90 L40 96 L58 82Z') + P('M10 94 L44 90 L54 120 L44 140 L14 138 L4 118Z', dark) + line('M16 116 H42 M20 127 H40', O, 2)) +
      P('M78 26 L122 26 L128 60 L112 70 L88 70 L72 60Z', dark) + P('M80 40 L120 40 L116 50 L84 50Z', glow) + line('M100 40 V50', O, 4) +
      C(100, 92, 11, glow) + line('M100 103 L94 112 L102 120 M112 88 L128 80 M88 88 L74 74', glow, 2.5),
    h: () => // kraken
      both(['M84 100 Q40 96 30 126 Q24 148 8 134', 'M90 106 Q62 124 62 142 Q60 156 40 150', 'M96 108 Q86 130 96 140 Q104 150 88 156', 'M80 88 Q34 70 22 90 Q14 104 4 92']
        .map(d => limb(d, 10)).join('')) +
      P('M100 10 Q146 30 138 78 Q134 110 100 114 Q66 110 62 78 Q54 30 100 10Z') +
      line('M100 18 V48 M84 30 L90 50 M116 30 L110 50', dark, 4) + both(eye(82, 76, 1, 1.15)) +
      P('M90 92 L100 88 L110 92 L100 114Z', '#2b2118') + line('M93 96 L100 100 L107 96', bone, 2),
    i: () => // mantis
      both(limb('M90 112 L58 104 L40 148', 5) + limb('M94 120 L76 126 L68 150', 5)) +
      P('M100 96 L118 112 L112 146 L100 156 L88 146 L82 112Z', dark) + line('M88 122 H112 M90 134 H110', O, 2) +
      P('M92 56 L108 56 L116 104 L100 116 L84 104Z') +
      both(limb('M88 72 L48 84 L34 46', 9) + P('M26 52 Q2 26 30 4 Q20 30 44 42Z', bone) + line('M38 62 L30 62 M42 72 L32 76', bone, 3)) +
      both(line('M90 26 Q76 4 56 8', O, 3)) + P('M66 30 L100 24 L134 30 L116 48 L100 66 L84 48Z') +
      both(P('M68 30 L90 30 L88 44Z', glow) + P('M94 56 L90 70 L99 62Z', bone)),
    j: () => // crab
      both(limb('M66 118 L34 112 L18 144', 7) + limb('M72 126 L50 132 L42 152', 7)) +
      both(limb('M66 104 L40 92 L38 64', 11) + P('M38 72 Q4 60 14 22 L30 44 L40 16 Q70 30 58 62Z') + teeth(20, 38, 40, 8, 3)) +
      P('M46 112 L54 88 L68 94 L76 74 L92 86 L100 66 L108 86 L124 74 L132 94 L146 88 L154 112 L134 134 L66 134Z') +
      both(limb('M88 98 L84 80', 4) + C(84, 78, 7, glow) + line('M84 74 V82', O, 2)) +
      P('M78 112 L122 112 L114 126 L86 126Z', mouth) + teeth(80, 120, 112, 7, 7),
    k: () => // bat
      both(P('M86 76 Q60 30 6 22 Q20 42 12 62 Q30 58 34 82 Q50 74 58 100 Q70 88 88 104Z', dark) + line('M84 76 L40 34 L8 24 M40 34 L34 80 M40 34 L58 98', lite, 2)) +
      P('M100 70 L122 90 L114 124 L100 134 L86 124 L78 90Z') + both(limb('M92 130 L88 142', 4) + claws(87, 142)) +
      both(P('M78 58 L52 6 L94 40Z') + P('M76 48 L62 22 L86 42Z', mix(E.c1, INK, .4))) +
      P('M72 56 L86 38 L114 38 L128 56 L122 82 L100 96 L78 82Z') + both(eye(87, 58, 1, .85)) +
      P('M95 68 L100 62 L105 68 L100 73Z', dark) + P('M84 76 L116 76 L108 90 L100 93 L92 90Z', mouth) + both(P('M86 76 L90 92 L95 77Z', bone)),
    l: () => // skull wraith
      P('M100 14 Q140 20 142 66 L164 140 L144 128 L136 152 L120 130 L108 156 L96 130 L80 152 L68 128 L50 142 L58 66 Q60 20 100 14Z', dark) +
      P('M100 26 Q126 30 128 62 L118 86 L82 86 L72 62 Q74 30 100 26Z', '#060808') +
      P('M100 34 Q122 36 120 60 L112 66 L112 82 L88 82 L88 66 L80 60 Q78 36 100 34Z', bone) +
      both(P('M84 50 L97 56 L94 65 L86 62Z', '#060808') + C(91, 58, 2.8, glow)) + P('M97 70 L100 63 L103 70Z', O) +
      line('M90 76 H110 M93 72 V82 M100 72 V82 M107 72 V82', O, 2) +
      both(limb('M66 94 L36 96 L30 72', 6, bone) + line('M30 72 L20 58 M30 72 L28 54 M30 72 L38 56', bone, 3.5)) +
      C(100, 108, 8, glow),
    m: () => // carnivorous tree
      both(limb('M84 126 Q60 134 58 148 M70 134 L36 146', 9, dark)) +
      P('M82 58 L118 58 L126 100 L120 130 L136 148 L108 140 L100 150 L92 140 L64 148 L80 130 L74 100Z') +
      both(limb('M80 82 L48 72 L36 44 M48 72 L20 80 M40 56 L22 46', 8) + P('M36 44 Q14 34 20 14 Q40 20 36 44Z', E.c2)) +
      P('M54 56 L40 40 L62 36 L56 14 L80 22 L90 4 L104 20 L124 8 L128 28 L152 24 L140 44 L160 56 L134 60 L118 52 L100 64 L82 52 L66 62Z', E.c2) +
      both(eye(89, 76, 1, .85)) + P('M82 92 L118 92 L112 116 L100 122 L88 116Z', mouth) + teeth(83, 117, 92, 10, 5) + teeth(88, 112, 118, -9, 4),
    n: () => // scorpion
      limb('M118 112 Q172 110 170 62 Q166 22 122 24', 13) + P('M126 14 Q102 14 98 46 Q112 32 126 36Z', bone) + line('M138 24 L142 36 M158 38 L152 48 M170 62 L158 66 M168 90 L156 88', O, 2.5) +
      both(limb('M74 116 L44 108 L30 140', 6) + limb('M78 126 L56 128 L48 150', 6) + limb('M72 108 L44 88 L46 70', 10) +
        P('M46 78 Q14 76 16 40 L34 60 L44 36 Q70 50 58 74Z')) +
      P('M66 108 L84 92 L116 92 L134 108 L126 132 L100 142 L74 132Z') + line('M76 106 H124 M78 118 H122', O, 2) +
      both(eye(88, 124, 1, .7)) + teeth(90, 110, 134, 8, 4),
    o: () => // floating eye
      both(limb('M76 108 Q60 126 66 138 Q72 150 58 156', 6) + limb('M92 116 Q84 134 94 154', 6) + limb('M62 84 Q34 92 30 74 Q28 62 14 66', 6)) +
      [[62, 30, 44, 8], [100, 24, 100, 2], [138, 30, 156, 8]].map(([x, y, tx, ty]) => limb(`M${100 + (x - 100) * .6} 46 Q${x} ${y} ${tx} ${ty + 6}`, 4) + C(tx, ty + 6, 6, glow) + line(`M${tx} ${ty + 3} v6`, O, 2)).join('') +
      C(100, 76, 46) + P('M62 76 Q100 34 138 76 Q100 112 62 76Z', '#e9e2cf') + C(100, 75, 17, glow) + P('M100 59 Q108 75 100 91 Q92 75 100 59Z', O) +
      line('M68 70 L78 74 L82 68 M132 82 L122 78 L118 86', '#b3261e', 1.8) + line('M54 62 Q100 14 146 62', O, 7),
    p: () => // ape brute
      both(P('M76 112 L62 143 L90 143 L96 112Z', dark)) +
      P('M46 66 L70 44 L130 44 L154 66 L130 92 L120 122 L80 122 L70 92Z') + line('M84 74 L100 82 L116 74 M100 82 V112 M90 98 H110', O, 2.5) +
      both(limb('M56 66 L28 94 L30 124', 19) + P('M14 120 L44 116 L52 136 L42 148 L16 146 L8 134Z', dark) + line('M20 130 V146 M30 130 V148 M40 130 V146', O, 2) +
        P('M58 56 L48 32 L72 46Z M74 44 L72 24 L88 42Z', bone)) +
      P('M80 30 L100 22 L120 30 L126 52 L116 70 L84 70 L74 52Z', dark) + both(eye(89, 43, 1, .75)) +
      P('M84 56 L116 56 L112 68 L88 68Z', mouth) + teeth(86, 114, 56, 5, 6) + both(P('M86 68 L89 54 L94 68Z', bone)),
    q: () => // giant toad
      both(P('M58 100 Q18 90 18 124 L8 148 L40 146 L44 130 L66 134Z', dark) + claws(22, 144)) +
      P('M38 96 Q40 60 100 58 Q160 60 162 96 Q166 134 132 142 L68 142 Q34 134 38 96Z') +
      both(C(66, 58, 18) + eye(67, 58, 1, .9)) +
      P('M46 92 Q100 82 154 92 Q146 128 100 130 Q54 128 46 92Z', mouth) + teeth(52, 148, 91, 9, 11) + P('M80 122 Q100 100 122 120 L130 140 Q112 132 100 144 Q94 126 80 122Z', '#c0455a') +
      both(limb('M66 128 L62 144', 10) + claws(62, 143)) + [[92, 68], [108, 72], [100, 62], [48, 84], [154, 86]].map(([x, y]) => C(x, y, 3.5, lite)).join(''),
    r: () => // charging horned beast, side view
      line('M166 92 Q190 90 190 120', O, 8) + P('M184 116 L196 134 L182 134Z', dark) +
      limb('M146 112 L154 142', 15, dark) + limb('M96 114 L98 142', 15, dark) +
      P('M54 76 Q76 34 116 52 Q164 56 170 92 L162 122 L76 124 L56 110Z') +
      P('M84 48 L90 24 L100 46Z M108 50 L120 30 L126 54Z M132 58 L150 42 L148 68Z', bone) +
      limb('M130 116 L124 143', 17) + limb('M80 116 L68 143', 17) + claws(122, 141) + claws(66, 141) +
      P('M46 74 L80 70 L88 102 L62 126 L32 130 L20 110 L30 90Z') +
      P('M62 76 Q64 36 24 30 Q46 50 40 80Z', bone) + P('M28 104 Q4 100 8 72 Q18 92 36 90Z', bone) +
      eye(52, 94, 1) + line('M28 112 L30 116 M38 116 L40 120', O, 3.5) + line('M30 126 L56 118', O, 3),
    s: () => // jellyfish
      [66, 78, 90, 102, 114, 126, 136].map((x, i) => {
        const d = `M${x} 80 q${i % 2 ? 14 : -14} 18 0 36 q${i % 2 ? -12 : 12} 18 ${(i - 3) * 3} ${30 + (i % 3) * 6}`;
        return limb(d, i % 2 ? 3 : 6) + (i % 2 ? line(d, glow, 1.5) : '');
      }).join('') +
      P('M46 78 Q44 14 100 12 Q156 14 154 78 L140 70 L128 88 L114 72 L100 90 L86 72 L72 88 L60 70Z') +
      line('M62 52 Q70 24 100 22', E.c1, 4) + C(100, 36, 8, glow) + both(eye(83, 56, 1, .9)) + teeth(90, 110, 68, 8, 4)
  };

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
  out += `<ellipse cx="100" cy="147" rx="66" ry="7" fill="#000" opacity=".5"/>`;

  let mon = PLANS[plan]();
  // where a crest sits on each body plan (drawn behind the creature, so it sticks out)
  const [cx, cy] = { a: [86, 72], b: [100, 34], c: [100, 38], d: [100, 34], e: [100, 24], f: [96, 52], g: [100, 34], h: [100, 24],
    i: [100, 34], j: [100, 84], k: [100, 44], l: [100, 24], m: [100, 26], n: [100, 96], o: [100, 40], p: [100, 30], q: [100, 66], r: [112, 56], s: [100, 22] }[plan];
  const crest = [
    '',
    P('M-30 12 L-34 -22 L-16 2 L0 -34 L16 2 L34 -22 L30 12Z', E.c1),
    P('M-26 12 L-52 -8 L-20 -4 L-30 -30 L-6 -8Z M26 12 L52 -8 L20 -4 L30 -30 L6 -8Z', bone),
    line('M-14 6 Q-44 -6 -40 -30 M0 0 Q-6 -20 6 -36 M14 6 Q44 -6 40 -30', E.c1, 5),
    [-28, 0, 28].map((x, i) => C(x, i === 1 ? -22 : -10, 7, glow)).join('') + line('M-28 -4 L-12 12 M0 -15 V8 M28 -4 L12 12', O, 3)
  ][(nth + (seed % 2)) % 5];
  mon = `<g transform="translate(${cx} ${cy}) scale(.9)">${crest}</g>` + mon;
  // side-view and asymmetric bodies sometimes look the other way
  if (v % 2) mon = `<g transform="translate(200 0) scale(-1 1)">${mon}</g>`;
  const size = [.84, .88, .93, .97, .98][r];
  out += `<g transform="translate(100 150) scale(${size}) translate(-100 -150)">${mon}</g>`;
  if (r >= 4) out += P('M80 24 L76 4 L90 14 L100 0 L110 14 L124 4 L120 24Z', '#e8a317') + C(100, 17, 3, '#e8455a');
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
