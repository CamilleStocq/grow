import { memo, useId, type ReactElement } from 'react';
import type { ArtForm, PotColor } from '../types';

/* ------------------------------------------------------------------
 * Procedural botanical illustrations, drawn as "cut-out" plants in
 * their pots (transparent background). Each form is generated from a
 * seed so two plants of the same species never look identical.
 * ------------------------------------------------------------------ */

type Pt = [number, number];
type Shape = 'ovate' | 'lance' | 'heart' | 'sword' | 'fiddle' | 'needle' | 'arrow' | 'spoon' | 'disc' | 'paddle';
type Fill = 'deep' | 'mid' | 'light' | 'dark' | 'silver' | 'grey' | 'blue' | 'white' | 'gold' | 'red';
type Pattern = 'calathea' | 'snake' | 'alocasia' | 'pothos' | 'aloe';

interface LeafSpec {
  x: number; y: number; rot: number; L: number; W: number;
  shape: Shape; fill: Fill; slits?: boolean; pattern?: Pattern; edge?: string; edgeW?: number; gloss?: boolean;
}

const GRADS: Record<Fill, [string, string]> = {
  deep: ['#3B6646', '#6A9663'],
  mid: ['#527C4E', '#8DB079'],
  light: ['#76A06A', '#B5CE98'],
  dark: ['#1F3A2B', '#42684A'],
  silver: ['#557955', '#AFC5A2'],
  grey: ['#678A79', '#AFC6B6'],
  blue: ['#86A79F', '#D0E0D8'],
  white: ['#ECEADF', '#FFFFFF'],
  gold: ['#5F8F4C', '#C8D283'],
  red: ['#8E3F3A', '#C77D6E'],
};

export const POTS: Record<PotColor, [string, string, string]> = {
  terracotta: ['#D9906A', '#C0714D', '#9A5536'],
  cream: ['#F7F3EA', '#E6DFD1', '#CDC3B1'],
  sage: ['#BCCAB4', '#9DB095', '#7A9173'],
  stone: ['#DEDAD2', '#C2BBAF', '#A0988B'],
  charcoal: ['#565C57', '#3D423E', '#2A2D2B'],
};

const rad = (d: number) => (d * Math.PI) / 180;
const polar = (o: Pt, a: number, l: number): Pt => [o[0] + Math.sin(rad(a)) * l, o[1] - Math.cos(rad(a)) * l];

