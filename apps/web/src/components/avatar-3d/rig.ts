import * as THREE from 'three';
import type { AvatarConfig } from '@libas/shared';

/*
 * Proportions of the 3D avatar, derived from the same settings as the 2D
 * avatar (body type, shoulder width, leg length…). Every garment is built from
 * these numbers so clothes always fit the body they are put on.
 * Units are metres-ish; feet stand on y = 0 and the avatar faces +z.
 */

const BODY: Record<AvatarConfig['bodyType'], { sh: number; waist: number; hip: number; arm: number; leg: number; bust: number; depth: number }> = {
  slim: { sh: 0.172, waist: 0.112, hip: 0.13, arm: 0.036, leg: 0.054, bust: 0, depth: 0.58 },
  average: { sh: 0.19, waist: 0.134, hip: 0.146, arm: 0.041, leg: 0.06, bust: 0.004, depth: 0.62 },
  athletic: { sh: 0.214, waist: 0.134, hip: 0.146, arm: 0.047, leg: 0.064, bust: 0.002, depth: 0.62 },
  curvy: { sh: 0.18, waist: 0.122, hip: 0.182, arm: 0.041, leg: 0.067, bust: 0.016, depth: 0.64 },
  plus: { sh: 0.21, waist: 0.19, hip: 0.2, arm: 0.054, leg: 0.078, bust: 0.012, depth: 0.72 },
};

export interface Rig {
  ankleY: number;
  kneeY: number;
  hipY: number;
  crotchY: number;
  waistY: number;
  chestY: number;
  shoulderY: number;
  neckTopY: number;
  headY: number;
  headR: number;
  shoulderHalf: number;
  waistHalf: number;
  hipHalf: number;
  bust: number;
  depth: number;
  armR: number;
  legR: number;
  neckR: number;
  /** x of each leg's centre line. */
  legX: number;
  /** Shoulder joint (right side; mirror x for the left). */
  shoulderJoint: THREE.Vector3;
  /** How far the arms angle out from the body, in radians. */
  armAngle: number;
  armLength: number;
  legLength: number;
  /** Half-width of the torso along its height, as 2D points (x = half-width, y = height). */
  torsoProfile: THREE.Vector2[];
}

export function buildRig(config: AvatarConfig): Rig {
  const b = BODY[config.bodyType];
  const ankleY = 0.075;
  const legLength = 0.72 * config.legLength;
  const hipY = ankleY + legLength;
  const crotchY = hipY - 0.07;
  const waistY = hipY + 0.19;
  const chestY = hipY + 0.36;
  const shoulderY = hipY + 0.49;
  const neckR = 0.052 + (b.arm - 0.04) * 0.4;
  const neckTopY = shoulderY + 0.085;
  const headR = 0.168;
  const headY = neckTopY + headR * 0.82;

  const shoulderHalf = b.sh * config.shoulderWidth;
  const armR = b.arm;
  const legR = b.leg;
  const hipHalf = b.hip;
  const legX = Math.max(hipHalf * 0.5, legR + 0.012);

  const shoulderJoint = new THREE.Vector3(shoulderHalf - armR * 0.7, shoulderY - armR * 0.9, 0);
  const armLength = 0.56;
  // Angle the arms just enough to clear the hips.
  const clearance = hipHalf + armR * 1.25 - shoulderJoint.x;
  const armAngle = Math.max(0.09, Math.atan2(clearance, armLength * 0.78));

  const chestHalf = Math.max(shoulderHalf * 0.84, b.waist + 0.02) + b.bust;
  const profile = [
    new THREE.Vector2(0.001, crotchY - 0.012),
    new THREE.Vector2(hipHalf * 0.72, crotchY),
    new THREE.Vector2(hipHalf, hipY),
    new THREE.Vector2((hipHalf + b.waist) / 2, hipY + 0.1),
    new THREE.Vector2(b.waist, waistY),
    new THREE.Vector2(chestHalf, chestY),
    new THREE.Vector2(shoulderHalf * 0.97, shoulderY - 0.035),
    new THREE.Vector2(shoulderHalf * 0.7, shoulderY + 0.012),
    new THREE.Vector2(neckR * 1.25, shoulderY + 0.035),
    new THREE.Vector2(neckR, shoulderY + 0.05),
  ];
  const torsoProfile = new THREE.SplineCurve(profile).getPoints(48);

  return {
    ankleY,
    kneeY: ankleY + legLength * 0.48,
    hipY,
    crotchY,
    waistY,
    chestY,
    shoulderY,
    neckTopY,
    headY,
    headR,
    shoulderHalf,
    waistHalf: b.waist,
    hipHalf,
    bust: b.bust,
    depth: b.depth,
    armR,
    legR,
    neckR,
    legX,
    shoulderJoint,
    armAngle,
    armLength,
    legLength,
    torsoProfile,
  };
}

/**
 * A slice of the torso profile between two heights, pushed outwards by
 * `offset` — the shape of a garment worn over that part of the body.
 */
export function garmentProfile(rig: Rig, fromY: number, toY: number, offset: number, flare = 0) {
  const points = rig.torsoProfile.filter((p) => p.y >= fromY && p.y <= toY);
  const span = Math.max(toY - fromY, 0.001);
  return points.map((p) => new THREE.Vector2(p.x + offset + flare * ((toY - p.y) / span), p.y));
}

/** Half-width of the torso at a height (for placing belts, pockets…). */
export function torsoHalfAt(rig: Rig, y: number) {
  const points = rig.torsoProfile;
  for (let i = 1; i < points.length; i++) {
    if (points[i].y >= y) {
      const a = points[i - 1];
      const b = points[i];
      const t = (y - a.y) / Math.max(b.y - a.y, 1e-6);
      return a.x + (b.x - a.x) * t;
    }
  }
  return points[points.length - 1].x;
}
