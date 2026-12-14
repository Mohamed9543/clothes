'use client';

import { forwardRef, memo, useId } from 'react';
import type { AvatarConfig } from '@libas/shared';
import { luminance, mirrorX, mix, shade, smoothClosedPath, smoothOpenPath, type Point } from '@/lib/avatar/geometry';

/*
 * Layered vector avatar renderer.
 *
 * Every visual trait is its own layer computed from the structured config,
 * painted back-to-front: background → back hair → legs/arms (skin) → bottoms →
 * shoes → torso + top → neck accessories → head (ears, face, cheeks, facial
 * hair, nose, mouth, eyes, brows) → front hair → head accessories.
 *
 * The output is a self-contained SVG (no CSS variables, no external assets) so
 * it can be serialised straight to PNG.
 */

export type AvatarView = 'full' | 'bust' | 'head' | 'top' | 'bottom' | 'shoes' | 'outfit';

const VIEW_BOXES: Record<AvatarView, string> = {
  full: '0 0 400 900',
  top: '40 230 320 340',
  bottom: '40 430 320 440',
  shoes: '70 700 260 170',
  outfit: '45 225 310 620',
  bust: '30 20 340 380',
  head: '58 44 284 284',
};

const CX = 200;
const OUTLINE = '#2A1D17';

// ---------- face geometry --------------------------------------------------

interface HeadGeometry {
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  topY: number;
  chinY: number;
  cheekW: number;
  outline: Point[];
  lowerOutline: Point[]; // ear → chin → ear, left to right
  eyeY: number;
  eyeDX: number;
  browY: number;
  noseY: number;
  mouthY: number;
  earY: number;
  hairlineY: number;
}

const FACE_RATIOS: Record<AvatarConfig['faceShape'], { t: number; c: number; j: number; ch: number; len: number }> = {
  oval: { t: 0.97, c: 1, j: 0.84, ch: 0.42, len: 1 },
  round: { t: 1.02, c: 1.05, j: 0.96, ch: 0.54, len: 0.95 },
  square: { t: 1, c: 1, j: 0.98, ch: 0.64, len: 0.98 },
  heart: { t: 1.07, c: 1.01, j: 0.76, ch: 0.3, len: 1 },
  long: { t: 0.94, c: 0.95, j: 0.85, ch: 0.44, len: 1.09 },
  diamond: { t: 0.84, c: 1.06, j: 0.8, ch: 0.34, len: 1.02 },
};

function headGeometry(config: AvatarConfig): HeadGeometry {
  const ratio = FACE_RATIOS[config.faceShape];
  const cx = CX;
  const cy = 196;
  const hw = 70 * config.faceWidth;
  const hh = 84 * config.faceLength * ratio.len;
  let { j, ch } = ratio;
  let chinDrop = 1;
  if (config.jawline === 'defined') {
    j -= 0.02;
    ch += 0.06;
  } else if (config.jawline === 'wide') {
    j += 0.08;
    ch += 0.07;
  }
  if (config.chin === 'pointed') {
    ch -= 0.12;
    chinDrop = 1.04;
  } else if (config.chin === 'square') {
    ch += 0.12;
  }
  const f = 1 + (config.forehead - 1) * 0.55;
  const topY = cy - hh * f;
  const chinY = cy + hh * chinDrop;

  const right: Point[] = [
    [cx + hw * 0.6 * ratio.t, cy - hh * 0.86 * f],
    [cx + hw * 0.93 * ratio.t, cy - hh * 0.42 * f],
    [cx + hw * ratio.c, cy + hh * 0.06],
    [cx + hw * j, cy + hh * 0.55],
    [cx + hw * ch, cy + hh * 0.9 * chinDrop],
  ];
  const outline: Point[] = [[cx, topY], ...right, [cx, chinY], ...mirrorX(right, cx).reverse()];
  // Lower face contour, left ear → chin → right ear (used by beards & shading).
  const lowerRight = right.slice(2);
  const lowerLeft = mirrorX(lowerRight, cx);
  const lowerOutline: Point[] = [lowerLeft[0], lowerLeft[1], lowerLeft[2], [cx, chinY], lowerRight[2], lowerRight[1], lowerRight[0]];

  // Features sit a little lower when the forehead is taller.
  const featureShift = (config.forehead - 1) * 10;
  const eyeY = cy + hh * 0.06 + featureShift;
  return {
    cx,
    cy,
    hw,
    hh,
    topY,
    chinY,
    cheekW: hw * ratio.c,
    outline,
    lowerOutline,
    eyeY,
    eyeDX: hw * 0.41 * config.eyeSpacing,
    browY: eyeY - 20 * config.eyeSize - 4,
    noseY: cy + hh * 0.4 + featureShift * 0.6,
    mouthY: cy + hh * 0.66 + featureShift * 0.4,
    earY: cy + hh * 0.1,
    hairlineY: cy - hh * 0.42 * f,
  };
}

// ---------- body geometry --------------------------------------------------

const BODY_PARAMS: Record<AvatarConfig['bodyType'], { sh: number; waist: number; hip: number; arm: number; leg: number; bust: number }> = {
  slim: { sh: 78, waist: 50, hip: 58, arm: 21, leg: 29, bust: 0 },
  average: { sh: 86, waist: 60, hip: 66, arm: 24, leg: 33, bust: 0.3 },
  athletic: { sh: 98, waist: 60, hip: 66, arm: 28, leg: 35, bust: 0.2 },
  curvy: { sh: 82, waist: 54, hip: 84, arm: 24, leg: 37, bust: 1 },
  plus: { sh: 96, waist: 86, hip: 92, arm: 32, leg: 43, bust: 0.8 },
};

interface BodyGeometry {
  sh: number;
  waist: number;
  hip: number;
  arm: number;
  leg: number;
  bust: number;
  neckY: number;
  shoulderY: number;
  waistY: number;
  hipY: number;
  crotchY: number;
  kneeY: number;
  ankleY: number;
  shoulderJoint: (side: number) => Point;
  elbow: (side: number) => Point;
  wrist: (side: number) => Point;
  hipJoint: (side: number) => Point;
  knee: (side: number) => Point;
  ankle: (side: number) => Point;
}

function bodyGeometry(config: AvatarConfig): BodyGeometry {
  const p = BODY_PARAMS[config.bodyType];
  const sh = p.sh * config.shoulderWidth;
  const neckY = 292;
  const shoulderY = 318;
  const waistY = 452;
  const hipY = 506;
  const crotchY = 546;
  const legSpan = 228 * config.legLength;
  const kneeY = crotchY + legSpan * 0.5;
  const ankleY = crotchY + legSpan;
  const wristX = Math.max(p.hip + 20, sh - 6);
  return {
    ...p,
    sh,
    neckY,
    shoulderY,
    waistY,
    hipY,
    crotchY,
    kneeY,
    ankleY,
    shoulderJoint: (s) => [CX + s * (sh - p.arm * 0.45), shoulderY + 14],
    elbow: (s) => [CX + s * (Math.max(sh, p.waist + p.arm) + 2), 432],
    wrist: (s) => [CX + s * wristX, 520],
    hipJoint: (s) => [CX + s * p.hip * 0.47, crotchY - 26],
    knee: (s) => [CX + s * p.hip * 0.42, kneeY],
    ankle: (s) => [CX + s * (p.hip * 0.38 + 2), ankleY],
  };
}

// ---------- tiny primitives ------------------------------------------------

function Limb({ a, b, width, color }: { a: Point; b: Point; width: number; color: string }) {
  return (
    <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={width} strokeLinecap="round" />
  );
}