function rng(seed: number) {
  let s = Math.abs(Math.floor(seed)) % 2147483646 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
export function hashSeed(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return Math.abs(h);
}

function leafD(shape: Shape, L: number, W: number): string {
  switch (shape) {
    case 'ovate': return `M0 0C${W} ${-L * .15} ${W * 1.05} ${-L * .7} 0 ${-L}C${-W * 1.05} ${-L * .7} ${-W} ${-L * .15} 0 0Z`;
    case 'lance': return `M0 0C${W * .9} ${-L * .25} ${W * .6} ${-L * .75} 0 ${-L}C${-W * .6} ${-L * .75} ${-W * .9} ${-L * .25} 0 0Z`;
    case 'heart': return `M0 ${-L * .12}C${W * .4} ${L * .06} ${W * 1.1} ${-L * .04} ${W} ${-L * .45}C${W * .9} ${-L * .75} ${W * .3} ${-L * .9} 0 ${-L}C${-W * .3} ${-L * .9} ${-W * .9} ${-L * .75} ${-W} ${-L * .45}C${-W * 1.1} ${-L * .04} ${-W * .4} ${L * .06} 0 ${-L * .12}Z`;
    case 'sword': return `M${-W} 0C${-W * 1.1} ${-L * .45} ${-W * .8} ${-L * .85} 0 ${-L}C${W * .8} ${-L * .85} ${W * 1.1} ${-L * .45} ${W} 0Z`;
    case 'fiddle': return `M0 0C${W * .5} ${-L * .1} ${W * 1.1} ${-L * .55} ${W * .9} ${-L * .85}C${W * .6} ${-L * 1.05} ${-W * .6} ${-L * 1.05} ${-W * .9} ${-L * .85}C${-W * 1.1} ${-L * .55} ${-W * .5} ${-L * .1} 0 0Z`;
    case 'needle': return `M${-W} 0Q${-W * .7} ${-L * .55} 0 ${-L}Q${W * .7} ${-L * .55} ${W} 0Q0 ${L * .06} ${-W} 0Z`;
    case 'arrow': return `M0 ${-L * .22}C${W * .3} ${-L * .05} ${W * .7} ${L * .12} ${W * .85} ${L * .08}C${W * 1.05} ${-L * .25} ${W * .6} ${-L * .75} 0 ${-L}C${-W * .6} ${-L * .75} ${-W * 1.05} ${-L * .25} ${-W * .85} ${L * .08}C${-W * .7} ${L * .12} ${-W * .3} ${-L * .05} 0 ${-L * .22}Z`;
    case 'spoon': return `M${-W * .25} 0C${-W * .4} ${-L * .4} ${-W} ${-L * .75} 0 ${-L}C${W} ${-L * .75} ${W * .4} ${-L * .4} ${W * .25} 0Z`;
    case 'disc': return `M0 0C${W * 1.33} 0 ${W * 1.33} ${-L} 0 ${-L}C${-W * 1.33} ${-L} ${-W * 1.33} 0 0 0Z`;
    case 'paddle': return `M0 0C${W * .9} ${-L * .08} ${W * 1.1} ${-L * .6} ${W * .35} ${-L * .97}Q0 ${-L * 1.02} ${-W * .35} ${-L * .97}C${-W * 1.1} ${-L * .6} ${-W * .9} ${-L * .08} 0 0Z`;
  }
}

function Leaf({ s, uid, i }: { s: LeafSpec; uid: string; i: number }) {
  const d = leafD(s.shape, s.L, s.W);
  const maskId = s.slits ? `${uid}m${i}` : undefined;
  const { L, W } = s;
  const extras: ReactElement[] = [];
  if (s.pattern === 'calathea') {
    [.18, .3, .42, .54, .66, .78].forEach((t, k) => {
      const hw = W * Math.sin(Math.PI * Math.min(t + .1, .95)) * .8;
      extras.push(<path key={'c' + k} d={`M0 ${-L * t}L${hw} ${-L * (t + .07)}M0 ${-L * t}L${-hw} ${-L * (t + .07)}`} stroke="#E4EDD9" strokeWidth={1.5} opacity={.8} />);
    });
  } else if (s.pattern === 'snake') {
    [.12, .24, .36, .48, .6, .72, .84].forEach((t, k) => {
      const hw = W * .85 * (1 - t * .55);
      extras.push(<path key={'s' + k} d={`M${-hw} ${-L * t}Q0 ${-L * (t + .035)} ${hw} ${-L * t}`} stroke="#7FA273" strokeWidth={1.8} fill="none" opacity={.45} />);
    });
  } else if (s.pattern === 'alocasia') {
    extras.push(<path key="mr" d={`M0 ${-L * .2}L0 ${-L * .95}`} stroke="#E9F0E4" strokeWidth={1.4} />);
    [.36, .5, .64, .78].forEach((t, k) => {
      const hw = W * .75 * (1 - (t - .3) * .9);
      extras.push(<path key={'a' + k} d={`M0 ${-L * t}L${hw} ${-L * (t - .12)}M0 ${-L * t}L${-hw} ${-L * (t - .12)}`} stroke="#E9F0E4" strokeWidth={1} />);
    });
  } else if (s.pattern === 'pothos') {
    extras.push(<path key="p1" d={`M${W * .1} ${-L * .3}Q${W * .45} ${-L * .5} ${W * .2} ${-L * .75}`} stroke="#EDE6A6" strokeWidth={1.6} fill="none" opacity={.7} />);
    extras.push(<path key="p2" d={`M${-W * .15} ${-L * .25}Q${-W * .5} ${-L * .45} ${-W * .3} ${-L * .6}`} stroke="#EDE6A6" strokeWidth={1.2} fill="none" opacity={.6} />);
  } else if (s.pattern === 'aloe') {
    [.25, .37, .49, .61, .73].forEach((t, k) => {
      extras.push(<ellipse key={'al' + k} cx={(k % 2 ? 1 : -1) * W * .25} cy={-L * t} rx={1.3} ry={.7} fill="#E6EFE7" opacity={.75} />);
    });
  }
  const ribStart = s.shape === 'heart' ? -L * .12 : s.shape === 'arrow' ? -L * .22 : -L * .04;
  return (
    <g transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${s.rot.toFixed(1)})`}>
      {maskId && (
        <mask id={maskId} maskUnits="userSpaceOnUse" x={-W * 2} y={-L * 1.2} width={W * 4} height={L * 1.5}>
          <path d={d} fill="#fff" />
          {[.34, .54, .72].map((t, n) => (
            <path key={t} d={`M${W * (.45 + n * .08)} ${-L * (t - .02)}L${W * 1.3} ${-L * (t + .1)}M${-W * (.5 - n * .06)} ${-L * (t + .04)}L${-W * 1.3} ${-L * (t + .15)}`} stroke="#000" strokeWidth={3.4} strokeLinecap="round" />
          ))}
          {[.4, .6].map((t) => <ellipse key={'h' + t} cx={W * (t === .4 ? .45 : -.45)} cy={-L * (t + .12)} rx={2} ry={3.2} fill="#000" />)}
        </mask>
      )}
      <path d={d} fill={`url(#${uid}${s.fill})`} mask={maskId ? `url(#${maskId})` : undefined} stroke={s.edge} strokeWidth={s.edge ? s.edgeW ?? 1.6 : 0} />
      {extras}
      {s.shape !== 'disc' && s.shape !== 'needle' && s.shape !== 'spoon' && s.pattern !== 'alocasia' && (
        <path d={`M0 ${ribStart}Q${W * .06} ${-L * .5} 0 ${-L * .9}`} stroke="rgba(255,255,255,.3)" strokeWidth={.9} fill="none" />
      )}
      {s.gloss && <path d={`M${-W * .2} ${-L * .22}Q${-W * .55} ${-L * .5} ${-W * .2} ${-L * .8}`} stroke="rgba(255,255,255,.22)" strokeWidth={1.6} fill="none" strokeLinecap="round" />}
      {s.shape === 'disc' && <circle cx={0} cy={-L * .5} r={1.4} fill="rgba(255,255,255,.45)" />}
    </g>
  );
}

function quad(p0: Pt, c: Pt, p1: Pt, t: number): { p: Pt; a: number } {
  const u = 1 - t;
  const p: Pt = [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
  const dx = 2 * u * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]);
  const dy = 2 * u * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
  return { p, a: (Math.atan2(dx, -dy) * 180) / Math.PI };
}
function cubic(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t;
  return [
    u ** 3 * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t ** 3 * p1[0],
    u ** 3 * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t ** 3 * p1[1],
  ];
}

