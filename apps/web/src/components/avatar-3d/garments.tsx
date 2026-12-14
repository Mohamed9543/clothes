'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import type { AvatarConfig } from '@libas/shared';
import type { GarmentPattern, GarmentSpec, Outfit } from '@/lib/avatar/try-on';
import { mix, shade } from '@/lib/avatar/geometry';
import { fabricTexture } from './fabric';
import { ArmGroup, headFrame } from './avatar-figure';
import { garmentProfile, torsoHalfAt, type Rig } from './rig';

/*
 * Clothes for the 3D avatar. Every piece is built from the body's own
 * proportions (rig.ts) so it fits any body type, and is coloured and
 * patterned from the product.
 */

type TopSpec = Extract<GarmentSpec, { slot: 'top' }>;
type DressSpec = Extract<GarmentSpec, { slot: 'dress' }>;
type BottomSpec = Extract<GarmentSpec, { slot: 'bottom' }>;
type ShoeSpec = Extract<GarmentSpec, { slot: 'shoes' }>;
type AccessorySpec = Extract<GarmentSpec, { slot: 'accessory' }>;

function useFabric(pattern: GarmentPattern, color: string, repeat: [number, number] = [3, 2], roughness = 0.88) {
  return useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: fabricTexture(pattern, color, repeat),
        roughness,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    [pattern, color, repeat, roughness],
  );
}

function usePlain(color: string, roughness = 0.7, metalness = 0) {
  return useMemo(() => new THREE.MeshStandardMaterial({ color, roughness, metalness }), [color, roughness, metalness]);
}

/** Lathe a profile into a garment shell, squashed front-to-back like the torso. */
function Shell({ points, material, depth, segments = 48 }: { points: THREE.Vector2[]; material: THREE.Material; depth: number; segments?: number }) {
  const geometry = useMemo(() => (points.length > 1 ? new THREE.LatheGeometry(points, segments) : null), [points, segments]);
  if (!geometry) return null;
  return <mesh geometry={geometry} material={material} scale={[1, 1, depth]} castShadow receiveShadow />;
}

/** z of the chest surface at a height, for details sewn on the front. */
const frontZ = (rig: Rig, y: number, offset: number) => (torsoHalfAt(rig, y) + offset) * rig.depth;