function lerp(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// ---------- body layers ----------------------------------------------------

function Legs({ body, skin }: { body: BodyGeometry; skin: string }) {
  return (
    <g>
      {[-1, 1].map((s) => (
        <g key={s}>
          <Limb a={body.hipJoint(s)} b={body.knee(s)} width={body.leg} color={skin} />
          <Limb a={body.knee(s)} b={body.ankle(s)} width={body.leg * 0.78} color={skin} />
        </g>
      ))}
    </g>
  );
}

function Arms({ body, skin }: { body: BodyGeometry; skin: string }) {
  return (
    <g>
      {[-1, 1].map((s) => (
        <g key={s}>
          <Limb a={body.shoulderJoint(s)} b={body.elbow(s)} width={body.arm} color={skin} />
          <Limb a={body.elbow(s)} b={body.wrist(s)} width={body.arm * 0.86} color={skin} />
        </g>
      ))}
    </g>
  );
}

function Hands({ body, skin }: { body: BodyGeometry; skin: string }) {
  return (
    <g>
      {[-1, 1].map((s) => {
        const [x, y] = body.wrist(s);
        return (
          <g key={s}>
            <ellipse cx={x + s * 1} cy={y + 13} rx={body.arm * 0.5 + 2} ry={body.arm * 0.62 + 3} fill={skin} />
            <path
              d={`M${x - s * (body.arm * 0.35)},${y + 14} q${s * -4},8 ${s * 2},12`}
              stroke={shade(skin, 0.18)}
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </g>
  );
}

function torsoPoints(body: BodyGeometry, hemY: number, extra = 0): Point[] {
  const { sh, waist, hip, shoulderY, waistY, neckY, bust } = body;
  const right: Point[] = [
    [CX + 26, neckY + 4],
    [CX + sh * 0.62, shoulderY - 1],
    [CX + sh + extra, shoulderY + 16],
    [CX + sh - 6 + extra + bust * 4, 392],
    [CX + waist + 6 + extra, waistY],
    [CX + hip + 5 + extra, hemY - 4],
  ];
  return [...right, [CX, hemY + 3], ...mirrorX(right, CX).reverse(), [CX - 26, neckY + 4], [CX, neckY + 18]];
}

function Torso({ body, skin }: { body: BodyGeometry; skin: string }) {
  return <path d={smoothClosedPath(torsoPoints(body, body.crotchY - 10, -4), 0.9)} fill={skin} />;
}

function Neck({ head, body, skin }: { head: HeadGeometry; body: BodyGeometry; skin: string }) {
  const w = Math.min(head.hw * 0.42, 30);
  return (
    <g>
      <path
        d={`M${CX - w},${head.chinY - 30} L${CX - w - 2},${body.neckY + 10} Q${CX},${body.neckY + 26} ${CX + w + 2},${body.neckY + 10} L${CX + w},${head.chinY - 30} Z`}
        fill={skin}
      />
      <ellipse cx={CX} cy={head.chinY + 2} rx={w + 4} ry={14} fill={shade(skin, 0.16)} opacity={0.55} />
    </g>
  );
}

function Bottoms({ config, body }: { config: AvatarConfig; body: BodyGeometry }) {
  const color = config.bottomColor;
  const dark = shade(color, 0.22);
  const light = shade(color, -0.25);
  const { waist, hip, waistY, hipY, crotchY } = body;

  if (config.bottom === 'skirt') {
    const hemY = body.kneeY - 6;
    const points: Point[] = [
      [CX - waist - 6, waistY + 4],
      [CX + waist + 6, waistY + 4],
      [CX + hip + 8, hipY],
      [CX + hip + 26, hemY],
      [CX, hemY + 6],
      [CX - hip - 26, hemY],
      [CX - hip - 8, hipY],
    ];
    return (
      <g>
        <path d={smoothClosedPath(points, 0.5)} fill={color} />
        <path d={`M${CX - hip * 0.4},${hipY + 10} L${CX - hip * 0.55},${hemY - 4}`} stroke={dark} strokeWidth={2} opacity={0.5} />
        <path d={`M${CX + hip * 0.4},${hipY + 10} L${CX + hip * 0.55},${hemY - 4}`} stroke={dark} strokeWidth={2} opacity={0.5} />
        <rect x={CX - waist - 6} y={waistY - 2} width={(waist + 6) * 2} height={10} rx={4} fill={dark} />
      </g>
    );
  }

  const short = config.bottom === 'shorts';
  const legEnd = (s: number): Point => (short ? lerp(body.knee(s), body.ankle(s), -0.12) : body.ankle(s));
  const pelvis: Point[] = [
    [CX - waist - 6, waistY + 2],
    [CX + waist + 6, waistY + 2],
    [CX + hip + 6, hipY],
    [CX + hip * 0.9, crotchY],
    [CX, crotchY + 8],
    [CX - hip * 0.9, crotchY],
    [CX - hip - 6, hipY],
  ];

  return (
    <g>
      {[-1, 1].map((s) => (
        <g key={s}>
          <Limb a={body.hipJoint(s)} b={short ? legEnd(s) : body.knee(s)} width={body.leg + 10} color={color} />
          {!short && <Limb a={body.knee(s)} b={legEnd(s)} width={body.leg * 0.78 + 9} color={color} />}
          {config.bottom === 'jeans' && !short && (
            <path
              d={`M${body.hipJoint(s)[0] + s * (body.leg * 0.32)},${body.hipJoint(s)[1] + 10} L${body.knee(s)[0] + s * (body.leg * 0.34)},${body.knee(s)[1]} L${body.ankle(s)[0] + s * (body.leg * 0.3)},${body.ankle(s)[1] - 6}`}
              stroke={light}
              strokeWidth={1.6}
              strokeDasharray="4 3"
              fill="none"
            />
          )}
          {(config.bottom === 'trousers' || config.bottom === 'chinos') && (
            <path
              d={`M${body.hipJoint(s)[0]},${body.hipJoint(s)[1] + 14} L${body.knee(s)[0]},${body.knee(s)[1]} L${body.ankle(s)[0]},${body.ankle(s)[1] - 8}`}
              stroke={dark}
              strokeWidth={1.6}
              fill="none"
              opacity={0.6}
            />
          )}
          {config.bottom === 'joggers' && (
            <Limb a={lerp(body.knee(s), body.ankle(s), 0.9)} b={body.ankle(s)} width={body.leg * 0.78 + 6} color={dark} />
          )}
          {short && (
            <path
              d={`M${legEnd(s)[0] - (body.leg + 10) / 2},${legEnd(s)[1] + 2} h${body.leg + 10}`}
              stroke={dark}
              strokeWidth={4}
            />
          )}
        </g>
      ))}
      <path d={smoothClosedPath(pelvis, 0.6)} fill={color} />
      <rect x={CX - waist - 6} y={waistY - 3} width={(waist + 6) * 2} height={11} rx={4} fill={dark} />
      {config.bottom === 'jeans' && (
        <>
          <path d={`M${CX - waist + 4},${waistY + 10} q10,22 30,20`} stroke={light} strokeWidth={1.6} fill="none" strokeDasharray="4 3" />
          <path d={`M${CX + waist - 4},${waistY + 10} q-10,22 -30,20`} stroke={light} strokeWidth={1.6} fill="none" strokeDasharray="4 3" />
          <line x1={CX} y1={waistY + 8} x2={CX} y2={crotchY - 4} stroke={dark} strokeWidth={1.6} />
        </>
      )}
      {config.bottom === 'trousers' && <rect x={CX - 7} y={waistY - 3} width={14} height={11} rx={2} fill="#C0C4CA" />}
      {config.bottom === 'joggers' && (
        <path d={`M${CX - 4},${waistY + 8} q-3,14 2,22 M${CX + 4},${waistY + 8} q3,14 -2,22`} stroke={light} strokeWidth={2} fill="none" />
      )}
    </g>
  );
}

function Shoes({ config, body, skin }: { config: AvatarConfig; body: BodyGeometry; skin: string }) {
  const color = config.shoesColor;
  const sole = luminance(color) > 0.7 ? shade(color, 0.15) : '#F4F1EA';
  return (
    <g>
      {[-1, 1].map((s) => {
        const [ax, ay] = body.ankle(s);
        const x = ax + s * 6;
        const y = ay + 12;
        if (config.shoes === 'sandals') {
          return (
            <g key={s}>
              <ellipse cx={x} cy={y} rx={20} ry={10} fill={skin} />
              <rect x={x - 22} y={y + 6} width={44} height={6} rx={3} fill={shade(color, 0.2)} />
              <path d={`M${x - 16},${y - 2} L${x + 16},${y - 2}`} stroke={color} strokeWidth={5} strokeLinecap="round" />
              <path d={`M${x - 6},${y - 10} L${x - 6},${y + 4}`} stroke={color} strokeWidth={4} strokeLinecap="round" />
            </g>
          );
        }
        if (config.shoes === 'boots') {
          return (
            <g key={s}>
              <rect x={x - 17} y={ay - 30} width={34} height={42} rx={8} fill={color} />
              <path d={smoothClosedPath([[x - 18, y - 10], [x + s * 26, y - 4], [x + s * 24, y + 10], [x - s * 18, y + 10]], 0.4)} fill={color} />
              <rect x={x - 22} y={y + 6} width={48} height={7} rx={3} fill={shade(color, 0.35)} transform={s < 0 ? `translate(${2 * x - 4},0) scale(-1,1)` : undefined} />
            </g>
          );
        }
        const formal = config.shoes === 'formal';
        return (
          <g key={s}>
            <path
              d={smoothClosedPath(
                [
                  [x - s * 17, y - 9],
                  [x + s * 6, y - 11],
                  [x + s * (formal ? 30 : 26), y - 1],
                  [x + s * (formal ? 28 : 25), y + 9],
                  [x - s * 19, y + 9],
                ],
                0.5,
              )}
              fill={color}
            />
            {!formal && <rect x={Math.min(x - s * 20, x + s * 27)} y={y + 4} width={47} height={7} rx={3.5} fill={sole} />}
            {formal && <ellipse cx={x + s * 12} cy={y - 4} rx={8} ry={2.5} fill="#FFFFFF" opacity={0.35} />}
            {!formal && <path d={`M${x - s * 4},${y - 8} l${s * 10},4`} stroke={sole} strokeWidth={2} />}
          </g>
        );
      })}
    </g>
  );
}

function Sleeves({ body, color, length }: { body: BodyGeometry; color: string; length: 'short' | 'long' }) {
  return (
    <g>
      {[-1, 1].map((s) => {
        const a = body.shoulderJoint(s);
        if (length === 'short') {
          return <Limb key={s} a={[a[0], a[1] - 4]} b={lerp(body.shoulderJoint(s), body.elbow(s), 0.5)} width={body.arm + 12} color={color} />;
        }
        return (
          <g key={s}>
            <Limb a={[a[0], a[1] - 4]} b={body.elbow(s)} width={body.arm + 9} color={color} />
            <Limb a={body.elbow(s)} b={lerp(body.elbow(s), body.wrist(s), 0.94)} width={body.arm * 0.86 + 8} color={color} />
          </g>
        );
      })}
    </g>
  );
}

function Top({ config, body }: { config: AvatarConfig; body: BodyGeometry }) {
  const color = config.topColor;
  const dark = shade(color, 0.2);
  const light = shade(color, -0.3);
  const contrast = luminance(color) > 0.6 ? '#2F3E5C' : '#F4F1EA';
  const { neckY, shoulderY, waistY, hipY, waist, sh, hip } = body;
  const hemY = hipY + 8;

  if (config.top === 'dress' || config.top === 'gown') {
    const long = config.top === 'gown';
    const hem = long ? body.ankleY - 4 : body.kneeY + 6;
    const flare = long ? 58 : 34;
    const bodice: Point[] = [
      [CX + 22, neckY + 10],
      [CX + sh * 0.58, shoulderY + 2],
      [CX + sh - 8, shoulderY + 30],
      [CX + waist + 4, waistY],
      [CX + hip + flare, hem],
      [CX, hem + 6],
      [CX - hip - flare, hem],
      [CX - waist - 4, waistY],
      [CX - sh + 8, shoulderY + 30],
      [CX - sh * 0.58, shoulderY + 2],
      [CX - 22, neckY + 10],
      [CX, neckY + 30],
    ];
    return (
      <g>
        {!long && <Sleeves body={body} color={color} length="short" />}
        <path d={smoothClosedPath(bodice, 0.55)} fill={color} />
        <path d={`M${CX - waist - 2},${waistY} Q${CX},${waistY + 8} ${CX + waist + 2},${waistY}`} stroke={dark} strokeWidth={5} fill="none" />
        <path d={`M${CX - hip * 0.4},${waistY + 30} L${CX - hip * 0.7},${hem - 10} M${CX + hip * 0.4},${waistY + 30} L${CX + hip * 0.7},${hem - 10}`} stroke={dark} strokeWidth={2} opacity={0.45} />
        {long && <path d={`M${CX - 22},${neckY + 10} Q${CX},${neckY + 34} ${CX + 22},${neckY + 10}`} stroke={light} strokeWidth={2} fill="none" />}
      </g>
    );
  }

  if (config.top === 'tank') {
    const points: Point[] = [
      [CX + 24, neckY + 12],
      [CX + sh * 0.52, shoulderY],
      [CX + sh - 14, shoulderY + 34],
      [CX + waist + 6, waistY],
      [CX + hip + 5, hemY - 4],
      [CX, hemY + 3],
      [CX - hip - 5, hemY - 4],
      [CX - waist - 6, waistY],
      [CX - sh + 14, shoulderY + 34],
      [CX - sh * 0.52, shoulderY],
      [CX - 24, neckY + 12],
      [CX, neckY + 34],
    ];
    return <path d={smoothClosedPath(points, 0.6)} fill={color} />;
  }

  const longSleeve = ['shirt', 'hoodie', 'jacket', 'sweater', 'blazer'].includes(config.top);
  const torso = torsoPoints(body, config.top === 'jacket' || config.top === 'blazer' ? hemY + 10 : hemY, 2);

  return (
    <g>
      {config.top === 'hoodie' && (
        <path
          d={`M${CX - sh * 0.62},${shoulderY + 4} Q${CX - sh * 0.6},${neckY - 28} ${CX},${neckY - 30} Q${CX + sh * 0.6},${neckY - 28} ${CX + sh * 0.62},${shoulderY + 4} Z`}
          fill={dark}
        />
      )}
      <Sleeves body={body} color={color} length={longSleeve ? 'long' : 'short'} />
      <path d={smoothClosedPath(torso, 0.85)} fill={color} />
      {/* subtle side shading */}
      <path d={`M${CX + waist + 4},${waistY - 50} Q${CX + waist + 8},${waistY} ${CX + hip},${hemY - 6}`} stroke={dark} strokeWidth={6} opacity={0.25} fill="none" />

      {config.top === 'tshirt' && (
        <path d={`M${CX - 26},${neckY + 4} Q${CX},${neckY + 24} ${CX + 26},${neckY + 4}`} stroke={dark} strokeWidth={4} fill="none" />
      )}

      {config.top === 'sport-top' && (
        <>
          <path d={`M${CX - 24},${neckY + 4} L${CX},${neckY + 34} L${CX + 24},${neckY + 4}`} stroke={contrast} strokeWidth={4} fill="none" />
          <path d={`M${CX - sh + 4},${shoulderY + 24} L${CX - hip - 2},${hemY - 6} M${CX + sh - 4},${shoulderY + 24} L${CX + hip + 2},${hemY - 6}`} stroke={contrast} strokeWidth={7} />
          <text x={CX} y={waistY - 22} textAnchor="middle" fontSize={34} fontWeight={800} fill={contrast} fontFamily="Arial, sans-serif">
            7
          </text>
        </>
      )}

      {config.top === 'shirt' && (
        <>
          <line x1={CX} y1={neckY + 16} x2={CX} y2={hemY} stroke={dark} strokeWidth={2} />
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={CX + 5} cy={neckY + 40 + i * 34} r={2.6} fill={light} />
          ))}
          <path d={`M${CX - 26},${neckY + 2} L${CX - 4},${neckY + 26} L${CX - 30},${neckY + 30} Z`} fill={light} />
          <path d={`M${CX + 26},${neckY + 2} L${CX + 4},${neckY + 26} L${CX + 30},${neckY + 30} Z`} fill={light} />
        </>
      )}

      {config.top === 'sweater' && (
        <>
          <path d={`M${CX - 27},${neckY + 4} Q${CX},${neckY + 26} ${CX + 27},${neckY + 4}`} stroke={dark} strokeWidth={8} fill="none" />
          <path d={`M${CX - hip - 3},${hemY - 6} Q${CX},${hemY + 4} ${CX + hip + 3},${hemY - 6}`} stroke={dark} strokeWidth={8} fill="none" />
          {[-1, 1].map((s) => {
            const [x, y] = lerp(body.elbow(s), body.wrist(s), 0.9);
            return <circle key={s} cx={x} cy={y} r={body.arm * 0.43 + 4} fill={dark} />;
          })}
          <path d={`M${CX - 30},${shoulderY + 60} h60 M${CX - 34},${shoulderY + 76} h68`} stroke={light} strokeWidth={3} opacity={0.5} />
        </>
      )}

      {config.top === 'hoodie' && (
        <>
          <path d={`M${CX - 12},${neckY + 14} l-4,58 M${CX + 12},${neckY + 14} l4,58`} stroke={light} strokeWidth={3} strokeLinecap="round" />
          <path
            d={`M${CX - waist + 4},${waistY - 14} L${CX + waist - 4},${waistY - 14} L${CX + waist + 6},${hemY - 14} L${CX - waist - 6},${hemY - 14} Z`}
            fill={dark}
            opacity={0.5}
          />
          <path d={`M${CX - hip - 3},${hemY - 6} Q${CX},${hemY + 4} ${CX + hip + 3},${hemY - 6}`} stroke={dark} strokeWidth={8} fill="none" />
        </>
      )}

      {(config.top === 'jacket' || config.top === 'blazer') && (
        <>
          {/* inner layer */}
          <path
            d={`M${CX - 26},${neckY + 4} L${CX + 26},${neckY + 4} L${CX + 16},${waistY + 10} L${CX},${hemY + 4} L${CX - 16},${waistY + 10} Z`}
            fill={config.top === 'blazer' ? '#F4F1EA' : contrast}
          />
          {config.top === 'blazer' && (
            <path d={`M${CX - 6},${neckY + 18} L${CX + 6},${neckY + 18} L${CX + 9},${waistY - 20} L${CX},${waistY - 6} L${CX - 9},${waistY - 20} Z`} fill={config.accessoryColor === '#F4F1EA' ? '#8E2B3A' : config.accessoryColor} />
          )}
          {/* lapels */}
          <path d={`M${CX - 26},${neckY + 2} L${CX - 40},${shoulderY + 34} L${CX - 18},${waistY + 8}`} stroke={dark} strokeWidth={3} fill="none" />
          <path d={`M${CX + 26},${neckY + 2} L${CX + 40},${shoulderY + 34} L${CX + 18},${waistY + 8}`} stroke={dark} strokeWidth={3} fill="none" />
          <line x1={CX + 16} y1={waistY + 8} x2={CX} y2={hemY + 12} stroke={dark} strokeWidth={2} />
          <line x1={CX - 16} y1={waistY + 8} x2={CX} y2={hemY + 12} stroke={dark} strokeWidth={2} />
          {config.top === 'blazer' ? (
            <circle cx={CX + 10} cy={waistY + 20} r={3} fill={dark} />
          ) : (
            <path d={`M${CX - waist - 2},${waistY + 22} h26 M${CX + waist + 2},${waistY + 22} h-26`} stroke={dark} strokeWidth={3} />
          )}
        </>
      )}

    </g>
  );
}

// ---------- head layers ----------------------------------------------------

function Ears({ head, skin }: { head: HeadGeometry; skin: string }) {
  return (
    <g>
      {[-1, 1].map((s) => {
        const x = head.cx + s * (head.cheekW - 2);
        return (
          <g key={s}>
            <ellipse cx={x} cy={head.earY} rx={13} ry={20} fill={skin} />
            <path d={`M${x + s * 1},${head.earY - 10} q${s * 8},6 ${s * 1},16`} stroke={shade(skin, 0.2)} strokeWidth={3} fill="none" strokeLinecap="round" />
          </g>
        );
      })}
    </g>
  );
}

function Cheeks({ config, head, skin }: { config: AvatarConfig; head: HeadGeometry; skin: string }) {
  const y = head.noseY + 8;
  const dx = head.hw * 0.56;
  switch (config.cheeks) {
    case 'blush':
      return (
        <g>
          <ellipse cx={head.cx - dx} cy={y} rx={17} ry={10} fill="#E8737F" opacity={0.32} />
          <ellipse cx={head.cx + dx} cy={y} rx={17} ry={10} fill="#E8737F" opacity={0.32} />
        </g>
      );
    case 'freckles': {
      const dots: Point[] = [
        [-0.62, -0.04], [-0.5, 0.06], [-0.4, -0.06], [-0.55, 0.16], [-0.3, 0.02], [-0.44, 0.18], [-0.18, -0.1],
      ];
      const color = shade(skin, 0.32);
      return (
        <g fill={color} opacity={0.75}>
          {dots.flatMap(([fx, fy], i) => [
            <circle key={`l${i}`} cx={head.cx + fx * head.hw} cy={y + fy * head.hh} r={1.8} />,
            <circle key={`r${i}`} cx={head.cx - fx * head.hw} cy={y + fy * head.hh} r={1.8} />,
          ])}
        </g>
      );
    }
    case 'dimples':
      return (
        <g stroke={shade(skin, 0.22)} strokeWidth={2} fill="none" strokeLinecap="round">
          <path d={`M${head.cx - head.hw * 0.48},${head.mouthY - 4} q-3,6 0,10`} />
          <path d={`M${head.cx + head.hw * 0.48},${head.mouthY - 4} q3,6 0,10`} />
          <ellipse cx={head.cx - dx} cy={y} rx={15} ry={8} fill="#E8737F" opacity={0.14} stroke="none" />
          <ellipse cx={head.cx + dx} cy={y} rx={15} ry={8} fill="#E8737F" opacity={0.14} stroke="none" />
        </g>
      );
    case 'contoured':
      return (
        <g fill={shade(skin, 0.14)} opacity={0.7}>
          <path d={`M${head.cx - head.hw * 0.95},${head.eyeY + 18} Q${head.cx - head.hw * 0.55},${head.noseY + 4} ${head.cx - head.hw * 0.62},${head.mouthY + 4} Q${head.cx - head.hw * 0.9},${head.noseY + 20} ${head.cx - head.hw * 0.95},${head.eyeY + 18}Z`} />
          <path d={`M${head.cx + head.hw * 0.95},${head.eyeY + 18} Q${head.cx + head.hw * 0.55},${head.noseY + 4} ${head.cx + head.hw * 0.62},${head.mouthY + 4} Q${head.cx + head.hw * 0.9},${head.noseY + 20} ${head.cx + head.hw * 0.95},${head.eyeY + 18}Z`} />
        </g>
      );
    default:
      return (
        <g>
          <ellipse cx={head.cx - dx} cy={y} rx={16} ry={9} fill="#E8737F" opacity={0.1} />
          <ellipse cx={head.cx + dx} cy={y} rx={16} ry={9} fill="#E8737F" opacity={0.1} />
        </g>
      );
  }
}

function eyeShapePath(shape: AvatarConfig['eyeShape'], w: number, h: number): { d: string; top: string; tilt: number } {
  let up = h * 1.2;
  let down = h * 0.85;
  let tilt = 0;
  switch (shape) {
    case 'round':
      up = h * 1.45;
      down = h * 1.25;
      break;
    case 'hooded':
      up = h * 0.95;
      break;
    case 'monolid':
      up = h * 0.8;
      down = h * 0.7;
      break;
    case 'upturned':
      tilt = h * 0.5;
      break;
    case 'downturned':
      tilt = -h * 0.4;
      break;
  }
  const d = `M${-w},0 C${-w * 0.45},${-up} ${w * 0.45},${-up - tilt * 0.4} ${w},${-tilt} C${w * 0.5},${down} ${-w * 0.5},${down} ${-w},0 Z`;
  const top = `M${-w - 1},0.5 C${-w * 0.45},${-up} ${w * 0.45},${-up - tilt * 0.4} ${w + 1},${-tilt}`;
  return { d, top, tilt };
}

function Eyes({ config, head, uid, skin }: { config: AvatarConfig; head: HeadGeometry; uid: string; skin: string }) {
  const w = 15 * config.eyeSize;
  const h = 8.5 * config.eyeSize;
  const { d, top, tilt } = eyeShapePath(config.eyeShape, w, h);
  const iris = h * 1.05;
  const lash = OUTLINE;
  return (
    <g>
      {[-1, 1].map((s) => {
        const clipId = `${uid}-eye${s}`;
        return (
          <g key={s} transform={`translate(${head.cx + s * head.eyeDX},${head.eyeY}) scale(${s},1)`}>
            <clipPath id={clipId}>
              <path d={d} />
            </clipPath>
            {config.eyeDetails === 'bags' && (
              <path d={`M${-w * 0.7},${h * 1.25} Q0,${h * 2.1} ${w * 0.8},${h * 1.1}`} stroke={shade(skin, 0.18)} strokeWidth={2} fill="none" strokeLinecap="round" />
            )}
            <path d={d} fill="#FFFFFF" />
            <g clipPath={`url(#${clipId})`}>
              <circle cx={-w * 0.06} cy={-h * 0.08} r={iris} fill={config.eyeColor} />
              <circle cx={-w * 0.06} cy={-h * 0.08} r={iris} fill="none" stroke={shade(config.eyeColor, 0.35)} strokeWidth={1.4} />
              <circle cx={-w * 0.06} cy={-h * 0.08} r={iris * 0.45} fill="#120C0A" />
              <circle cx={-w * 0.06 + iris * 0.35} cy={-h * 0.08 - iris * 0.38} r={iris * 0.26} fill="#FFFFFF" />
              <path d={d} fill="none" stroke={shade(skin, 0.3)} strokeWidth={3} opacity={0.25} />
            </g>
            {config.eyeShape === 'hooded' && (
              <path d={`M${-w * 0.9},${-h * 0.9} Q0,${-h * 2.2} ${w * 1.05},${-h * 0.8 - tilt}`} stroke={shade(skin, 0.22)} strokeWidth={2.4} fill="none" strokeLinecap="round" />
            )}
            {config.eyeShape !== 'hooded' && config.eyeShape !== 'monolid' && (
              <path d={`M${-w * 0.75},${-h * 1.6} Q0,${-h * 2.5} ${w * 0.85},${-h * 1.4 - tilt}`} stroke={shade(skin, 0.16)} strokeWidth={1.6} fill="none" strokeLinecap="round" />
            )}
            <path d={top} stroke={lash} strokeWidth={config.eyeDetails === 'eyeliner' ? 4 : 2.4} fill="none" strokeLinecap="round" />
            {config.eyeDetails === 'eyeliner' && (
              <path d={`M${w - 1},${-tilt - 1} L${w + 9},${-tilt - 7} L${w + 1},${-tilt + 1.5} Z`} fill={lash} />
            )}
            {config.eyeDetails === 'lashline' && (
              <path d={`M${-w * 0.6},${h * 0.7} Q0,${h * 1.05} ${w * 0.8},${h * 0.5 - tilt * 0.5}`} stroke={lash} strokeWidth={1.4} fill="none" opacity={0.8} />
            )}
            {config.eyelashes !== 'none' &&
              (config.eyelashes === 'long' ? [0.25, 0.55, 0.85, 1.05] : [0.55, 0.85, 1.05]).map((t, i) => {
                const len = config.eyelashes === 'long' ? 8 : 5;
                const x = -w + 2 * w * (0.5 + t / 2) - w * 0.02;
                const y = -h * 1.0 * (1 - Math.pow(t, 2)) - tilt * t;
                return (
                  <path
                    key={i}
                    d={`M${x},${y} q${len * 0.4},${-len * 0.6} ${len * 0.9},${-len * 0.55}`}
                    stroke={lash}
                    strokeWidth={1.8}
                    fill="none"
                    strokeLinecap="round"
                  />
                );
              })}
          </g>
        );
      })}
    </g>
  );
}

function browPath(style: AvatarConfig['eyebrows'], w: number): string {
  const bw = w * 1.3;
  const shapes: Record<AvatarConfig['eyebrows'], { thick: number; peak: number; lift: number; taper: number }> = {
    natural: { thick: 5.5, peak: 5, lift: 0, taper: 0.45 },
    thick: { thick: 9, peak: 5, lift: 0, taper: 0.6 },
    thin: { thick: 3.2, peak: 5, lift: 1, taper: 0.5 },
    arched: { thick: 5, peak: 11, lift: 2, taper: 0.4 },
    straight: { thick: 6, peak: 1, lift: 0, taper: 0.7 },
    bushy: { thick: 10.5, peak: 4, lift: -1, taper: 0.8 },
  };
  const s = shapes[style];
  const top: Point[] = [
    [-bw * 0.8, s.thick * 0.5],
    [-bw * 0.2, -s.peak * 0.7 - s.thick * 0.5],
    [bw * 0.35, -s.peak - s.thick * 0.35],
    [bw, 2 - s.lift],
  ];
  const bottom: Point[] = [
    [bw * 0.95, 3 - s.lift + s.thick * s.taper * 0.4],
    [bw * 0.35, -s.peak + s.thick * 0.65],
    [-bw * 0.2, -s.peak * 0.7 + s.thick * 0.6],
    [-bw * 0.82, s.thick * 1.35],
  ];
  return smoothClosedPath([...top, ...bottom], 0.75);
}

function Brows({ config, head }: { config: AvatarConfig; head: HeadGeometry }) {
  const color = config.hairStyle === 'bald' ? shade(config.facialHairColor, 0.1) : shade(config.hairColor, 0.12);
  const d = browPath(config.eyebrows, 15 * config.eyeSize);
  return (
    <g fill={color}>
      {[-1, 1].map((s) => (
        <path key={s} d={d} transform={`translate(${head.cx + s * head.eyeDX},${head.browY}) scale(${s},1)`} />
      ))}
    </g>
  );
}

function Nose({ config, head, skin }: { config: AvatarConfig; head: HeadGeometry; skin: string }) {
  const stroke = shade(skin, 0.28);
  const fill = shade(skin, 0.12);
  const sx = config.noseSize * config.noseWidth;
  const sy = config.noseSize;
  let body: React.ReactNode;
  switch (config.noseShape) {
    case 'button':
      body = (
        <>
          <path d="M-9,2 C-12,10 -5,13 0,12 C5,13 12,10 9,2" stroke={stroke} strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <ellipse cx={-4} cy={9} rx={2.2} ry={1.4} fill={stroke} />
          <ellipse cx={4} cy={9} rx={2.2} ry={1.4} fill={stroke} />
        </>
      );
      break;
    case 'wide':
      body = (
        <>
          <path d="M-3,-26 C-3,-12 -6,-6 -10,-1" stroke={fill} strokeWidth={2} fill="none" strokeLinecap="round" />
          <path d="M-15,4 C-18,12 -8,15 0,13 C8,15 18,12 15,4" stroke={stroke} strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <ellipse cx={-6} cy={9} rx={3.2} ry={1.8} fill={stroke} />
          <ellipse cx={6} cy={9} rx={3.2} ry={1.8} fill={stroke} />
        </>
      );
      break;
    case 'pointed':
      body = (
        <>
          <path d="M2,-28 C3,-14 6,-2 9,6 C6,11 2,12 -1,12" stroke={stroke} strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <path d="M-9,8 C-7,11 -4,12 -2,11" stroke={stroke} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'round':
      body = (
        <>
          <circle cx={0} cy={4} r={9} fill={fill} opacity={0.55} />
          <path d="M-11,3 C-14,12 -5,14 0,13 C5,14 14,12 11,3" stroke={stroke} strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <ellipse cx={-4.5} cy={10} rx={2.4} ry={1.5} fill={stroke} />
          <ellipse cx={4.5} cy={10} rx={2.4} ry={1.5} fill={stroke} />
        </>
      );
      break;
    case 'aquiline':
      body = (
        <>
          <path d="M1,-30 C6,-22 7,-14 6,-8 C9,0 10,5 5,9" stroke={stroke} strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <path d="M-10,6 C-8,11 -3,12 2,11" stroke={stroke} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <ellipse cx={-4} cy={9} rx={2} ry={1.3} fill={stroke} />
        </>
      );
      break;
    default:
      body = (
        <>
          <path d="M3,-28 C3,-16 5,-6 8,2" stroke={fill} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <path d="M-11,4 C-13,11 -5,13 0,12 C5,13 13,11 11,4" stroke={stroke} strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <ellipse cx={-4.5} cy={9.5} rx={2.3} ry={1.4} fill={stroke} />
          <ellipse cx={4.5} cy={9.5} rx={2.3} ry={1.4} fill={stroke} />
        </>
      );
  }
  return (
    <g transform={`translate(${head.cx},${head.noseY}) scale(${sx},${sy})`}>
      <ellipse cx={1} cy={0} rx={4} ry={3} fill="#FFFFFF" opacity={0.18} />
      {body}
    </g>
  );
}

function Mouth({ config, head }: { config: AvatarConfig; head: HeadGeometry }) {
  const lip = config.lipColor;
  const lipDark = shade(lip, 0.25);
  const line = shade(lip, 0.55);
  const w = 21 * (0.85 + config.lipSize * 0.15);
  const t = config.lipSize;
  let body: React.ReactNode;
  switch (config.mouthShape) {
    case 'grin':
      body = (
        <>
          <path d={`M${-w - 2},-2 Q0,${4} ${w + 2},-2 Q${w * 0.6},${16 * t + 4} 0,${17 * t + 4} Q${-w * 0.6},${16 * t + 4} ${-w - 2},-2Z`} fill="#5B1E1E" />
          <path d={`M${-w + 2},0 Q0,${5} ${w - 2},0 L${w - 6},5 Q0,${9} ${-w + 6},5Z`} fill="#FFFFFF" />
          <path d={`M${-w - 2},-2 Q0,${4} ${w + 2},-2 Q${w * 0.6},${16 * t + 4} 0,${17 * t + 4} Q${-w * 0.6},${16 * t + 4} ${-w - 2},-2Z`} fill="none" stroke={lipDark} strokeWidth={2.6 * t} />
        </>
      );
      break;
    case 'open':
      body = (
        <>
          <ellipse cx={0} cy={4} rx={w * 0.55} ry={9 * t + 2} fill="#5B1E1E" stroke={lipDark} strokeWidth={3 * t} />
          <ellipse cx={0} cy={9 * t + 2} rx={w * 0.32} ry={4 * t} fill="#C85A5A" />
        </>
      );
      break;
    case 'neutral':
      body = (
        <>
          <path d={`M${-w},0 Q${-w * 0.5},${-5 * t} 0,${-3 * t} Q${w * 0.5},${-5 * t} ${w},0 Z`} fill={lipDark} />
          <path d={`M${-w},0 Q0,${9 * t} ${w},0 Z`} fill={lip} />
          <path d={`M${-w},0 L${w},0`} stroke={line} strokeWidth={1.8} strokeLinecap="round" />
        </>
      );
      break;
    case 'smirk':
      body = (
        <>
          <path d={`M${-w},2 Q0,${8 * t + 2} ${w + 2},-6 Q${w * 0.3},${-3} ${-w},2Z`} fill={lip} />
          <path d={`M${-w},2 Q0,${4} ${w + 2},-6`} stroke={line} strokeWidth={2} fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'pout':
      body = (
        <>
          <path d={`M${-w * 0.75},0 Q${-w * 0.4},${-8 * t} 0,${-4 * t} Q${w * 0.4},${-8 * t} ${w * 0.75},0 Z`} fill={lipDark} />
          <path d={`M${-w * 0.75},0 Q0,${14 * t} ${w * 0.75},0 Z`} fill={lip} />
          <ellipse cx={0} cy={4 * t} rx={w * 0.25} ry={2} fill="#FFFFFF" opacity={0.3} />
          <path d={`M${-w * 0.75},0 Q0,${2} ${w * 0.75},0`} stroke={line} strokeWidth={1.6} fill="none" />
        </>
      );
      break;
    default:
      body = (
        <>
          <path d={`M${-w},-3 Q0,${12 * t + 4} ${w},-3 Q0,${4} ${-w},-3Z`} fill={lip} />
          <path d={`M${-w},-3 Q0,${7} ${w},-3`} stroke={line} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <path d={`M${-w - 2},-5 q2,1 3,3 M${w + 2},-5 q-2,1 -3,3`} stroke={line} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        </>
      );
  }
  return <g transform={`translate(${head.cx},${head.mouthY})`}>{body}</g>;
}

function FacialHair({ config, head, uid }: { config: AvatarConfig; head: HeadGeometry; uid: string }) {
  if (config.facialHair === 'none') return null;
  const color = config.facialHairColor;
  const { cx, mouthY, hw, chinY, lowerOutline } = head;

  const mustache = (curl: boolean) => {
    const w = hw * 0.38;
    const base = `M${cx},${mouthY - 13} C${cx - w * 0.5},${mouthY - 18} ${cx - w},${mouthY - 12} ${cx - w * 1.05},${mouthY - 1} C${cx - w * 0.7},${mouthY - 6} ${cx - w * 0.3},${mouthY - 6} ${cx},${mouthY - 6} C${cx + w * 0.3},${mouthY - 6} ${cx + w * 0.7},${mouthY - 6} ${cx + w * 1.05},${mouthY - 1} C${cx + w},${mouthY - 12} ${cx + w * 0.5},${mouthY - 18} ${cx},${mouthY - 13}Z`;
    return (
      <g fill={color}>
        <path d={base} />
        {curl && (
          <path
            d={`M${cx - w * 1.02},${mouthY - 2} q-10,2 -8,-12 q4,6 8,6 Z M${cx + w * 1.02},${mouthY - 2} q10,2 8,-12 q-4,6 -8,6 Z`}
            stroke={color}
            strokeWidth={3}
          />
        )}
      </g>
    );
  };

  const beardOuter = (expand: number, drop: number): Point[] =>
    lowerOutline.map(([x, y], i) => {
      const dx = x - cx;
      const extraY = i === 3 ? drop : i === 2 || i === 4 ? drop * 0.6 : 0;
      return [cx + dx * expand, y + extraY] as Point;
    });

  const beardShape = (expand: number, drop: number) => {
    const outer = beardOuter(expand, drop);
    // inner edge: around the mouth, from right cheek back to left cheek
    const inner: Point[] = [
      [cx + head.cheekW * 0.9, head.earY + 6],
      [cx + hw * 0.66, head.noseY + 16],
      [cx + hw * 0.44, mouthY - 4],
      [cx + hw * 0.3, mouthY + 14],
      [cx, mouthY + 18],
      [cx - hw * 0.3, mouthY + 14],
      [cx - hw * 0.44, mouthY - 4],
      [cx - hw * 0.66, head.noseY + 16],
      [cx - head.cheekW * 0.9, head.earY + 6],
    ];
    return smoothClosedPath([...outer, ...inner], 0.7);
  };

  // Beards fade in from the cheekbones instead of starting on a hard line.
  const fadeId = `${uid}-beard`;
  const fade = (start: number) => (
    <defs>
      <linearGradient id={fadeId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={color} stopOpacity={0} />
        <stop offset={start} stopColor={color} stopOpacity={1} />
      </linearGradient>
    </defs>
  );

  switch (config.facialHair) {
    case 'stubble':
      return (
        <g opacity={0.26}>
          {fade(0.45)}
          <path d={beardShape(1.0, 0)} fill={`url(#${fadeId})`} />
          <g fill={color}>{mustache(false)}</g>
        </g>
      );
    case 'short-beard':
      return (
        <g opacity={0.95}>
          {fade(0.3)}
          <path d={beardShape(1.02, 6)} fill={`url(#${fadeId})`} />
          <g fill={color}>{mustache(false)}</g>
        </g>
      );
    case 'full-beard':
      return (
        <g>
          {fade(0.18)}
          <path d={beardShape(1.07, 22)} fill={`url(#${fadeId})`} />
          <g fill={color}>{mustache(false)}</g>
        </g>
      );
    case 'goatee':
      return (
        <g fill={color}>
          <path
            d={smoothClosedPath(
              [
                [cx - hw * 0.3, mouthY + 2],
                [cx, mouthY + 14],
                [cx + hw * 0.3, mouthY + 2],
                [cx + hw * 0.28, chinY - 4],
                [cx, chinY + 10],
                [cx - hw * 0.28, chinY - 4],
              ],
              0.7,
            )}
          />
          {mustache(false)}
        </g>
      );
    case 'mustache':
      return mustache(false);
    case 'handlebar':
      return mustache(true);
    case 'chin-strap': {
      const outer = beardOuter(1.02, 3);
      const inner = beardOuter(0.9, -6).reverse();
      return <path d={smoothClosedPath([...outer, ...inner], 0.6)} fill={color} />;
    }
    case 'sideburns':
      return (
        <g fill={color}>
          {[-1, 1].map((s) => (
            <path
              key={s}
              d={`M${cx + s * (head.cheekW - 2)},${head.hairlineY + 30} L${cx + s * (head.cheekW - 14)},${head.hairlineY + 30} L${cx + s * (head.cheekW - 12)},${head.earY + 24} L${cx + s * (head.cheekW + 1)},${head.earY + 20} Z`}
            />
          ))}
        </g>
      );
    default:
      return null;
  }
}

// ---------- hair -------------------------------------------------------------

function hairCap(head: HeadGeometry, volume: number, sideY: number, hairline: number, fringe: Point[] = []): string {
  const { cx, hw, topY, cy, hh } = head;
  const right: Point[] = [
    [cx + hw * 0.55 + volume * 0.4, topY - volume * 0.85],
    [cx + hw * 1.0 + volume * 0.45, cy - hh * 0.5],
    [cx + hw * 1.08 + volume * 0.3, cy - hh * 0.05],
    [cx + hw * 1.03, sideY],
    [cx + hw * 0.9, sideY - 4],
    [cx + hw * 0.86, hairline + 14],
  ];
  const left = mirrorX(right, cx).reverse();
  const inner: Point[] = fringe.length > 0 ? fringe : [[cx + hw * 0.45, hairline + 2], [cx, hairline + 4], [cx - hw * 0.45, hairline + 2]];
  return smoothClosedPath([[cx, topY - volume - 4], ...right, ...inner, ...left], 0.85);
}

function curlRing(cx: number, cy: number, rx: number, ry: number, count: number, fromDeg: number, toDeg: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < count; i++) {
    const t = fromDeg + ((toDeg - fromDeg) * i) / (count - 1);
    const a = (t * Math.PI) / 180;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function HairBack({ config, head, body }: { config: AvatarConfig; head: HeadGeometry; body: BodyGeometry }) {
  const color = config.hairColor;
  const dark = shade(color, 0.18);
  const { cx, hw, cy, hh, topY } = head;
  switch (config.hairStyle) {
    case 'long-straight':
    case 'long-wavy': {
      const bottom = body.shoulderY + 110;
      const wavy = config.hairStyle === 'long-wavy';
      const right: Point[] = [
        [cx + hw * 1.12, cy - hh * 0.3],
        [cx + hw * (wavy ? 1.3 : 1.18), cy + hh * 0.6],
        [cx + hw * (wavy ? 1.18 : 1.2), cy + hh * 1.3],
        [cx + hw * (wavy ? 1.38 : 1.22), bottom - 30],
        [cx + hw * 1.05, bottom],
      ];
      return <path d={smoothClosedPath([[cx, topY - 6], ...right, [cx, bottom - 12], ...mirrorX(right, cx).reverse()], 0.9)} fill={dark} />;
    }
    case 'curly-long': {
      const pts = curlRing(cx, cy + hh * 0.45, hw * 1.45, hh * 1.55, 16, -200, 20);
      return (
        <g fill={dark}>
          <ellipse cx={cx} cy={cy + hh * 0.3} rx={hw * 1.4} ry={hh * 1.5} />
          {pts.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={24} />
          ))}
        </g>
      );
    }
    case 'afro': {
      const r = hw * 1.62;
      const pts = curlRing(cx, cy - hh * 0.28, r, r * 0.95, 22, 0, 360);
      return (
        <g fill={color}>
          <circle cx={cx} cy={cy - hh * 0.28} r={r} />
          {pts.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={20} />
          ))}
        </g>
      );
    }
    case 'bob':
    case 'wavy': {
      const bottom = config.hairStyle === 'bob' ? cy + hh * 0.95 : cy + hh * 0.8;
      const right: Point[] = [
        [cx + hw * 1.12, cy - hh * 0.4],
        [cx + hw * 1.22, cy + hh * 0.3],
        [cx + hw * 1.18, bottom],
        [cx + hw * 0.7, bottom + 6],
      ];
      return <path d={smoothClosedPath([[cx, topY - 8], ...right, [cx, bottom], ...mirrorX(right, cx).reverse()], 0.9)} fill={dark} />;
    }
    case 'ponytail':
      return (
        <path
          d={smoothClosedPath(
            [
              [cx + hw * 0.7, cy - hh * 0.75],
              [cx + hw * 1.4, cy - hh * 0.5],
              [cx + hw * 1.45, cy + hh * 0.4],
              [cx + hw * 1.3, cy + hh * 1.4],
              [cx + hw * 1.15, cy + hh * 1.5],
              [cx + hw * 1.1, cy + hh * 0.5],
              [cx + hw * 0.95, cy - hh * 0.3],
            ],
            0.8,
          )}
          fill={dark}
        />
      );
    case 'braids':
      return (
        <path
          d={smoothClosedPath(
            [
              [cx, topY - 4],
              [cx + hw * 1.12, cy - hh * 0.3],
              [cx + hw * 1.08, cy + hh * 0.6],
              [cx, cy + hh * 0.9],
              [cx - hw * 1.08, cy + hh * 0.6],
              [cx - hw * 1.12, cy - hh * 0.3],
            ],
            0.9,
          )}
          fill={dark}
        />
      );
    default:
      return null;
  }
}

function HairFront({ config, head, body, covered }: { config: AvatarConfig; head: HeadGeometry; body: BodyGeometry; covered: boolean }) {
  const color = config.hairColor;
  const dark = shade(color, 0.18);
  const light = shade(color, -0.28);
  const { cx, hw, cy, hh, topY, hairlineY, earY } = head;
  const sideY = earY - 8;
  const shine = (
    <path
      d={`M${cx - hw * 0.5},${topY + 14} Q${cx - hw * 0.1},${topY + 2} ${cx + hw * 0.3},${topY + 10}`}
      stroke={light}
      strokeWidth={5}
      opacity={0.35}
      fill="none"
      strokeLinecap="round"
    />
  );

  switch (config.hairStyle) {
    case 'bald':
      return <ellipse cx={cx - hw * 0.25} cy={topY + 22} rx={hw * 0.28} ry={9} fill="#FFFFFF" opacity={0.16} />;
    case 'buzz':
      return <path d={hairCap(head, 0, sideY - 10, hairlineY - 4)} fill={color} opacity={0.62} />;
    case 'short':
      return (
        <g>
          <path d={hairCap(head, 7, sideY, hairlineY, [[cx + hw * 0.55, hairlineY + 6], [cx + hw * 0.1, hairlineY - 2], [cx - hw * 0.3, hairlineY + 10], [cx - hw * 0.6, hairlineY + 4]])} fill={color} />
          {shine}
        </g>
      );
    case 'crew':
      return (
        <g>
          <path d={hairCap(head, 13, sideY - 6, hairlineY - 6)} fill={color} />
          <path d={`M${cx - hw * 0.4},${topY + 4} l6,10 M${cx - hw * 0.1},${topY - 2} l4,12 M${cx + hw * 0.2},${topY} l4,10`} stroke={dark} strokeWidth={2.5} strokeLinecap="round" />
        </g>
      );
    case 'quiff':
      return (
        <g>
          <path d={hairCap(head, 9, sideY - 6, hairlineY - 6)} fill={color} />
          {!covered && (
            <path
              d={smoothClosedPath([[cx - hw * 0.7, hairlineY - 4], [cx - hw * 0.5, topY - 26], [cx + hw * 0.1, topY - 40], [cx + hw * 0.75, topY - 18], [cx + hw * 0.6, hairlineY - 6], [cx, hairlineY - 14]], 0.8)}
              fill={color}
            />
          )}
          {!covered && <path d={`M${cx - hw * 0.3},${topY - 18} Q${cx + hw * 0.1},${topY - 34} ${cx + hw * 0.55},${topY - 16}`} stroke={light} strokeWidth={4} fill="none" opacity={0.4} strokeLinecap="round" />}
        </g>
      );
    case 'side-part':
      return (
        <g>
          <path
            d={hairCap(head, 10, sideY, hairlineY, [
              [cx + hw * 0.75, hairlineY + 6],
              [cx + hw * 0.3, hairlineY - 2],
              [cx - hw * 0.2, hairlineY + 6],
              [cx - hw * 0.62, hairlineY + 22],
            ])}
            fill={color}
          />
          <path d={`M${cx + hw * 0.32},${topY + 6} Q${cx + hw * 0.36},${hairlineY - 10} ${cx + hw * 0.3},${hairlineY}`} stroke={dark} strokeWidth={2.5} fill="none" />
          {shine}
        </g>
      );
    case 'curly-short':
    case 'curly-long': {
      const ring = curlRing(cx, cy - hh * 0.15, hw * 1.05, hh * 0.95, 13, 180, 360);
      const fringe = curlRing(cx, hairlineY + 2, hw * 0.75, 6, 6, 180, 360).map(([x, y]) => [x, y + 6] as Point);
      return (
        <g fill={color}>
          <path d={hairCap(head, 10, sideY, hairlineY + 2)} />
          {ring.map(([x, y], i) => (
            <circle key={`r${i}`} cx={x} cy={y} r={15} />
          ))}
          {fringe.map(([x, y], i) => (
            <circle key={`f${i}`} cx={x} cy={y} r={11} />
          ))}
          {ring.slice(2, 11).map(([x, y], i) => (
            <path key={`s${i}`} d={`M${x - 6},${y} q6,-7 12,0`} stroke={light} strokeWidth={2} fill="none" opacity={0.45} />
          ))}
        </g>
      );
    }
    case 'wavy':
    case 'bob':
      return (
        <g>
          <path
            d={hairCap(head, 10, earY + (config.hairStyle === 'bob' ? 40 : 30), hairlineY + (config.hairStyle === 'bob' ? 14 : 4), [
              [cx + hw * 0.8, hairlineY + 20],
              [cx + hw * 0.4, hairlineY + 6],
              [cx, hairlineY + 18],
              [cx - hw * 0.4, hairlineY + 6],
              [cx - hw * 0.8, hairlineY + 20],
            ])}
            fill={color}
          />
          <path d={`M${cx - hw * 0.9},${cy - hh * 0.1} q8,14 0,28 M${cx + hw * 0.9},${cy - hh * 0.1} q-8,14 0,28`} stroke={dark} strokeWidth={2.5} fill="none" opacity={0.6} />
          {shine}
        </g>
      );
    case 'long-straight':
    case 'long-wavy': {
      const wavy = config.hairStyle === 'long-wavy';
      const end = body.shoulderY + 96;
      return (
        <g>
          <path d={hairCap(head, 8, earY + 20, hairlineY + 2, [[cx + hw * 0.85, hairlineY + 24], [cx + hw * 0.3, hairlineY + 2], [cx + 2, hairlineY - 8], [cx - hw * 0.3, hairlineY + 2], [cx - hw * 0.85, hairlineY + 24]])} fill={color} />
          {[-1, 1].map((s) => (
            <path
              key={s}
              d={smoothClosedPath(
                [
                  [cx + s * hw * 0.98, cy - hh * 0.35],
                  [cx + s * hw * (wavy ? 1.24 : 1.14), cy + hh * 0.5],
                  [cx + s * hw * (wavy ? 1.02 : 1.12), cy + hh * 1.2],
                  [cx + s * hw * (wavy ? 1.2 : 1.1), end - 20],
                  [cx + s * hw * 0.95, end],
                  [cx + s * hw * 0.78, end - 30],
                  [cx + s * hw * 0.88, cy + hh * 0.6],
                  [cx + s * hw * 0.86, cy - hh * 0.1],
                ],
                0.85,
              )}
              fill={color}
            />
          ))}
          <path d={`M${cx + 2},${topY - 4} L${cx + 2},${hairlineY - 6}`} stroke={dark} strokeWidth={2.5} />
          {shine}
        </g>
      );
    }
    case 'afro':
      return <path d={hairCap(head, 0, sideY, hairlineY - 4)} fill={color} />;
    case 'ponytail':
      return (
        <g>
          <path d={hairCap(head, 3, sideY - 4, hairlineY - 6)} fill={color} />
          <circle cx={cx + hw * 1.02} cy={cy - hh * 0.55} r={7} fill={config.accessoryColor} />
          <path d={`M${cx - hw * 0.6},${hairlineY} Q${cx},${topY - 4} ${cx + hw * 0.9},${cy - hh * 0.55}`} stroke={dark} strokeWidth={2.4} fill="none" opacity={0.6} />
          {shine}
        </g>
      );
    case 'bun':
      return (
        <g>
          {!covered && (
            <>
              <circle cx={cx} cy={topY - 18} r={hw * 0.42} fill={color} />
              <path d={`M${cx - hw * 0.2},${topY - 28} q${hw * 0.2},-10 ${hw * 0.35},4`} stroke={light} strokeWidth={3} fill="none" opacity={0.4} />
              <rect x={cx - hw * 0.28} y={topY - 4} width={hw * 0.56} height={7} rx={3.5} fill={config.accessoryColor} />
            </>
          )}
          <path d={hairCap(head, 3, sideY - 4, hairlineY - 6)} fill={color} />
          {shine}
        </g>
      );
    case 'braids': {
      const end = body.shoulderY + 110;
      return (
        <g>
          <path d={hairCap(head, 4, sideY, hairlineY - 2)} fill={color} />
          <path d={`M${cx},${topY - 2} L${cx},${hairlineY + 2}`} stroke={shade(color, 0.4)} strokeWidth={2.5} />
          {[-1, 1].map((s) => {
            const x0 = cx + s * hw * 0.98;
            const y0 = cy + hh * 0.1;
            const count = 9;
            return (
              <g key={s}>
                {Array.from({ length: count }).map((_, i) => {
                  const y = y0 + ((end - y0) * i) / (count - 1);
                  const rx = 10.5 - i * 0.45;
                  return (
                    <ellipse
                      key={i}
                      cx={x0}
                      cy={y}
                      rx={rx}
                      ry={rx * 1.25}
                      fill={color}
                      stroke={dark}
                      strokeWidth={1.6}
                      transform={`rotate(${i % 2 === 0 ? 28 : -28} ${x0} ${y})`}
                    />
                  );
                })}
                <circle cx={x0} cy={end + 14} r={5} fill={config.accessoryColor} />
              </g>
            );
          })}
        </g>
      );
    }
    case 'mohawk':
      return (
        <g>
          <path d={hairCap(head, 0, sideY - 10, hairlineY - 4)} fill={color} opacity={0.4} />
          {!covered && (
            <path
              d={smoothClosedPath([[cx - 13, hairlineY], [cx - 16, topY - 20], [cx - 4, topY - 46], [cx + 10, topY - 34], [cx + 16, topY - 6], [cx + 12, hairlineY]], 0.8)}
              fill={color}
            />
          )}
        </g>
      );
    default:
      return null;
  }
}

// ---------- accessories ------------------------------------------------------

function EyeAccessory({ config, head }: { config: AvatarConfig; head: HeadGeometry }) {
  const glasses = config.accessories.includes('glasses');
  const sunglasses = config.accessories.includes('sunglasses');
  if (!glasses && !sunglasses) return null;
  const frame = config.accessoryColor;
  const w = 22 * Math.max(config.eyeSize, 0.95);
  const h = 17 * Math.max(config.eyeSize, 0.95);
  return (
    <g>
      {[-1, 1].map((s) => {
        const x = head.cx + s * head.eyeDX;
        return (
          <g key={s}>
            <rect
              x={x - w}
              y={head.eyeY - h * 0.62}
              width={w * 2}
              height={h * 1.5}
              rx={sunglasses ? 12 : 10}
              fill={sunglasses ? '#14110F' : '#FFFFFF'}
              fillOpacity={sunglasses ? 0.92 : 0.12}
              stroke={frame}
              strokeWidth={3.2}
            />
            {sunglasses && <path d={`M${x - w * 0.55},${head.eyeY - h * 0.3} l${w * 0.5},0`} stroke="#FFFFFF" strokeWidth={3} opacity={0.35} strokeLinecap="round" />}
            <path d={`M${x + s * w},${head.eyeY - 2} L${head.cx + s * (head.cheekW - 4)},${head.eyeY - 6}`} stroke={frame} strokeWidth={3} />
          </g>
        );
      })}
      <path d={`M${head.cx - head.eyeDX + w},${head.eyeY - 2} Q${head.cx},${head.eyeY - 10} ${head.cx + head.eyeDX - w},${head.eyeY - 2}`} stroke={frame} strokeWidth={3} fill="none" />
    </g>
  );
}

function HeadAccessory({ config, head }: { config: AvatarConfig; head: HeadGeometry }) {
  const color = config.accessoryColor;
  const dark = shade(color, 0.25);
  const light = shade(color, -0.25);
  const { cx, hw, topY, hairlineY, earY, cheekW } = head;
  const big = ['afro', 'curly-long', 'curly-short'].includes(config.hairStyle) ? 10 : 0;

  if (config.accessories.includes('cap')) {
    const crown = smoothClosedPath(
      [
        [cx - hw * 1.08 - big, hairlineY + 6],
        [cx - hw * 0.95 - big, topY + 6],
        [cx, topY - 14 - big],
        [cx + hw * 0.95 + big, topY + 6],
        [cx + hw * 1.08 + big, hairlineY + 6],
        [cx, hairlineY + 2],
      ],
      0.8,
    );
    return (
      <g>
        <path d={crown} fill={color} />
        <path d={`M${cx - hw * 0.85},${hairlineY + 6} Q${cx},${hairlineY - 6} ${cx + hw * 0.85},${hairlineY + 6} Q${cx + hw * 0.6},${hairlineY + 26} ${cx},${hairlineY + 24} Q${cx - hw * 0.6},${hairlineY + 26} ${cx - hw * 0.85},${hairlineY + 6}Z`} fill={dark} />
        <circle cx={cx} cy={topY - 12 - big} r={4} fill={dark} />
        <path d={`M${cx},${topY - 8 - big} L${cx},${hairlineY - 2}`} stroke={dark} strokeWidth={1.4} opacity={0.5} />
        <path d={`M${cx - hw * 0.6},${topY + 10} Q${cx - hw * 0.4},${topY - 2} ${cx - hw * 0.1},${topY - 6}`} stroke={light} strokeWidth={4} fill="none" opacity={0.4} strokeLinecap="round" />
      </g>
    );
  }
  if (config.accessories.includes('beanie')) {
    return (
      <g>
        <path
          d={smoothClosedPath(
            [
              [cx - hw * 1.1 - big, hairlineY + 2],
              [cx - hw * 0.95 - big, topY - 4],
              [cx, topY - 24 - big],
              [cx + hw * 0.95 + big, topY - 4],
              [cx + hw * 1.1 + big, hairlineY + 2],
              [cx, hairlineY - 4],
            ],
            0.8,
          )}
          fill={color}
        />
        <rect x={cx - hw * 1.12 - big} y={hairlineY - 12} width={(hw * 1.12 + big) * 2} height={22} rx={10} fill={dark} />
        {Array.from({ length: 9 }).map((_, i) => (
          <line key={i} x1={cx - hw + (i * hw * 2) / 8} y1={hairlineY - 9} x2={cx - hw + (i * hw * 2) / 8} y2={hairlineY + 7} stroke={shade(color, 0.4)} strokeWidth={2} />
        ))}
        <circle cx={cx} cy={topY - 28 - big} r={11} fill={light} />
      </g>
    );
  }
  if (config.accessories.includes('hat')) {
    return (
      <g>
        <ellipse cx={cx} cy={hairlineY + 2} rx={hw * 1.75 + big} ry={16} fill={dark} />
        <path
          d={`M${cx - hw * 0.98 - big},${hairlineY + 2} L${cx - hw * 0.86 - big},${topY - 22} Q${cx},${topY - 34} ${cx + hw * 0.86 + big},${topY - 22} L${cx + hw * 0.98 + big},${hairlineY + 2} Z`}
          fill={color}
        />
        <rect x={cx - hw * 0.98 - big} y={hairlineY - 16} width={(hw * 0.98 + big) * 2} height={13} fill={shade(color, 0.45)} />
        <path d={`M${cx - 10},${topY - 30} Q${cx},${topY - 20} ${cx + 10},${topY - 30}`} stroke={dark} strokeWidth={3} fill="none" />
      </g>
    );
  }
  if (config.accessories.includes('headphones')) {
    return (
      <g>
        <path
          d={`M${cx - cheekW - 4},${earY} C${cx - cheekW - 14},${topY - 50 - big} ${cx + cheekW + 14},${topY - 50 - big} ${cx + cheekW + 4},${earY}`}
          stroke={color}
          strokeWidth={9}
          fill="none"
          strokeLinecap="round"
        />
        {[-1, 1].map((s) => (
          <g key={s}>
            <rect x={cx + s * (cheekW + 2) - 13} y={earY - 24} width={26} height={48} rx={12} fill={dark} />
            <rect x={cx + s * (cheekW + 2) - 9} y={earY - 18} width={18} height={36} rx={9} fill={light} opacity={0.35} />
          </g>
        ))}
      </g>
    );
  }
  return null;
}

function FaceAccessories({ config, head }: { config: AvatarConfig; head: HeadGeometry }) {
  const metal = config.accessoryColor;
  return (
    <g>
      {config.accessories.includes('earrings') && !config.accessories.includes('headphones') &&
        [-1, 1].map((s) => (
          <g key={s}>
            <circle cx={head.cx + s * (head.cheekW - 2)} cy={head.earY + 22} r={3.4} fill={metal} />
            <circle cx={head.cx + s * (head.cheekW - 2)} cy={head.earY + 31} r={6} fill="none" stroke={metal} strokeWidth={2.4} />
          </g>
        ))}
      {config.accessories.includes('nose-ring') && (
        <circle cx={head.cx + 9 * config.noseSize * config.noseWidth} cy={head.noseY + 9} r={4} fill="none" stroke={metal} strokeWidth={2} />
      )}
      {config.accessories.includes('beauty-mark') && <circle cx={head.cx + head.hw * 0.42} cy={head.mouthY - 12} r={2.4} fill="#3A2214" />}
    </g>
  );
}

function Necklace({ config, body }: { config: AvatarConfig; body: BodyGeometry }) {
  if (!config.accessories.includes('necklace')) return null;
  const metal = config.accessoryColor;
  return (
    <g>
      <path d={`M${CX - 30},${body.neckY + 4} Q${CX},${body.neckY + 46} ${CX + 30},${body.neckY + 4}`} stroke={metal} strokeWidth={2.6} fill="none" />
      <path d={`M${CX},${body.neckY + 26} l-6,8 l6,8 l6,-8 Z`} fill={metal} stroke={shade(metal, 0.3)} strokeWidth={1} />
    </g>
  );
}

function Watch({ config, body }: { config: AvatarConfig; body: BodyGeometry }) {
  if (!config.accessories.includes('watch')) return null;
  const [x, y] = lerp(body.elbow(1), body.wrist(1), 0.86);
  const strap = config.accessoryColor;
  return (
    <g>
      <rect x={x - body.arm * 0.5 - 3} y={y - 5} width={body.arm + 6} height={10} rx={3} fill={strap} />
      <circle cx={x} cy={y} r={7.5} fill={shade(strap, 0.3)} stroke="#C0C4CA" strokeWidth={2} />
      <circle cx={x} cy={y} r={4.5} fill="#F4F1EA" />
    </g>
  );
}

// ---------- composition ------------------------------------------------------

export interface AvatarSvgProps {
  config: AvatarConfig;
  view?: AvatarView;
  className?: string;
  title?: string;
  /** Paint the config's background colour behind the figure. */
  withBackground?: boolean;
}

function AvatarSvgInner(
  { config, view = 'full', className, title, withBackground = true }: AvatarSvgProps,
  ref: React.ForwardedRef<SVGSVGElement>,
) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const head = headGeometry(config);
  const body = bodyGeometry(config);
  const skin = config.skinTone;
  const skinShadow = shade(skin, 0.12);
  const covered = config.accessories.some((a) => a === 'hat' || a === 'cap' || a === 'beanie');
  const heightScale = config.height;
  const bodyTransform = `translate(0,${body.neckY}) scale(1,${heightScale}) translate(0,${-body.neckY})`;
  const [vx, vy, vw, vh] = VIEW_BOXES[view].split(' ').map(Number);

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={VIEW_BOXES[view]}
      className={className}
      role="img"
      aria-label={title}
    >
      {title && <title>{title}</title>}
      {withBackground && (
        <>
          <rect x={vx} y={vy} width={vw} height={vh} fill={config.background} />
          <circle cx={CX} cy={view === 'full' ? 300 : head.cy} r={view === 'full' ? 230 : 150} fill={mix(config.background, '#FFFFFF', 0.35)} opacity={0.6} />
        </>
      )}
      {view === 'full' && (
        <ellipse cx={CX} cy={body.neckY + (body.ankleY + 22 - body.neckY) * heightScale} rx={body.hip + 70} ry={14} fill="#000000" opacity={0.12} />
      )}

      <HairBack config={config} head={head} body={body} />

      <g transform={bodyTransform}>
        <Legs body={body} skin={skinShadow} />
        <Torso body={body} skin={skin} />
        <Arms body={body} skin={skin} />
        {config.top !== 'gown' && config.top !== 'dress' && <Bottoms config={config} body={body} />}
        <Shoes config={config} body={body} skin={skin} />
      </g>
      <Neck head={head} body={body} skin={skin} />
      <g transform={bodyTransform}>
        <Top config={config} body={body} />
        <Hands body={body} skin={skin} />
        <Watch config={config} body={body} />
      </g>
      <Necklace config={config} body={body} />

      <Ears head={head} skin={skin} />
      <path d={smoothClosedPath(head.outline, 1)} fill={skin} />
      <path
        d={smoothOpenPath(head.lowerOutline.slice(1, 6), 1)}
        stroke={skinShadow}
        strokeWidth={5}
        fill="none"
        opacity={0.4}
      />
      {config.chin === 'cleft' && (
        <path d={`M${head.cx},${head.chinY - 14} q-2,6 0,10`} stroke={shade(skin, 0.22)} strokeWidth={2} fill="none" strokeLinecap="round" />
      )}
      <Cheeks config={config} head={head} skin={skin} />
      <FacialHair config={config} head={head} uid={uid} />
      <Nose config={config} head={head} skin={skin} />
      <Mouth config={config} head={head} />
      <Eyes config={config} head={head} uid={uid} skin={skin} />
      <Brows config={config} head={head} />
      <HairFront config={config} head={head} body={body} covered={covered} />
      <FaceAccessories config={config} head={head} />
      <EyeAccessory config={config} head={head} />
      <HeadAccessory config={config} head={head} />
    </svg>
  );
}

export const AvatarSvg = memo(forwardRef(AvatarSvgInner));
AvatarSvg.displayName = 'AvatarSvg';