const B: Pt = [100, 168];
const STEM = '#5D7C52';

function build(form: ArtForm, uid: string, r: () => number) {
  const stems: ReactElement[] = [];
  const leaves: ReactElement[] = [];
  const front: ReactElement[] = [];
  let k = 0;
  const j = (n: number) => (r() - .5) * 2 * n;
  const path = (d: string, color: string, w: number, layer = stems) =>
    layer.push(<path key={k++} d={d} stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" />);
  const stem = (a: Pt, b: Pt, bend = 0, w = 2.2, color = STEM, layer = stems) =>
    path(`M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${((a[0] + b[0]) / 2 + bend).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`, color, w, layer);
  const leaf = (s: LeafSpec, layer = leaves) => {
    const i = k++;
    layer.push(<Leaf key={i} s={s} uid={uid} i={i} />);
  };

  const radial = (
    n: number, spread: number, sMin: number, sMax: number,
    o: { L: number; W: number; shape: Shape; fill: (i: number) => Fill; slits?: boolean; pattern?: Pattern; rotMul?: number; centerTall?: boolean; gloss?: boolean; stemW?: number; edge?: string },
  ) => {
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b / (n - 1) - .5) - Math.abs(a / (n - 1) - .5));
    for (const i of order) {
      const t = n === 1 ? .5 : i / (n - 1);
      const a = -spread / 2 + spread * t + j(6);
      const tall = 1 - Math.abs(t - .5) * .9;
      const len = sMin + (sMax - sMin) * (o.centerTall === false ? r() : tall);
      const end = polar(B, a, len);
      stem(B, end, j(8), o.stemW ?? 2.2);
      leaf({ x: end[0], y: end[1], rot: a * (o.rotMul ?? 1.1) + j(8), L: o.L * (.85 + r() * .3), W: o.W * (.85 + r() * .3), shape: o.shape, fill: o.fill(i), slits: o.slits, pattern: o.pattern, gloss: o.gloss, edge: o.edge });
    }
  };

  const vine = (start: Pt, side: number, len: number, shape: Shape, fill: Fill, pattern?: Pattern, flowers = false) => {
    const c1: Pt = [start[0] + side * 20, start[1] + 4];
    const c2: Pt = [start[0] + side * 30, start[1] + len * .5];
    const end: Pt = [start[0] + side * (16 + j(6)), start[1] + len];
    path(`M${start[0]} ${start[1]}C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${end[0].toFixed(1)} ${end[1].toFixed(1)}`, STEM, 1.6, front);
    [.14, .3, .46, .62, .78, .94].forEach((t, i) => {
      const p = cubic(start, c1, c2, end, t);
      const rot = side * (i % 2 ? 105 : 160) + j(12);
      leaf({ x: p[0], y: p[1], rot, L: 21 - t * 5, W: 14 - t * 3, shape, fill, pattern, gloss: shape === 'ovate' }, front);
    });
    if (flowers) {
      const p = cubic(start, c1, c2, end, .55);
      const cx = p[0] + side * 9, cy = p[1] + 4;
      for (let f = 0; f < 9; f++) {
        const fa = (f / 9) * 360;
        const fp = polar([cx, cy], fa, 4.5);
        front.push(<circle key={k++} cx={fp[0]} cy={fp[1]} r={2.3} fill="#F1D3CC" stroke="#E0B3AA" strokeWidth={.4} />);
        front.push(<circle key={k++} cx={fp[0]} cy={fp[1]} r={.7} fill="#A8504A" />);
      }
    }
  };

  switch (form) {
    case 'monstera':
      radial(7, 118, 46, 80, { L: 50, W: 30, shape: 'heart', fill: (i) => (i % 2 ? 'deep' : 'mid'), slits: true, rotMul: 1 });
      break;
    case 'snake': {
      const order = [0, 6, 1, 5, 2, 4, 3];
      for (const i of order) {
        const t = i / 6;
        const L = 92 + (1 - Math.abs(t - .5) * 1.6) * 58 + j(10);
        leaf({ x: 100 + (t - .5) * 46 + j(3), y: 172, rot: (t - .5) * 30 + j(4), L, W: 11 + r() * 3, shape: 'sword', fill: 'dark', edge: '#D8C878', edgeW: 1.8, pattern: 'snake' });
      }
      break;
    }
    case 'pothos':
    case 'philodendron':
    case 'hoya': {
      const shape: Shape = form === 'hoya' ? 'ovate' : 'heart';
      const fill: Fill = form === 'pothos' ? 'gold' : form === 'hoya' ? 'deep' : 'mid';
      const pattern = form === 'pothos' ? 'pothos' as const : undefined;
      radial(6, 130, 16, 40, { L: 34, W: form === 'hoya' ? 16 : 22, shape, fill: () => fill, pattern, gloss: form === 'hoya' });
      vine([62, 170], -1, 62 + j(6), shape, fill, pattern, form === 'hoya');
      vine([138, 170], 1, 70 + j(6), shape, fill, pattern);
      vine([84, 171], -1, 44 + j(4), shape, form === 'philodendron' ? 'deep' : fill, pattern);
      break;
    }
    case 'fiddle':
    case 'rubber': {
      const top: Pt = [98 + j(3), form === 'fiddle' ? 40 : 50];
      stem(B, top, 5, form === 'fiddle' ? 4.6 : 4, '#7A6650');
      const fiddle = form === 'fiddle';
      let side = r() > .5 ? 1 : -1;
      for (let y = 152; y > top[1] + 6; y -= fiddle ? 15 : 14) {
        const tx = B[0] + (top[0] - B[0]) * ((B[1] - y) / (B[1] - top[1]));
        const end = polar([tx, y], side * 60, 6);
        stem([tx, y], end, 0, 2, '#6B5D47');
        leaf({ x: end[0], y: end[1], rot: side * (fiddle ? 48 : 55) + j(14), L: fiddle ? 40 + j(5) : 38 + j(5), W: fiddle ? 27 : 18, shape: fiddle ? 'fiddle' : 'ovate', fill: fiddle ? (side > 0 ? 'deep' : 'mid') : 'dark', gloss: true });
        side = -side;
      }
      leaf({ x: top[0], y: top[1] + 2, rot: -18, L: fiddle ? 34 : 30, W: fiddle ? 23 : 15, shape: fiddle ? 'fiddle' : 'ovate', fill: fiddle ? 'mid' : 'dark', gloss: true });
      leaf({ x: top[0], y: top[1] + 2, rot: 16, L: fiddle ? 30 : 28, W: fiddle ? 20 : 14, shape: fiddle ? 'fiddle' : 'ovate', fill: fiddle ? 'light' : 'dark', gloss: true });
      if (!fiddle) leaf({ x: top[0], y: top[1], rot: 2, L: 16, W: 4, shape: 'lance', fill: 'red' });
      break;
    }
    case 'zz': {
      for (let i = 0; i < 6; i++) {
        const a = -42 + i * 17 + j(5);
        const len = 85 + (1 - Math.abs(i - 2.5) / 2.5) * 40 + j(8);
        const end = polar(B, a, len);
        const c: Pt = [(B[0] + end[0]) / 2 + j(10), (B[1] + end[1]) / 2];
        path(`M${B[0]} ${B[1]}Q${c[0]} ${c[1]} ${end[0]} ${end[1]}`, '#4C6B43', 2.6);
        for (let t = .3; t < .98; t += .11) {
          const { p, a: ta } = quad(B, c, end, t);
          leaf({ x: p[0], y: p[1], rot: ta + 52, L: 16, W: 6.5, shape: 'ovate', fill: 'dark', gloss: true });
          leaf({ x: p[0], y: p[1], rot: ta - 52, L: 16, W: 6.5, shape: 'ovate', fill: 'dark', gloss: true });
        }
        const { a: ea } = quad(B, c, end, 1);
        leaf({ x: end[0], y: end[1], rot: ea, L: 15, W: 6, shape: 'ovate', fill: 'dark', gloss: true });
      }
      break;
    }
    case 'peace-lily': {
      radial(10, 160, 14, 44, { L: 62, W: 15, shape: 'lance', fill: (i) => (i % 2 ? 'deep' : 'dark'), rotMul: 1.15, gloss: true });
      for (const s of [-1, 1]) {
        const end = polar(B, s * 9 + j(3), s > 0 ? 112 : 100);
        stem(B, end, s * 4, 1.8, '#6C8A5C', leaves);
        leaf({ x: end[0], y: end[1], rot: s * 12, L: 30, W: 12, shape: 'ovate', fill: 'white', edge: '#E2DED0', edgeW: .7 });
        const sp = polar(end, s * 12, 9);
        leaves.push(<ellipse key={k++} cx={sp[0]} cy={sp[1]} rx={2.2} ry={6} fill="#EDE3BF" transform={`rotate(${s * 12} ${sp[0]} ${sp[1]})`} />);
      }
      break;
    }
    case 'spider': {
      const n = 18;
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b / (n - 1) - .5) - Math.abs(a / (n - 1) - .5));
      for (const i of order) {
        const t = i / (n - 1);
        const a = -100 + 200 * t + j(5);
        const L = 52 + (1 - Math.abs(t - .5)) * 30 + j(8);
        const c = polar(B, a * .5, L * .65);
        const e = polar(B, Math.max(-130, Math.min(130, a * 1.3)), L);
        const d = `M${B[0]} ${B[1]}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
        path(d, '#638A57', 5, leaves);
        path(d, '#EEF0DC', 1.5, leaves);
      }
      path('M120 172C150 176 160 196 162 214', '#8EA46F', 1.3, front);
      for (let i = 0; i < 7; i++) {
        const a = -75 + i * 25;
        const e = polar([162, 214], a, 13 + j(3));
        const c = polar([162, 214], a * .5, 9);
        path(`M162 214Q${c[0]} ${c[1]} ${e[0]} ${e[1]}`, '#6D9360', 3, front);
        path(`M162 214Q${c[0]} ${c[1]} ${e[0]} ${e[1]}`, '#EEF0DC', 1, front);
      }
      break;
    }
    case 'calathea':
      radial(7, 118, 30, 66, { L: 46, W: 31, shape: 'ovate', fill: () => 'silver', pattern: 'calathea', rotMul: 1 });
      break;
    case 'bird':
      radial(5, 46, 78, 116, { L: 56, W: 19, shape: 'paddle', fill: (i) => (i % 2 ? 'deep' : 'mid'), rotMul: 1.3, stemW: 3 });
      break;
    case 'pilea': {
      const top: Pt = [100 + j(3), 96];
      stem(B, top, 5, 3);
      for (let i = 0; i < 11; i++) {
        const y = 160 - i * 6.2;
        const x = B[0] + (top[0] - B[0]) * ((B[1] - y) / (B[1] - top[1]));
        const side = i % 2 ? -1 : 1;
        const a = side * (40 + r() * 50 - i * 2);
        const end = polar([x, y], a, 20 + r() * 14);
        stem([x, y], end, j(4), 1.1);
        leaf({ x: end[0], y: end[1], rot: a * .9, L: 24 + r() * 6, W: 12 + r() * 3, shape: 'disc', fill: i % 3 ? 'mid' : 'deep' });
      }
      for (const a of [-25, 0, 25]) {
        const end = polar(top, a, 10);
        stem(top, end, 0, 1);
        leaf({ x: end[0], y: end[1], rot: a, L: 18, W: 9, shape: 'disc', fill: 'light' });
      }
      break;
    }
    case 'aloe': {
      const n = 11;
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b / (n - 1) - .5) - Math.abs(a / (n - 1) - .5));
      for (const i of order) {
        const t = i / (n - 1);
        leaf({ x: 100 + j(2), y: 170, rot: -72 + 144 * t + j(5), L: 46 + (1 - Math.abs(t - .5) * 1.6) * 36, W: 9.5, shape: 'needle', fill: 'grey', pattern: 'aloe' });
      }
      break;
    }
    case 'echeveria': {
      const ring = (n: number, spread: number, L: number, W: number) => {
        for (let i = 0; i < n; i++) {
          const t = n === 1 ? .5 : i / (n - 1);
          leaf({ x: 100, y: 170, rot: -spread / 2 + spread * t + j(3), L: L + j(2), W, shape: 'spoon', fill: 'blue', edge: '#D8A8A3', edgeW: .8 });
        }
      };
      ring(11, 176, 44, 16);
      ring(8, 124, 38, 15);
      ring(5, 70, 29, 12);
      ring(3, 26, 19, 9);
      break;
    }
    case 'fern': {
      const n = 13;
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b / (n - 1) - .5) - Math.abs(a / (n - 1) - .5));
      for (const i of order) {
        const t0 = i / (n - 1);
        const a = -105 + 210 * t0 + j(6);
        const L = 55 + (1 - Math.abs(t0 - .5)) * 30;
        const c = polar(B, a * .6, L * .62);
        const e = polar(B, Math.max(-140, Math.min(140, a * 1.25)), L);
        path(`M${B[0]} ${B[1]}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}`, '#5C7E4D', 1.4, leaves);
        for (let t = .12; t < .97; t += .065) {
          const { p, a: ta } = quad(B, c, e, t);
          const s = 10 * (1 - t * .6);
          const f: Fill = i % 2 ? 'light' : 'mid';
          leaf({ x: p[0], y: p[1], rot: ta + 68, L: s, W: s * .3, shape: 'lance', fill: f });
          leaf({ x: p[0], y: p[1], rot: ta - 68, L: s, W: s * .3, shape: 'lance', fill: f });
        }
      }
      break;
    }
    case 'palm': {
      const canes: [number, number][] = [[-14, 112], [3, 148], [16, 100]];
      for (const [ca, h] of canes) {
        const top = polar(B, ca, h);
        stem(B, top, ca * .4, 2.6, '#B4A36A');
        for (const side of [-1, 1, 0]) {
          if (side === 0 && h < 140) continue;
          const a0 = ca + side * 55;
          const e = polar(top, a0 + side * 50, side === 0 ? 40 : 56);
          const c = polar(top, a0 * .7, 28);
          path(`M${top[0].toFixed(1)} ${top[1].toFixed(1)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}`, '#7E9A5A', 1.3, leaves);
          for (let t = .08; t < .98; t += .07) {
            const { p, a } = quad(top, c, e, t);
            const L = 21 * (1 - t * .45);
            leaf({ x: p[0], y: p[1], rot: a + 58, L, W: 2.4, shape: 'lance', fill: 'light' });
            leaf({ x: p[0], y: p[1], rot: a - 58, L, W: 2.4, shape: 'lance', fill: 'mid' });
          }
        }
      }
      break;
    }
    case 'alocasia':
      radial(4, 62, 56, 96, { L: 56, W: 30, shape: 'arrow', fill: () => 'dark', pattern: 'alocasia', rotMul: 1.4, stemW: 2.6, edge: '#DCE6D6' });
      break;
    case 'peperomia':
      radial(11, 170, 14, 40, { L: 26, W: 17, shape: 'ovate', fill: (i) => (i % 3 ? 'deep' : 'mid'), gloss: true, centerTall: true, rotMul: 1.05 });
      break;
    case 'dracaena': {
      const tops: [Pt, Pt][] = [[[94, 170], [84, 72]], [[100, 170], [104, 44]], [[106, 170], [120, 92]]];
      for (const [from, top] of tops) {
        stem(from, top, j(8), 3.4, '#8A7961');
        for (let i = 0; i < 17; i++) {
          const a = -150 + i * (300 / 16) + j(6);
          const L = 22 + r() * 12;
          const c = polar(top, a * .7, L * .6);
          const e = polar(top, a, L);
          const d = `M${top[0]} ${top[1]}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
          path(d, '#A1544B', 2.5, leaves);
          path(d, '#5C8A52', 1.8, leaves);
        }
      }
      break;
    }
    default:
      radial(7, 140, 24, 60, { L: 40, W: 20, shape: 'ovate', fill: (i) => (i % 2 ? 'mid' : 'deep'), gloss: true });
  }
  return { back: [...stems, ...leaves], front };
}

