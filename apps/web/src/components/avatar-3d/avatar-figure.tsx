'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeVertices } from 'three-stdlib';
import type { AvatarConfig } from '@libas/shared';
import { mix, shade } from '@/lib/avatar/geometry';
import type { Rig } from './rig';

/*
 * The person: body, head, face, hair and facial hair, built from primitive
 * shapes and the avatar settings. Clothes are separate (garments.tsx) and
 * wrap around these same proportions.
 */

export interface HeadFrame {
  /** Half-width, half-height and half-depth of the head ellipsoid. */
  w: number;
  h: number;
  d: number;
  /** z of the face surface at (x, y), relative to the head centre. */
  front: (x: number, y: number) => number;
  eyeY: number;
  eyeX: number;
  noseY: number;
  mouthY: number;
}

const FACE_SHAPE: Record<AvatarConfig['faceShape'], [number, number]> = {
  oval: [0.95, 1.06],
  round: [1.02, 1.0],
  square: [1.0, 1.02],
  heart: [0.97, 1.05],
  long: [0.9, 1.13],
  diamond: [0.94, 1.08],
};

export function headFrame(config: AvatarConfig, rig: Rig): HeadFrame {
  const [sw, sl] = FACE_SHAPE[config.faceShape];
  const w = rig.headR * sw * config.faceWidth;
  const h = rig.headR * 1.06 * sl * config.faceLength;
  const d = rig.headR * 0.98;
  const front = (x: number, y: number) => d * Math.sqrt(Math.max(0.02, 1 - (x / w) ** 2 - (y / h) ** 2));
  return {
    w,
    h,
    d,
    front,
    eyeY: h * 0.02 * config.forehead,
    eyeX: w * 0.38 * config.eyeSpacing,
    noseY: -h * 0.22,
    mouthY: -h * 0.46,
  };
}

function useSkin(config: AvatarConfig) {
  return useMemo(
    () => new THREE.MeshStandardMaterial({ color: config.skinTone, roughness: 0.62, metalness: 0 }),
    [config.skinTone],
  );
}

export function AvatarFigure({ config, rig, hideHairTop }: { config: AvatarConfig; rig: Rig; hideHairTop: boolean }) {
  const skin = useSkin(config);
  const torso = useMemo(() => new THREE.LatheGeometry(rig.torsoProfile, 48), [rig]);

  return (
    <group>
      {/* torso */}
      <mesh geometry={torso} material={skin} scale={[1, 1, rig.depth]} castShadow />
      {/* neck */}
      <mesh position={[0, (rig.shoulderY + rig.neckTopY) / 2 + 0.01, 0]} material={skin} castShadow>
        <cylinderGeometry args={[rig.neckR * 0.95, rig.neckR * 1.1, rig.neckTopY - rig.shoulderY + 0.06, 20]} />
      </mesh>
      <Arms rig={rig} material={skin} />
      <Legs rig={rig} material={skin} />
      <Head config={config} rig={rig} skin={skin} hideHairTop={hideHairTop} />
    </group>
  );
}

/** Each arm is a group at the shoulder joint; children hang down along -y. */
export function ArmGroup({ rig, side, children }: { rig: Rig; side: 1 | -1; children: React.ReactNode }) {
  return (
    <group position={[rig.shoulderJoint.x * side, rig.shoulderJoint.y, 0]} rotation={[0, 0, rig.armAngle * side]}>
      {children}
    </group>
  );
}

function Arms({ rig, material }: { rig: Rig; material: THREE.Material }) {
  const len = rig.armLength;
  return (
    <>
      {([1, -1] as const).map((side) => (
        <ArmGroup key={side} rig={rig} side={side}>
          <mesh material={material} castShadow>
            <sphereGeometry args={[rig.armR * 1.05, 20, 16]} />
          </mesh>
          <mesh position={[0, -len / 2, 0]} material={material} castShadow>
            <cylinderGeometry args={[rig.armR, rig.armR * 0.78, len, 20]} />
          </mesh>
          {/* hand */}
          <mesh position={[0, -len - rig.armR * 0.9, 0.004]} scale={[0.85, 1.25, 0.6]} material={material} castShadow>
            <sphereGeometry args={[rig.armR * 1.15, 20, 16]} />
          </mesh>
          <mesh position={[side * -rig.armR * 0.7, -len - rig.armR * 0.3, rig.armR * 0.3]} rotation={[0, 0, side * 0.5]} material={material}>
            <capsuleGeometry args={[rig.armR * 0.32, rig.armR * 0.7, 4, 10]} />
          </mesh>
        </ArmGroup>
      ))}
    </>
  );
}