export function Garments({ outfit, config, rig }: { outfit: Outfit; config: AvatarConfig; rig: Rig }) {
  const longTop = outfit.top && ['jacket', 'blazer', 'puffer'].includes(outfit.top.cut);
  return (
    <group>
      {outfit.bottom && <Bottom spec={outfit.bottom} rig={rig} />}
      {outfit.dress && <Dress spec={outfit.dress} rig={rig} skin={config.skinTone} />}
      {outfit.top && <Top spec={outfit.top} rig={rig} skin={config.skinTone} />}
      {outfit.shoes && <Shoes spec={outfit.shoes} rig={rig} />}
      {outfit.accessories.map((accessory) => (
        <Accessory key={accessory.cut} spec={accessory} rig={rig} config={config} overJacket={Boolean(longTop)} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ tops */

const TOP_FIT: Record<TopSpec['cut'], { offset: number; hem: number }> = {
  tshirt: { offset: 0.012, hem: -0.02 },
  tank: { offset: 0.01, hem: -0.02 },
  polo: { offset: 0.013, hem: -0.03 },
  shirt: { offset: 0.013, hem: -0.05 },
  sweater: { offset: 0.017, hem: -0.03 },
  hoodie: { offset: 0.022, hem: -0.05 },
  jacket: { offset: 0.026, hem: -0.06 },
  puffer: { offset: 0.04, hem: -0.06 },
  blazer: { offset: 0.024, hem: -0.11 },
};

function Top({ spec, rig, skin }: { spec: TopSpec; rig: Rig; skin: string }) {
  const fit = TOP_FIT[spec.cut];
  const fabric = useFabric(
    spec.pattern,
    spec.color,
    spec.pattern === 'stripes' ? [1, 6] : spec.pattern === 'pique' || spec.pattern === 'solid' ? [8, 6] : [3, 2],
  );
  const trim = usePlain(shade(spec.color, -0.12), 0.85);
  const button = usePlain(mix(spec.color, '#ffffff', 0.6), 0.4);
  const topY = spec.cut === 'tank' ? rig.shoulderY - 0.01 : rig.shoulderY + 0.05;
  const points = useMemo(
    () => garmentProfile(rig, rig.hipY + fit.hem, topY, fit.offset, spec.cut === 'blazer' ? 0.012 : 0),
    [rig, fit, topY, spec.cut],
  );
  const neckY = rig.shoulderY + 0.035;

  return (
    <group>
      <Shell points={points} material={fabric} depth={rig.depth} />
      {spec.cut === 'puffer' && <PufferRings rig={rig} fit={fit.offset} material={trim} />}
      <Sleeves sleeves={spec.sleeves} rig={rig} material={fabric} cuff={trim} puffy={spec.cut === 'puffer'} offset={fit.offset} />
      {/* hem rib */}
      {(spec.cut === 'sweater' || spec.cut === 'hoodie') && (
        <mesh position={[0, rig.hipY + fit.hem + 0.012, 0]} scale={[1, 1, rig.depth]} material={trim}>
          <cylinderGeometry args={[torsoHalfAt(rig, rig.hipY + fit.hem) + fit.offset + 0.003, torsoHalfAt(rig, rig.hipY + fit.hem) + fit.offset + 0.003, 0.028, 40, 1, true]} />
        </mesh>
      )}
      <Neckline spec={spec} rig={rig} neckY={neckY} offset={fit.offset} trim={trim} fabric={fabric} button={button} skin={skin} />
      {spec.cut === 'tank' &&
        ([1, -1] as const).map((side) => (
          <mesh key={side} position={[side * rig.shoulderHalf * 0.5, rig.shoulderY + 0.012, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.5]} material={fabric}>
            <torusGeometry args={[rig.depth * rig.shoulderHalf * 0.75, 0.012, 6, 20, Math.PI]} />
          </mesh>
        ))}
    </group>
  );
}

function PufferRings({ rig, fit, material }: { rig: Rig; fit: number; material: THREE.Material }) {
  const rows = [rig.hipY + 0.02, rig.hipY + 0.13, rig.waistY + 0.06, rig.chestY - 0.02, rig.chestY + 0.09];
  return (
    <>
      {rows.map((y) => (
        <mesh key={y} position={[0, y, 0]} scale={[1, 1, rig.depth]} rotation={[Math.PI / 2, 0, 0]} material={material}>
          <torusGeometry args={[torsoHalfAt(rig, y) + fit, 0.006, 6, 48]} />
        </mesh>
      ))}
    </>
  );
}

function Sleeves({
  sleeves,
  rig,
  material,
  cuff,
  puffy,
  offset,
}: {
  sleeves: 'none' | 'short' | 'long';
  rig: Rig;
  material: THREE.Material;
  cuff: THREE.Material;
  puffy?: boolean;
  offset: number;
}) {
  if (sleeves === 'none') return null;
  const length = sleeves === 'short' ? 0.2 : rig.armLength + 0.012;
  const top = rig.armR + offset + 0.01 + (puffy ? 0.02 : 0);
  const bottom = sleeves === 'short' ? top * 0.92 : rig.armR * 0.78 + offset + (puffy ? 0.02 : 0);
  return (
    <>
      {([1, -1] as const).map((side) => (
        <ArmGroup key={side} rig={rig} side={side}>
          <mesh material={material} castShadow>
            <sphereGeometry args={[top * 1.04, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
          </mesh>
          <mesh position={[0, -length / 2, 0]} material={material} castShadow>
            <cylinderGeometry args={[top, bottom, length, 24, 1, true]} />
          </mesh>
          <mesh position={[0, -length + 0.008, 0]} rotation={[Math.PI / 2, 0, 0]} material={cuff}>
            <torusGeometry args={[bottom, 0.0045, 6, 24]} />
          </mesh>
        </ArmGroup>
      ))}
    </>
  );
}

function Neckline({
  spec,
  rig,
  neckY,
  offset,
  trim,
  fabric,
  button,
  skin,
}: {
  spec: TopSpec | DressSpec;
  rig: Rig;
  neckY: number;
  offset: number;
  trim: THREE.Material;
  fabric: THREE.Material;
  button: THREE.Material;
  skin: string;
}) {
  const skinMat = usePlain(skin, 0.62);
  const shirtMat = usePlain('#F6F3EC', 0.8);
  const ring = (radius: number, tube: number, y = neckY) => (
    <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, rig.depth * 1.25, 1]} material={trim}>
      <torusGeometry args={[radius, tube, 8, 32]} />
    </mesh>
  );
  const buttons = (fromY: number, toY: number, count: number) =>
    Array.from({ length: count }, (_, i) => {
      const y = toY - ((toY - fromY) * i) / Math.max(count - 1, 1);
      return (
        <mesh key={i} position={[0, y, frontZ(rig, y, offset) + 0.002]} rotation={[Math.PI / 2, 0, 0]} material={button}>
          <cylinderGeometry args={[0.0055, 0.0055, 0.003, 12]} />
        </mesh>
      );
    });
  // Collar flaps either side of the neck, pointing down and forwards.
  const collar = (spread: number, length: number) =>
    ([1, -1] as const).map((side) => (
      <mesh
        key={side}
        position={[side * rig.neckR * 0.95, neckY - 0.004, rig.neckR * rig.depth * 1.35]}
        rotation={[0.55, side * 0.5, side * spread]}
        material={fabric}
      >
        <boxGeometry args={[0.045, length, 0.004]} />
      </mesh>
    ));
  const vPatch = (depthY: number, material: THREE.Material) => {
    const shape = new THREE.Shape();
    shape.moveTo(-rig.neckR * 1.1, 0);
    shape.lineTo(rig.neckR * 1.1, 0);
    shape.lineTo(0, -depthY);
    shape.closePath();
    return (
      <mesh position={[0, neckY + 0.005, frontZ(rig, neckY - depthY / 2, offset) + 0.003]} rotation={[-0.18, 0, 0]} material={material}>
        <shapeGeometry args={[shape]} />
      </mesh>
    );
  };

  switch (spec.neckline) {
    case 'crew':
      return ring(rig.neckR * 1.32, 0.008);
    case 'scoop':
      return ring(rig.neckR * 1.55, 0.006, neckY - 0.012);
    case 'v':
      return (
        <>
          {vPatch(0.09, skinMat)}
          {ring(rig.neckR * 1.28, 0.006)}
        </>
      );
    case 'stand':
      return (
        <mesh position={[0, neckY + 0.025, 0]} scale={[1, 1, rig.depth * 1.3]} material={fabric}>
          <cylinderGeometry args={[rig.neckR * 1.32, rig.neckR * 1.45, 0.07, 28, 1, true]} />
        </mesh>
      );
    case 'polo':
      return (
        <>
          {ring(rig.neckR * 1.3, 0.009)}
          {collar(0.75, 0.06)}
          {/* placket */}
          <mesh position={[0, neckY - 0.06, frontZ(rig, neckY - 0.06, offset) + 0.001]} rotation={[-0.15, 0, 0]} material={trim}>
            <boxGeometry args={[0.024, 0.1, 0.003]} />
          </mesh>
          {buttons(neckY - 0.095, neckY - 0.03, 2)}
        </>
      );
    case 'shirt':
      return (
        <>
          {ring(rig.neckR * 1.3, 0.01)}
          {collar(0.62, 0.07)}
          <mesh position={[0, (rig.hipY + neckY) / 2, frontZ(rig, rig.waistY, offset) + 0.001]} material={trim}>
            <boxGeometry args={[0.003, neckY - rig.hipY - 0.05, 0.002]} />
          </mesh>
          {buttons(rig.hipY + 0.02, neckY - 0.03, 6)}
          {spec.slot === 'top' && spec.cut === 'jacket' &&
            ([1, -1] as const).map((side) => (
              <mesh key={side} position={[side * rig.shoulderHalf * 0.45, rig.chestY + 0.01, frontZ(rig, rig.chestY, offset) - 0.004]} material={trim}>
                <boxGeometry args={[0.07, 0.035, 0.006]} />
              </mesh>
            ))}
        </>
      );
    case 'hood':
      return (
        <>
          <mesh position={[0, neckY + 0.015, -rig.neckR * 0.6]} rotation={[Math.PI / 2 - 0.35, 0, 0]} scale={[1, 1, 1.4]} material={fabric}>
            <torusGeometry args={[rig.neckR * 1.75, 0.035, 12, 32, Math.PI * 1.25]} />
          </mesh>
          {([1, -1] as const).map((side) => (
            <mesh key={side} position={[side * 0.025, neckY - 0.07, frontZ(rig, neckY - 0.07, offset) + 0.006]} material={button}>
              <cylinderGeometry args={[0.0025, 0.0025, 0.1, 6]} />
            </mesh>
          ))}
          {/* kangaroo pocket */}
          <mesh position={[0, rig.hipY + 0.06, frontZ(rig, rig.hipY + 0.06, offset) + 0.002]} material={trim}>
            <boxGeometry args={[rig.waistHalf * 1.15, 0.1, 0.006]} />
          </mesh>
        </>
      );
    case 'lapel':
      return (
        <>
          {vPatch(0.22, shirtMat)}
          {([1, -1] as const).map((side) => (
            <mesh
              key={side}
              position={[side * 0.045, neckY - 0.09, frontZ(rig, neckY - 0.09, offset) + 0.006]}
              rotation={[-0.1, 0, side * 0.28]}
              material={trim}
            >
              <boxGeometry args={[0.04, 0.2, 0.006]} />
            </mesh>
          ))}
          {buttons(rig.waistY - 0.06, rig.waistY - 0.02, 2)}
        </>
      );
    default:
      return null;
  }
}

/* --------------------------------------------------------------- dresses */

function Dress({ spec, rig, skin }: { spec: DressSpec; rig: Rig; skin: string }) {
  const fabric = useFabric(spec.pattern, spec.color, [4, 3]);
  const trim = usePlain(shade(spec.color, -0.12));
  const button = usePlain(mix(spec.color, '#ffffff', 0.6));
  const bodice = useMemo(() => garmentProfile(rig, rig.waistY - 0.02, rig.shoulderY + 0.035, 0.011), [rig]);
  const skirt = useMemo(() => {
    const hem = spec.cut === 'gown' ? rig.ankleY + 0.02 : rig.kneeY - 0.03;
    const waist = torsoHalfAt(rig, rig.waistY) + 0.012;
    const flare = spec.cut === 'gown' ? 1.75 : 1.4;
    const curve = new THREE.SplineCurve([
      new THREE.Vector2(rig.hipHalf * flare + rig.legX * 0.6, hem),
      new THREE.Vector2(rig.hipHalf * (1 + (flare - 1) * 0.55) + 0.02, (hem + rig.hipY) / 2),
      new THREE.Vector2(rig.hipHalf + 0.02, rig.hipY),
      new THREE.Vector2(waist, rig.waistY),
    ]);
    return curve.getPoints(32);
  }, [rig, spec.cut]);

  return (
    <group>
      <Shell points={bodice} material={fabric} depth={rig.depth} />
      <Shell points={skirt} material={fabric} depth={rig.depth * 1.05} />
      <mesh position={[0, rig.waistY, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, rig.depth * 1.02, 1]} material={trim}>
        <torusGeometry args={[torsoHalfAt(rig, rig.waistY) + 0.013, 0.006, 6, 40]} />
      </mesh>
      <Sleeves sleeves={spec.sleeves} rig={rig} material={fabric} cuff={trim} offset={0.011} />
      <Neckline spec={spec} rig={rig} neckY={rig.shoulderY + 0.035} offset={0.011} trim={trim} fabric={fabric} button={button} skin={skin} />
    </group>
  );
}

/* --------------------------------------------------------------- bottoms */

const LEG_FIT: Record<BottomSpec['cut'], { top: number; bottom: number }> = {
  jeans: { top: 1.3, bottom: 0.95 },
  chinos: { top: 1.32, bottom: 1.05 },
  joggers: { top: 1.38, bottom: 0.92 },
  trousers: { top: 1.32, bottom: 1.15 },
  shorts: { top: 1.38, bottom: 1.3 },
  skirt: { top: 1.3, bottom: 1.2 },
};

function Bottom({ spec, rig }: { spec: BottomSpec; rig: Rig }) {
  const fabric = useFabric(spec.pattern, spec.color, spec.pattern === 'denim' ? [2, 4] : [2, 3]);
  const trim = usePlain(shade(spec.color, -0.18));
  const stitch = usePlain(spec.pattern === 'denim' ? '#D9A441' : shade(spec.color, 0.15));
  const waistTop = rig.hipY + 0.11;
  const seat = useMemo(() => garmentProfile(rig, rig.crotchY - 0.012, waistTop, 0.012), [rig, waistTop]);

  if (spec.cut === 'skirt') {
    const hem = rig.kneeY + 0.02;
    const points = new THREE.SplineCurve([
      new THREE.Vector2(rig.hipHalf * 1.32 + rig.legX * 0.3, hem),
      new THREE.Vector2(rig.hipHalf + 0.03, rig.hipY - 0.02),
      new THREE.Vector2(torsoHalfAt(rig, waistTop) + 0.012, waistTop),
    ]).getPoints(24);
    return (
      <group>
        <Shell points={points} material={fabric} depth={rig.depth * 1.08} />
        <mesh position={[0, waistTop - 0.008, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, rig.depth, 1]} material={trim}>
          <torusGeometry args={[torsoHalfAt(rig, waistTop) + 0.013, 0.008, 6, 40]} />
        </mesh>
      </group>
    );
  }

  const fit = LEG_FIT[spec.cut];
  const legTop = rig.crotchY + 0.03;
  const legBottom = spec.cut === 'shorts' ? rig.kneeY + 0.05 : rig.ankleY + 0.012;
  const length = legTop - legBottom;
  const rTop = rig.legR * fit.top;
  const rBottom = spec.cut === 'shorts' ? rig.legR * fit.bottom : rig.legR * 0.62 * fit.bottom + 0.012;

  return (
    <group>
      <Shell points={seat} material={fabric} depth={rig.depth} />
      {/* waistband */}
      <mesh position={[0, waistTop - 0.012, 0]} scale={[1, 1, rig.depth]} material={fabric}>
        <cylinderGeometry args={[torsoHalfAt(rig, waistTop) + 0.016, torsoHalfAt(rig, waistTop - 0.03) + 0.016, 0.03, 40, 1, true]} />
      </mesh>
      {spec.cut === 'jeans' && (
        <>
          <mesh position={[0, waistTop - 0.012, frontZ(rig, waistTop, 0.018)]} rotation={[Math.PI / 2, 0, 0]} material={metalMaterial('#B08A3E')}>
            <cylinderGeometry args={[0.007, 0.007, 0.004, 12]} />
          </mesh>
          <mesh position={[0, rig.hipY + 0.02, frontZ(rig, rig.hipY + 0.02, 0.014)]} material={stitch}>
            <boxGeometry args={[0.002, 0.1, 0.002]} />
          </mesh>
        </>
      )}
      {([1, -1] as const).map((side) => (
        <group key={side} position={[rig.legX * side, 0, 0]}>
          <mesh position={[0, legBottom + length / 2, 0]} material={fabric} castShadow>
            <cylinderGeometry args={[rTop, rBottom, length, 24, 1, true]} />
          </mesh>
          {/* outer seam */}
          <mesh position={[side * ((rTop + rBottom) / 2 + 0.001), legBottom + length / 2, 0]} rotation={[0, 0, side * Math.atan2(rTop - rBottom, length)]} material={stitch}>
            <boxGeometry args={[0.002, length, 0.003]} />
          </mesh>
          {spec.cut === 'joggers' && (
            <mesh position={[0, legBottom + 0.018, 0]} material={trim}>
              <cylinderGeometry args={[rBottom + 0.002, rBottom - 0.004, 0.04, 20, 1, true]} />
            </mesh>
          )}
          {spec.cut !== 'joggers' && (
            <mesh position={[0, legBottom + 0.004, 0]} rotation={[Math.PI / 2, 0, 0]} material={trim}>
              <torusGeometry args={[rBottom, 0.003, 6, 24]} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

const staticMaterials = new Map<string, THREE.MeshStandardMaterial>();
function metalMaterial(color: string) {
  let material = staticMaterials.get(color);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.6 });
    staticMaterials.set(color, material);
  }
  return material;
}

/* ----------------------------------------------------------------- shoes */

function Shoes({ spec, rig }: { spec: ShoeSpec; rig: Rig }) {
  const upper = usePlain(spec.color, spec.cut === 'formal' || spec.cut === 'heels' ? 0.35 : 0.7);
  const soleColor = spec.cut === 'sneakers' ? '#F7F5F0' : spec.cut === 'formal' || spec.cut === 'heels' ? shade(spec.color, -0.4) : '#3A2E25';
  const sole = usePlain(soleColor, 0.8);
  const lace = usePlain(spec.cut === 'sneakers' ? mix(spec.color, '#ffffff', 0.7) : shade(spec.color, -0.2));
  const r = rig.legR * 0.7;

  return (
    <>
      {([1, -1] as const).map((side) => (
        <group key={side} position={[rig.legX * side, 0, 0.035]}>
          {spec.cut === 'sandals' ? (
            <>
              <mesh position={[0, 0.008, 0.01]} scale={[1, 0.25, 1]} material={sole}>
                <capsuleGeometry args={[r * 1.05, 0.13, 4, 14]} />
              </mesh>
              {[0.05, -0.01].map((z) => (
                <mesh key={z} position={[0, 0.03, z]} rotation={[0, Math.PI / 2, 0]} scale={[1, 0.9, 1]} material={upper}>
                  <torusGeometry args={[r * 0.9, 0.006, 6, 18, Math.PI]} />
                </mesh>
              ))}
            </>
          ) : (
            <>
              {/* sole */}
              <mesh position={[0, 0.012, 0.012]} rotation={[Math.PI / 2, 0, 0]} scale={[1.05, 1, 0.3]} material={sole} receiveShadow>
                <capsuleGeometry args={[r * 1.05, spec.cut === 'heels' ? 0.12 : 0.135, 4, 14]} />
              </mesh>
              {/* upper */}
              <mesh
                position={[0, spec.cut === 'heels' ? 0.04 : 0.038, spec.cut === 'heels' ? 0.02 : 0.016]}
                rotation={[Math.PI / 2 - (spec.cut === 'heels' ? 0.25 : 0.06), 0, 0]}
                scale={[1, 1, spec.cut === 'formal' || spec.cut === 'heels' ? 0.6 : 0.72]}
                material={upper}
                castShadow
              >
                <capsuleGeometry args={[r, spec.cut === 'formal' || spec.cut === 'heels' ? 0.125 : 0.11, 6, 16]} />
              </mesh>
              {spec.cut === 'heels' && (
                <mesh position={[0, 0.03, -0.055]} material={sole}>
                  <cylinderGeometry args={[0.008, 0.005, 0.06, 10]} />
                </mesh>
              )}
              {spec.cut === 'boots' && (
                <mesh position={[0, rig.ankleY + 0.04, -0.03]} material={upper} castShadow>
                  <cylinderGeometry args={[rig.legR * 0.82, rig.legR * 0.78, 0.15, 20]} />
                </mesh>
              )}
              {spec.cut === 'sneakers' &&
                [0, 1, 2].map((i) => (
                  <mesh key={i} position={[0, 0.062 - i * 0.004, 0.035 + i * 0.016]} rotation={[0.3, 0, 0]} material={lace}>
                    <boxGeometry args={[r * 1.1, 0.004, 0.004]} />
                  </mesh>
                ))}
            </>
          )}
        </group>
      ))}
    </>
  );
}

/* ----------------------------------------------------------- accessories */

function Accessory({ spec, rig, config, overJacket }: { spec: AccessorySpec; rig: Rig; config: AvatarConfig; overJacket: boolean }) {
  const color = spec.color;
  const solid = usePlain(color, 0.5);
  const metal = metalMaterial('#C9A227');
  const dark = usePlain('#1C1A18', 0.2);
  const f = headFrame(config, rig);
  const head = (children: React.ReactNode) => <group position={[0, rig.headY, 0]}>{children}</group>;

  switch (spec.cut) {
    case 'belt': {
      const y = rig.hipY + 0.085;
      const r = torsoHalfAt(rig, y) + (overJacket ? 0.03 : 0.019);
      return (
        <group position={[0, y, 0]}>
          <mesh scale={[1, 1, rig.depth]} material={solid}>
            <cylinderGeometry args={[r, r, 0.032, 48, 1, true]} />
          </mesh>
          <mesh position={[0, 0, r * rig.depth + 0.004]} material={metal}>
            <boxGeometry args={[0.042, 0.038, 0.006]} />
          </mesh>
        </group>
      );
    }
    case 'bag':
      return (
        <ArmGroup rig={rig} side={1}>
          <group position={[0, -rig.armLength - 0.13, 0.02]} rotation={[0, 0, -rig.armAngle]}>
            <mesh material={solid} castShadow>
              <boxGeometry args={[0.2, 0.17, 0.07]} />
            </mesh>
            <mesh position={[0, 0.1, 0]} material={solid}>
              <torusGeometry args={[0.055, 0.007, 6, 20, Math.PI]} />
            </mesh>
            <mesh position={[0, 0.03, 0.036]} material={metal}>
              <boxGeometry args={[0.03, 0.012, 0.004]} />
            </mesh>
          </group>
        </ArmGroup>
      );
    case 'watch':
      return (
        <ArmGroup rig={rig} side={-1}>
          <group position={[0, -rig.armLength + 0.02, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={solid}>
              <torusGeometry args={[rig.armR * 0.82, 0.007, 8, 24]} />
            </mesh>
            <mesh position={[0, 0, rig.armR * 0.85]} rotation={[Math.PI / 2, 0, 0]} material={metal}>
              <cylinderGeometry args={[0.016, 0.016, 0.008, 20]} />
            </mesh>
          </group>
        </ArmGroup>
      );
    case 'necklace':
      return (
        <group position={[0, rig.shoulderY + 0.03, 0.01]} rotation={[Math.PI / 2 - 0.35, 0, 0]}>
          <mesh scale={[1, rig.depth * 1.6, 1]} material={metal}>
            <torusGeometry args={[rig.neckR * 1.5, 0.003, 6, 40]} />
          </mesh>
          <mesh position={[0, rig.neckR * 1.5 * rig.depth * 1.6, 0]} material={metal}>
            <sphereGeometry args={[0.009, 12, 10]} />
          </mesh>
        </group>
      );
    case 'glasses':
    case 'sunglasses': {
      const z = f.front(f.eyeX, f.eyeY) + 0.016;
      const lensR = 0.034 * config.eyeSize;
      return head(
        <group position={[0, f.eyeY, 0]}>
          {([1, -1] as const).map((side) => (
            <group key={side} position={[side * f.eyeX, 0, z]} rotation={[0, side * 0.2, 0]}>
              <mesh material={solid}>
                <torusGeometry args={[lensR, 0.004, 8, 28]} />
              </mesh>
              {spec.cut === 'sunglasses' && (
                <mesh material={dark}>
                  <circleGeometry args={[lensR, 28]} />
                </mesh>
              )}
              {/* arm to the ear */}
              <mesh position={[side * (f.w - f.eyeX) * 0.5 + side * lensR * 0.3, 0.004, -z / 2]} rotation={[0, side * -0.25, 0]} material={solid}>
                <boxGeometry args={[0.004, 0.004, z]} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.006, z + 0.004]} rotation={[0, 0, Math.PI / 2]} material={solid}>
            <cylinderGeometry args={[0.003, 0.003, f.eyeX * 2 - lensR * 2, 8]} />
          </mesh>
        </group>,
      );
    }
    case 'hat':
      return head(
        <group position={[0, f.h * 0.62, -0.01]} rotation={[-0.08, 0, 0]}>
          <mesh material={solid} castShadow>
            <cylinderGeometry args={[f.w * 0.92, f.w * 1.05, f.h * 0.6, 32]} />
          </mesh>
          <mesh position={[0, -f.h * 0.28, 0]} material={solid} castShadow>
            <cylinderGeometry args={[f.w * 1.75, f.w * 1.75, 0.008, 40]} />
          </mesh>
          <mesh position={[0, -f.h * 0.2, 0]} material={dark}>
            <cylinderGeometry args={[f.w * 1.055, f.w * 1.055, 0.03, 32, 1, true]} />
          </mesh>
        </group>,
      );
    case 'cap':
      return head(
        <group rotation={[-0.25, 0, 0]}>
          <mesh scale={[f.w * 1.07, f.h * 1.04, f.d * 1.07]} material={solid} castShadow>
            <sphereGeometry args={[1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.48]} />
          </mesh>
          <mesh position={[0, f.h * 0.08, f.d * 1.05]} rotation={[0.12, 0, 0]} scale={[1, 0.08, 1]} material={solid} castShadow>
            <cylinderGeometry args={[f.w * 0.75, f.w * 0.75, 0.06, 32, 1, false, -Math.PI / 2, Math.PI]} />
          </mesh>
          <mesh position={[0, f.h * 1.03, 0]} material={solid}>
            <sphereGeometry args={[0.01, 10, 8]} />
          </mesh>
        </group>,
      );
    case 'beanie':
      return head(
        <group rotation={[-0.2, 0, 0]}>
          <mesh scale={[f.w * 1.1, f.h * 1.18, f.d * 1.1]} material={solid} castShadow>
            <sphereGeometry args={[1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          </mesh>
          <mesh position={[0, f.h * 0.02, 0]} scale={[1, 1, f.d / f.w]} material={solid}>
            <cylinderGeometry args={[f.w * 1.13, f.w * 1.13, 0.06, 32, 1, true]} />
          </mesh>
        </group>,
      );
    case 'headphones':
      return head(
        <>
          <mesh position={[0, 0, 0]} scale={[f.w * 1.1, f.h * 1.1, 1]} material={solid}>
            <torusGeometry args={[1, 0.012 / f.w, 8, 32, Math.PI]} />
          </mesh>
          {([1, -1] as const).map((side) => (
            <mesh key={side} position={[side * f.w * 1.08, -f.h * 0.05, 0]} rotation={[0, 0, Math.PI / 2]} material={solid}>
              <cylinderGeometry args={[0.04, 0.04, 0.03, 24]} />
            </mesh>
          ))}
        </>,
      );
    case 'earrings':
      return head(
        <>
          {([1, -1] as const).map((side) => (
            <mesh key={side} position={[side * f.w * 0.98, -f.h * 0.3, -f.d * 0.02]} material={metal}>
              <torusGeometry args={[0.009, 0.0022, 6, 16]} />
            </mesh>
          ))}
        </>,
      );
    case 'nose-ring':
      return head(
        <mesh position={[0.012, f.noseY - 0.008, f.front(0.012, f.noseY) + 0.012]} rotation={[0, Math.PI / 2, 0]} material={metal}>
          <torusGeometry args={[0.005, 0.0012, 6, 14]} />
        </mesh>,
      );
    case 'beauty-mark':
      return head(
        <mesh position={[f.w * 0.36, f.mouthY + 0.03, f.front(f.w * 0.36, f.mouthY + 0.03) + 0.001]}>
          <circleGeometry args={[0.0035, 10]} />
          <meshBasicMaterial color="#3B2A20" />
        </mesh>,
      );
    default:
      return null;
  }
}