interface Props {
  form: ArtForm;
  pot?: PotColor;
  seed?: number;
  className?: string;
  title?: string;
  noShadow?: boolean;
}

function PlantArtImpl({ form, pot = 'cream', seed = 7, className, title, noShadow }: Props) {
  const raw = useId();
  const uid = 'a' + raw.replace(/[^a-zA-Z0-9]/g, '');
  const { back, front } = build(form, uid, rng(seed));
  const [hi, mid, lo] = POTS[pot];
  return (
    <svg viewBox="0 0 200 240" className={className} role={title ? 'img' : 'presentation'} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        {(Object.keys(GRADS) as Fill[]).map((f) => (
          <linearGradient key={f} id={uid + f} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor={GRADS[f][0]} />
            <stop offset="1" stopColor={GRADS[f][1]} />
          </linearGradient>
        ))}
        <linearGradient id={uid + 'pot'} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={hi} />
          <stop offset=".55" stopColor={mid} />
          <stop offset="1" stopColor={lo} />
        </linearGradient>
      </defs>
      {!noShadow && <ellipse cx="100" cy="236" rx="44" ry="3.6" fill="rgba(34,55,43,.16)" />}
      {back}
      <path d="M58 178L142 178L134.5 228Q133.5 235.5 125 235.5L75 235.5Q66.5 235.5 65.5 228Z" fill={`url(#${uid}pot)`} />
      <rect x="52" y="165" width="96" height="15" rx="4" fill={`url(#${uid}pot)`} />
      <rect x="58" y="180" width="84" height="2.5" fill="rgba(0,0,0,.07)" />
      <ellipse cx="100" cy="166.2" rx="44" ry="2.6" fill="#5B4636" opacity=".85" />
      {front}
    </svg>
  );
}