function Legs({ rig, material }: { rig: Rig; material: THREE.Material }) {
  const top = rig.crotchY + 0.03;
  const length = top - rig.ankleY;
  return (
    <>
      {([1, -1] as const).map((side) => (
        <group key={side} position={[rig.legX * side, 0, 0]}>
          <mesh position={[0, rig.ankleY + length / 2, 0]} material={material} castShadow>
            <cylinderGeometry args={[rig.legR * 1.12, rig.legR * 0.62, length, 20]} />
          </mesh>
          {/* bare foot, normally hidden by shoes */}
          <mesh position={[0, rig.ankleY * 0.45, 0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.55]} material={material}>
            <capsuleGeometry args={[rig.legR * 0.62, 0.11, 4, 12]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ head */

function Head({
  config,
  rig,
  skin,
  hideHairTop,
}: {
  config: AvatarConfig;
  rig: Rig;
  skin: THREE.MeshStandardMaterial;
  hideHairTop: boolean;
}) {
  const f = headFrame(config, rig);
  const jaw = { soft: 0.8, defined: 0.84, wide: 0.94 }[config.jawline];
  const chinScale = config.faceShape === 'heart' || config.chin === 'pointed' ? 0.75 : config.faceShape === 'square' || config.chin === 'square' ? 1.05 : 0.9;

  return (
    <group position={[0, rig.headY, 0]}>
      <mesh scale={[f.w, f.h, f.d]} material={skin} castShadow>
        <sphereGeometry args={[1, 48, 40]} />
      </mesh>
      {/* lower face / jaw */}
      <mesh position={[0, -f.h * 0.42, f.d * 0.06]} scale={[f.w * jaw, f.h * 0.55, f.d * 0.9]} material={skin}>
        <sphereGeometry args={[1, 36, 28]} />
      </mesh>
      {/* chin */}
      <mesh position={[0, -f.h * 0.86, f.d * 0.42]} scale={[f.w * 0.3 * chinScale, f.h * 0.16, f.d * 0.3]} material={skin}>
        <sphereGeometry args={[1, 20, 16]} />
      </mesh>
      {config.chin === 'cleft' && (
        <mesh position={[0, -f.h * 0.88, f.d * 0.7]} material={new THREE.MeshBasicMaterial({ color: shade(config.skinTone, -0.25) })}>
          <capsuleGeometry args={[0.0018, 0.012, 2, 6]} />
        </mesh>
      )}
      <Ears f={f} skin={skin} />
      <Eyes config={config} f={f} />
      <Brows config={config} f={f} />
      <Nose config={config} f={f} skin={skin} />
      <Mouth config={config} f={f} />
      <Cheeks config={config} f={f} />
      <FacialHair config={config} f={f} />
      <Hair config={config} f={f} hideTop={hideHairTop} />
    </group>
  );
}

function Ears({ f, skin }: { f: HeadFrame; skin: THREE.Material }) {
  return (
    <>
      {([1, -1] as const).map((side) => (
        <mesh key={side} position={[side * f.w * 0.97, -f.h * 0.06, -f.d * 0.05]} scale={[0.35, 1, 0.6]} material={skin}>
          <sphereGeometry args={[f.w * 0.2, 16, 12]} />
        </mesh>
      ))}
    </>
  );
}

const EYE_SHAPE: Record<AvatarConfig['eyeShape'], { sy: number; tilt: number; lid: number }> = {
  almond: { sy: 0.78, tilt: 0, lid: 0 },
  round: { sy: 1, tilt: 0, lid: 0 },
  hooded: { sy: 0.8, tilt: 0, lid: 0.42 },
  monolid: { sy: 0.6, tilt: 0, lid: 0.3 },
  upturned: { sy: 0.78, tilt: 0.18, lid: 0 },
  downturned: { sy: 0.78, tilt: -0.18, lid: 0 },
};

function Eyes({ config, f }: { config: AvatarConfig; f: HeadFrame }) {
  const shape = EYE_SHAPE[config.eyeShape];
  const r = 0.026 * config.eyeSize;
  const white = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FBF8F3', roughness: 0.3 }), []);
  const iris = useMemo(() => new THREE.MeshStandardMaterial({ color: config.eyeColor, roughness: 0.25 }), [config.eyeColor]);
  const dark = useMemo(() => new THREE.MeshBasicMaterial({ color: '#16110D' }), []);
  const lidMat = useMemo(() => new THREE.MeshStandardMaterial({ color: shade(config.skinTone, -0.08), roughness: 0.6 }), [config.skinTone]);
  const liner = config.eyeDetails === 'eyeliner' || config.eyelashes === 'long';

  return (
    <>
      {([1, -1] as const).map((side) => {
        const x = side * f.eyeX;
        const z = f.front(x, f.eyeY) - r * 0.35;
        return (
          <group key={side} position={[x, f.eyeY, z]} rotation={[0, side * 0.32, side * shape.tilt]}>
            <mesh scale={[1.2, shape.sy, 0.55]} material={white}>
              <sphereGeometry args={[r, 24, 18]} />
            </mesh>
            <mesh position={[0, -r * 0.05, r * 0.5]} material={iris}>
              <circleGeometry args={[r * 0.62 * Math.min(1, shape.sy + 0.15), 24]} />
            </mesh>
            <mesh position={[0, -r * 0.05, r * 0.505]} material={dark}>
              <circleGeometry args={[r * 0.3, 20]} />
            </mesh>
            <mesh position={[r * 0.22, r * 0.2, r * 0.51]} material={white}>
              <circleGeometry args={[r * 0.12, 12]} />
            </mesh>
            {shape.lid > 0 && (
              <mesh position={[0, r * shape.sy * (1 - shape.lid) * 0.9, r * 0.05]} scale={[1.25, shape.lid, 0.62]} material={lidMat}>
                <sphereGeometry args={[r, 20, 12]} />
              </mesh>
            )}
            {(liner || config.eyelashes === 'natural') && (
              <mesh position={[0, r * shape.sy * 0.05, r * 0.32]} rotation={[0, 0, Math.PI * 0.05]} material={dark}>
                <torusGeometry args={[r * 1.12, liner ? r * 0.1 : r * 0.06, 6, 24, Math.PI * 0.9]} />
              </mesh>
            )}
            {config.eyeDetails === 'bags' && (
              <mesh position={[0, -r * shape.sy * 0.2, r * 0.2]} rotation={[0, 0, Math.PI * 1.1]} material={lidMat}>
                <torusGeometry args={[r * 0.9, r * 0.08, 6, 20, Math.PI * 0.8]} />
              </mesh>
            )}
          </group>
        );
      })}
    </>
  );
}

const BROW: Record<AvatarConfig['eyebrows'], { t: number; arch: number; tilt: number }> = {
  natural: { t: 0.006, arch: 0.15, tilt: 0.05 },
  thick: { t: 0.0095, arch: 0.1, tilt: 0.04 },
  thin: { t: 0.0038, arch: 0.18, tilt: 0.06 },
  arched: { t: 0.006, arch: 0.38, tilt: 0.08 },
  straight: { t: 0.0065, arch: 0, tilt: 0 },
  bushy: { t: 0.012, arch: 0.08, tilt: 0.03 },
};

function Brows({ config, f }: { config: AvatarConfig; f: HeadFrame }) {
  const b = BROW[config.eyebrows];
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.8 }), [config.hairColor]);
  const y = f.eyeY + 0.045 * config.eyeSize;
  const arc = Math.PI * (0.35 + b.arch * 0.5);
  return (
    <>
      {([1, -1] as const).map((side) => {
        const x = side * f.eyeX;
        return (
          <mesh
            key={side}
            position={[x, y - 0.024, f.front(x, y) + 0.002]}
            // Torus arcs start at +x: turn the arc so its middle is on top.
            rotation={[0, side * 0.32, Math.PI / 2 - arc / 2 + side * -b.tilt]}
            material={material}
          >
            <torusGeometry args={[0.03, b.t, 6, 18, arc]} />
          </mesh>
        );
      })}
    </>
  );
}

function Nose({ config, f, skin }: { config: AvatarConfig; f: HeadFrame; skin: THREE.Material }) {
  const s = config.noseSize;
  const w = config.noseWidth;
  const z = f.front(0, f.noseY);
  const tip: Record<AvatarConfig['noseShape'], [number, number, number]> = {
    button: [0.85, 0.8, 0.9],
    straight: [0.9, 1, 1.05],
    wide: [1.25, 0.9, 0.95],
    pointed: [0.8, 1, 1.3],
    round: [1.1, 1.05, 1],
    aquiline: [0.9, 1.1, 1.2],
  };
  const [sx, sy, sz] = tip[config.noseShape];
  const shadow = useMemo(() => new THREE.MeshBasicMaterial({ color: shade(config.skinTone, -0.32) }), [config.skinTone]);
  return (
    <group position={[0, f.noseY, z - 0.004]}>
      {/* bridge */}
      <mesh position={[0, 0.03 * s, -0.008]} scale={[0.55 * w, 1.6, 0.75 * sz]} material={skin}>
        <sphereGeometry args={[0.014 * s, 14, 12]} />
      </mesh>
      {config.noseShape === 'aquiline' && (
        <mesh position={[0, 0.03 * s, 0.002]} scale={[0.5, 0.9, 0.7]} material={skin}>
          <sphereGeometry args={[0.012 * s, 12, 10]} />
        </mesh>
      )}
      <mesh position={[0, 0, 0.006 * sz]} scale={[sx * w, sy, sz]} material={skin} castShadow>
        <sphereGeometry args={[0.02 * s, 18, 14]} />
      </mesh>
      {([1, -1] as const).map((side) => (
        <mesh key={side} position={[side * 0.012 * w * s, -0.012 * s, 0.012]} scale={[1.3, 0.7, 0.4]} material={shadow}>
          <sphereGeometry args={[0.0048 * s, 10, 8]} />
        </mesh>
      ))}
    </group>
  );
}

function Mouth({ config, f }: { config: AvatarConfig; f: HeadFrame }) {
  const lip = useMemo(() => new THREE.MeshStandardMaterial({ color: config.lipColor, roughness: 0.45 }), [config.lipColor]);
  const dark = useMemo(() => new THREE.MeshBasicMaterial({ color: '#4A1F1C' }), []);
  const teeth = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFFDF8', roughness: 0.3 }), []);
  const s = config.lipSize;
  const z = f.front(0, f.mouthY) + 0.003;
  // Facial hair sits on the face; keep the lips in front of it.
  const lift = config.facialHair === 'none' || config.facialHair === 'sideburns' ? 0 : 0.012;

  const body = (() => {
    switch (config.mouthShape) {
      case 'grin':
        return (
          <>
            <mesh position={[0, -0.006, -0.002]} scale={[1, 0.55, 0.3]} material={dark}>
              <sphereGeometry args={[0.04 * s, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            </mesh>
            <mesh position={[0, -0.008, 0.004]} scale={[0.82, 0.3, 0.2]} material={teeth}>
              <sphereGeometry args={[0.04 * s, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI]} material={lip}>
              <torusGeometry args={[0.04 * s, 0.0055 * s, 8, 28, Math.PI]} />
            </mesh>
          </>
        );
      case 'neutral':
        return (
          <mesh rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.6]} material={lip}>
            <capsuleGeometry args={[0.006 * s, 0.045 * s, 4, 10]} />
          </mesh>
        );
      case 'smirk':
        return (
          <mesh position={[0, 0.01, 0]} rotation={[0, 0, Math.PI * 1.15 + 0.15]} material={lip}>
            <torusGeometry args={[0.032 * s, 0.006 * s, 8, 24, Math.PI * 0.7]} />
          </mesh>
        );
      case 'open':
        return (
          <>
            <mesh scale={[1, 0.8, 0.3]} material={dark}>
              <sphereGeometry args={[0.022 * s, 18, 14]} />
            </mesh>
            <mesh scale={[1, 0.8, 1]} material={lip}>
              <torusGeometry args={[0.022 * s, 0.0055 * s, 8, 28]} />
            </mesh>
          </>
        );
      case 'pout':
        return (
          <>
            <mesh position={[0, 0.006, 0]} scale={[1.4, 0.55, 0.7]} material={lip}>
              <sphereGeometry args={[0.016 * s, 16, 12]} />
            </mesh>
            <mesh position={[0, -0.008, 0]} scale={[1.3, 0.65, 0.8]} material={lip}>
              <sphereGeometry args={[0.017 * s, 16, 12]} />
            </mesh>
          </>
        );
      case 'smile':
      default:
        return (
          <mesh position={[0, 0.012, 0]} rotation={[0, 0, Math.PI * 1.12]} material={lip}>
            <torusGeometry args={[0.036 * s, 0.0065 * s, 8, 28, Math.PI * 0.76]} />
          </mesh>
        );
    }
  })();

  return <group position={[0, f.mouthY, z + lift]}>{body}</group>;
}

function Cheeks({ config, f }: { config: AvatarConfig; f: HeadFrame }) {
  const y = f.noseY - 0.012;
  const x = f.w * 0.55;
  const z = (side: number) => f.front(side * x, y) + 0.001;
  switch (config.cheeks) {
    case 'blush':
    case 'contoured': {
      const color = config.cheeks === 'blush' ? '#E8838B' : shade(config.skinTone, -0.3);
      return (
        <>
          {([1, -1] as const).map((side) => (
            <mesh key={side} position={[side * x, y, z(side)]} rotation={[0, side * 0.55, 0]}>
              <circleGeometry args={[0.026, 24]} />
              <meshBasicMaterial color={color} transparent opacity={0.32} depthWrite={false} />
            </mesh>
          ))}
        </>
      );
    }
    case 'freckles':
      return (
        <>
          {([1, -1] as const).flatMap((side) =>
            [
              [0, 0],
              [0.012, 0.008],
              [-0.012, 0.006],
              [0.006, -0.01],
              [-0.008, -0.008],
            ].map(([dx, dy], i) => (
              <mesh key={`${side}${i}`} position={[side * (x - 0.01) + dx, y + dy + 0.01, f.front(side * x, y) + 0.002]}>
                <circleGeometry args={[0.0028, 8]} />
                <meshBasicMaterial color={shade(config.skinTone, -0.35)} />
              </mesh>
            )),
          )}
        </>
      );
    case 'dimples':
      return (
        <>
          {([1, -1] as const).map((side) => (
            <mesh key={side} position={[side * 0.048, f.mouthY + 0.004, f.front(side * 0.048, f.mouthY) + 0.002]}>
              <circleGeometry args={[0.004, 10]} />
              <meshBasicMaterial color={shade(config.skinTone, -0.25)} />
            </mesh>
          ))}
        </>
      );
    default:
      return null;
  }
}

/* ----------------------------------------------------------- facial hair */

function FacialHair({ config, f }: { config: AvatarConfig; f: HeadFrame }) {
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: config.facialHairColor,
        roughness: 0.95,
        transparent: config.facialHair === 'stubble',
        opacity: config.facialHair === 'stubble' ? 0.42 : 1,
      }),
    [config.facialHairColor, config.facialHair],
  );
  const mustache = (curl = false) => (
    <group position={[0, f.noseY - 0.036, f.front(0, f.noseY - 0.036) + 0.004]}>
      {([1, -1] as const).map((side) => (
        <mesh key={side} position={[side * 0.02, 0, 0]} rotation={[0, side * 0.3, side * -0.25]} scale={[1, 0.5, 0.55]} material={material}>
          <capsuleGeometry args={[0.009, 0.026, 4, 10]} />
        </mesh>
      ))}
      {curl &&
        ([1, -1] as const).map((side) => (
          <mesh key={`c${side}`} position={[side * 0.05, 0.008, -0.01]} rotation={[0, side * 0.5, side * 0.4]} material={material}>
            <torusGeometry args={[0.01, 0.0035, 6, 14, Math.PI * 1.3]} />
          </mesh>
        ))}
    </group>
  );
  // A shell over the lower face: the sphere is sliced to the front-lower part.
  const beard = (scale: number, thetaStart: number, extraChin = 0) => (
    <group>
      <mesh scale={[f.w * scale, f.h * scale, f.d * scale]} material={material}>
        <sphereGeometry args={[1, 40, 24, -0.15, Math.PI + 0.3, thetaStart, Math.PI - thetaStart]} />
      </mesh>
      <mesh position={[0, -f.h * 0.42, f.d * 0.06]} scale={[f.w * 0.84 * scale, f.h * 0.56 * scale + extraChin, f.d * 0.93 * scale]} material={material}>
        <sphereGeometry args={[1, 32, 20, -0.15, Math.PI + 0.3, Math.PI * 0.45, Math.PI * 0.55]} />
      </mesh>
    </group>
  );

  switch (config.facialHair) {
    case 'stubble':
      return beard(1.01, Math.PI * 0.6);
    case 'short-beard':
      return (
        <>
          {beard(1.026, Math.PI * 0.62)}
          {mustache()}
        </>
      );
    case 'full-beard':
      return (
        <>
          {beard(1.05, Math.PI * 0.58, f.h * 0.1)}
          {mustache()}
        </>
      );
    case 'goatee':
      return (
        <>
          <mesh position={[0, -f.h * 0.82, f.d * 0.5]} scale={[f.w * 0.3, f.h * 0.2, f.d * 0.33]} material={material}>
            <sphereGeometry args={[1, 20, 16]} />
          </mesh>
          {mustache()}
        </>
      );
    case 'mustache':
      return mustache();
    case 'handlebar':
      return mustache(true);
    case 'chin-strap':
      return (
        <mesh scale={[f.w * 1.03, f.h * 1.03, f.d * 1.03]} material={material}>
          <sphereGeometry args={[1, 40, 20, -0.15, Math.PI + 0.3, Math.PI * 0.8, Math.PI * 0.2]} />
        </mesh>
      );
    case 'sideburns':
      return (
        <>
          {([1, -1] as const).map((side) => (
            <mesh key={side} position={[side * f.w * 0.9, -f.h * 0.1, f.d * 0.12]} scale={[0.4, 1, 0.6]} material={material}>
              <capsuleGeometry args={[0.018, 0.06, 4, 10]} />
            </mesh>
          ))}
        </>
      );
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ hair */

function curlyBall(radius: number, detail: number, bump: number, seed: number) {
  // Merge the icosahedron's duplicated vertices so the curls shade smoothly.
  const base = new THREE.IcosahedronGeometry(radius, detail);
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  const geometry = mergeVertices(base);
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 61 + seed) * Math.sin(v.y * 57 + seed * 2) * Math.sin(v.z * 53 + seed * 3);
    v.multiplyScalar(1 + n * bump);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function Hair({ config, f, hideTop }: { config: AvatarConfig; f: HeadFrame; hideTop: boolean }) {
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.78, side: THREE.DoubleSide }),
    [config.hairColor],
  );
  const afro = useMemo(() => curlyBall(1, 4, 0.06, 1.3), []);
  const curls = useMemo(() => curlyBall(1, 3, 0.08, 2.1), []);
  const style = config.hairStyle;

  // Cap over the top of the head; hairline tipped back so the forehead shows.
  const cap = (scale: number, theta: number, tilt = -0.32) => (
    <mesh rotation={[tilt, 0, 0]} scale={[f.w * scale, f.h * scale, f.d * scale]} material={material} castShadow>
      <sphereGeometry args={[1, 40, 24, 0, Math.PI * 2, 0, theta]} />
    </mesh>
  );
  // Hair falling behind the shoulders: an open cylinder around the back.
  const curtain = (length: number, flare: number, open = 0.42) => (
    <mesh position={[0, -length / 2 + f.h * 0.2, -f.d * 0.08]} material={material} castShadow>
      <cylinderGeometry
        args={[f.w * 1.06, f.w * (1.06 + flare), length, 40, 1, true, Math.PI * open, Math.PI * 2 * (1 - open)]}
      />
    </mesh>
  );

  if (style === 'bald') return null;

  const top = (() => {
    if (hideTop) return cap(1.02, Math.PI * 0.42);
    switch (style) {
      case 'buzz':
        return cap(1.012, Math.PI * 0.44, -0.25);
      case 'crew':
        return cap(1.035, Math.PI * 0.46);
      case 'short':
        return cap(1.06, Math.PI * 0.5);
      case 'side-part':
        return (
          <>
            {cap(1.06, Math.PI * 0.5)}
            <mesh position={[f.w * 0.3, f.h * 0.78, f.d * 0.32]} rotation={[0.3, 0, -0.35]} scale={[f.w * 0.65, f.h * 0.22, f.d * 0.5]} material={material}>
              <sphereGeometry args={[1, 24, 16]} />
            </mesh>
          </>
        );
      case 'quiff':
        return (
          <>
            {cap(1.05, Math.PI * 0.48)}
            <mesh position={[0, f.h * 0.9, f.d * 0.42]} rotation={[0.5, 0, 0]} scale={[f.w * 0.7, f.h * 0.32, f.d * 0.48]} material={material}>
              <sphereGeometry args={[1, 24, 16]} />
            </mesh>
          </>
        );
      case 'curly-short':
        return (
          <mesh position={[0, f.h * 0.22, -f.d * 0.18]} scale={[f.w * 1.09, f.h * 0.95, f.d * 1.05]} material={material} geometry={curls} castShadow />
        );
      case 'wavy':
        return cap(1.08, Math.PI * 0.56, -0.28);
      case 'mohawk':
        return (
          <>
            {cap(1.008, Math.PI * 0.4, -0.25)}
            {[0, 1, 2, 3, 4].map((i) => {
              const a = -0.5 + i * 0.32;
              return (
                <mesh key={i} position={[0, Math.cos(a) * f.h * 1.05, Math.sin(a) * f.d * 1.05]} rotation={[a, 0, 0]} scale={[0.35, 1, 0.8]} material={material}>
                  <coneGeometry args={[0.03, 0.09, 12]} />
                </mesh>
              );
            })}
          </>
        );
      case 'afro':
        return <mesh position={[0, f.h * 0.34, -f.d * 0.42]} scale={[f.w * 1.55, f.h * 1.35, f.d * 1.28]} geometry={afro} material={material} castShadow />;
      default:
        return cap(1.07, Math.PI * 0.52);
    }
  })();

  const back = (() => {
    switch (style) {
      case 'bob':
        return curtain(f.h * 1.15, 0.12, 0.36);
      case 'long-straight':
        return curtain(f.h * 2.7, 0.18);
      case 'long-wavy':
        return curtain(f.h * 2.5, 0.34);
      case 'curly-long':
        return (
          <mesh position={[0, -f.h * 0.55, -f.d * 0.32]} scale={[f.w * 1.45, f.h * 1.75, f.d * 0.95]} geometry={curls} material={material} castShadow />
        );
      case 'ponytail':
        return (
          <mesh position={[0, f.h * 0.05, -f.d * 1.12]} rotation={[0.35, 0, 0]} material={material} castShadow>
            <capsuleGeometry args={[0.035, 0.22, 6, 16]} />
          </mesh>
        );
      case 'bun':
        return (
          <mesh position={[0, f.h * 0.9, -f.d * 0.55]} material={material} castShadow>
            <sphereGeometry args={[0.065, 24, 18]} />
          </mesh>
        );
      case 'braids':
        return (
          <>
            {([1, -1] as const).map((side) =>
              Array.from({ length: 9 }, (_, i) => (
                <mesh
                  key={`${side}${i}`}
                  position={[side * f.w * (0.92 + i * 0.012), -f.h * (0.25 + i * 0.22), -f.d * 0.1 + i * 0.004]}
                  scale={[1, 1.25, 1]}
                  material={material}
                >
                  <sphereGeometry args={[0.022 - i * 0.0008, 14, 10]} />
                </mesh>
              )),
            )}
          </>
        );
      default:
        return null;
    }
  })();

  return (
    <group>
      {top}
      {back}
    </group>
  );
}

/** Lighter/darker variant of a colour for small details (piping, soles…). */
export const tint = (hex: string, amount: number) => (amount >= 0 ? mix(hex, '#ffffff', amount) : shade(hex, amount));