export const PlantArt = memo(PlantArtImpl);

export const ART_FORMS: { form: ArtForm; label: string }[] = [
  { form: 'monstera', label: 'Monstera' }, { form: 'snake', label: 'Snake' }, { form: 'pothos', label: 'Pothos' },
  { form: 'philodendron', label: 'Philodendron' }, { form: 'hoya', label: 'Hoya' }, { form: 'fiddle', label: 'Fiddle fig' },
  { form: 'rubber', label: 'Rubber' }, { form: 'zz', label: 'ZZ' }, { form: 'peace-lily', label: 'Peace lily' },
  { form: 'spider', label: 'Spider' }, { form: 'calathea', label: 'Calathea' }, { form: 'bird', label: 'Bird of paradise' },
  { form: 'pilea', label: 'Pilea' }, { form: 'aloe', label: 'Aloe' }, { form: 'fern', label: 'Fern' },
  { form: 'palm', label: 'Palm' }, { form: 'echeveria', label: 'Succulent' }, { form: 'alocasia', label: 'Alocasia' },
  { form: 'peperomia', label: 'Peperomia' }, { form: 'dracaena', label: 'Dracaena' }, { form: 'generic', label: 'Leafy' },
];
export const POT_COLORS: PotColor[] = ['cream', 'terracotta', 'sage', 'stone', 'charcoal'];
