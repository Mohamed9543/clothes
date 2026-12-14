'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Minus,
  Pause,
  Plus,
  RotateCcw,
  Rotate3d,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { AvatarConfig } from '@libas/shared';
import type { Outfit } from '@/lib/avatar/try-on';
import { cn } from '@/lib/cn';
import { AvatarFigure } from './avatar-figure';
import { Garments } from './garments';
import { buildRig, type Rig } from './rig';

export type Framing = 'full' | 'bust';

type Command =
  | { kind: 'rotate'; azimuth: number; polar: number }
  | { kind: 'zoom'; factor: number }
  | { kind: 'reset' };

interface Goal {
  azimuth: number;
  polar: number;
  distance: number;
  target: THREE.Vector3;
}

const FRONT_POLAR = Math.PI * 0.47;
const MIN_POLAR = 0.02;
const MAX_POLAR = Math.PI - 0.02;

function frameFor(framing: Framing, rig: Rig, height: number) {
  return framing === 'bust'
    ? { target: new THREE.Vector3(0, (rig.headY - 0.08) * height, 0), distance: 1.25 }
    : { target: new THREE.Vector3(0, 0.86 * height, 0), distance: 4.3 };
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Moves the camera smoothly to where a button or framing change asked. */
function Director({
  command,
  framing,
  rig,
  height,
  controls,
}: {
  command: { value: Command; nonce: number } | null;
  framing: Framing;
  rig: Rig;
  height: number;
  controls: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();
  const goal = useRef<Goal | null>(null);

  // Stop any animation as soon as the person grabs the avatar.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const stop = () => {
      goal.current = null;
    };
    c.addEventListener('start', stop);
    return () => c.removeEventListener('start', stop);
  }, [controls]);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const frame = frameFor(framing, rig, height);
    goal.current = {
      azimuth: c.getAzimuthalAngle(),
      polar: c.getPolarAngle(),
      distance: frame.distance,
      target: frame.target,
    };
  }, [framing, rig, height, controls]);

  useEffect(() => {
    const c = controls.current;
    if (!c || !command) return;
    const current: Goal = goal.current ?? {
      azimuth: c.getAzimuthalAngle(),
      polar: c.getPolarAngle(),
      distance: camera.position.distanceTo(c.target),
      target: c.target.clone(),
    };
    const cmd = command.value;
    if (cmd.kind === 'rotate') {
      goal.current = {
        ...current,
        azimuth: current.azimuth + cmd.azimuth,
        polar: THREE.MathUtils.clamp(current.polar + cmd.polar, MIN_POLAR, MAX_POLAR),
      };
    } else if (cmd.kind === 'zoom') {
      goal.current = { ...current, distance: THREE.MathUtils.clamp(current.distance * cmd.factor, c.minDistance, c.maxDistance) };
    } else {
      const frame = frameFor(framing, rig, height);
      goal.current = { azimuth: 0, polar: FRONT_POLAR, distance: frame.distance, target: frame.target };
    }
    // Only a new command (nonce) should start a move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command?.nonce]);

  useFrame((_, delta) => {
    const c = controls.current;
    const g = goal.current;
    if (!c || !g) return;
    const k = 1 - Math.exp(-delta * 7);
    const offset = camera.position.clone().sub(c.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    const dAz = wrapAngle(g.azimuth - spherical.theta);
    const dPol = g.polar - spherical.phi;
    const dDist = g.distance - spherical.radius;
    spherical.theta += dAz * k;
    spherical.phi = THREE.MathUtils.clamp(spherical.phi + dPol * k, MIN_POLAR, MAX_POLAR);
    spherical.radius += dDist * k;
    c.target.lerp(g.target, k);
    camera.position.setFromSpherical(spherical).add(c.target);
    c.update();
    if (Math.abs(dAz) < 0.002 && Math.abs(dPol) < 0.002 && Math.abs(dDist) < 0.002 && c.target.distanceTo(g.target) < 0.002) {
      goal.current = null;
    }
  });
  return null;
}

/** A gentle idle sway so the avatar feels alive without distracting. */
function Idle({ children, still }: { children: React.ReactNode; still: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current || still) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = Math.sin(t * 1.7) * 0.0025;
    ref.current.rotation.y = Math.sin(t * 0.45) * 0.012;
  });
  return <group ref={ref}>{children}</group>;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface Avatar3DViewerProps {
  config: AvatarConfig;
  outfit: Outfit;
  framing: Framing;
  className?: string;
}

/**
 * The avatar in 3D, wearing `outfit`. Drag in any direction to turn it all the
 * way round (including from above and below), scroll or pinch to zoom; the
 * buttons and arrow keys do the same.
 */
export default function Avatar3DViewer({ config, outfit, framing, className }: Avatar3DViewerProps) {
  const t = useTranslations('fittingRoom');
  const rig = useMemo(() => buildRig(config), [config]);
  const controls = useRef<OrbitControlsImpl | null>(null);
  const [command, setCommand] = useState<{ value: Command; nonce: number } | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [reducedMotion] = useState(prefersReducedMotion);
  const [hintVisible, setHintVisible] = useState(true);
  const hideHairTop = outfit.accessories.some((a) => a.cut === 'hat' || a.cut === 'cap' || a.cut === 'beanie');
  const height = config.height;
  const initial = frameFor(framing, rig, height);
  const cameraStart = new THREE.Vector3().setFromSphericalCoords(initial.distance, FRONT_POLAR, 0).add(initial.target);

  const send = (value: Command) => {
    setHintVisible(false);
    setCommand((prev) => ({ value, nonce: (prev?.nonce ?? 0) + 1 }));
  };
  const step = Math.PI / 4;

  const onKeyDown = (event: React.KeyboardEvent) => {
    const map: Record<string, Command> = {
      ArrowLeft: { kind: 'rotate', azimuth: -step, polar: 0 },
      ArrowRight: { kind: 'rotate', azimuth: step, polar: 0 },
      ArrowUp: { kind: 'rotate', azimuth: 0, polar: -step / 1.5 },
      ArrowDown: { kind: 'rotate', azimuth: 0, polar: step / 1.5 },
      '+': { kind: 'zoom', factor: 0.8 },
      '=': { kind: 'zoom', factor: 0.8 },
      '-': { kind: 'zoom', factor: 1.25 },
      '0': { kind: 'reset' },
    };
    const cmd = map[event.key];
    if (cmd) {
      event.preventDefault();
      send(cmd);
    }
  };

  const tool = 'flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-terracotta';

  return (
    <div
      className={cn('touch-none select-none outline-none', className ?? 'relative h-full w-full')}
      tabIndex={0}
      role="application"
      aria-roledescription={t('viewer3d')}
      aria-label={t('viewerHelp')}
      onKeyDown={onKeyDown}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 30, near: 0.05, far: 40, position: cameraStart.toArray() }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false }}
        onPointerDown={() => setHintVisible(false)}
      >
        <hemisphereLight args={['#ffffff', '#cdb9a3', 1.15]} />
        <directionalLight
          position={[2.2, 4.2, 3.2]}
          intensity={1.7}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-3, 2.6, -3]} intensity={0.75} color="#fff1e0" />
        <directionalLight position={[-2.5, 1.5, 3]} intensity={0.35} />

        <group scale={height}>
          <Idle still={reducedMotion || spinning}>
            <AvatarFigure config={config} rig={rig} hideHairTop={hideHairTop} />
            <Garments outfit={outfit} config={config} rig={rig} />
          </Idle>
        </group>
        <ContactShadows position={[0, 0.001, 0]} opacity={0.42} scale={2.4} blur={2.2} far={1.2} resolution={512} />

        <OrbitControls
          ref={controls}
          target={initial.target.toArray()}
          enablePan={false}
          enableDamping
          dampingFactor={0.09}
          minDistance={0.7}
          maxDistance={6}
          minPolarAngle={MIN_POLAR}
          maxPolarAngle={MAX_POLAR}
          rotateSpeed={0.85}
          autoRotate={spinning}
          autoRotateSpeed={4}
          makeDefault
        />
        <Director command={command} framing={framing} rig={rig} height={height} controls={controls} />
      </Canvas>

      {/* controls */}
      <div className="pointer-events-none absolute bottom-3 end-3">
        <div className="pointer-events-auto grid grid-cols-3 gap-1" aria-label={t('rotateControls')} role="group">
          <span />
          <button type="button" className={tool} aria-label={t('tiltUp')} onClick={() => send({ kind: 'rotate', azimuth: 0, polar: -step / 1.5 })}>
            <ArrowUp className="h-4 w-4" />
          </button>
          <span />
          <button type="button" className={tool} aria-label={t('turnLeft')} onClick={() => send({ kind: 'rotate', azimuth: -step, polar: 0 })}>
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={cn(tool, spinning && 'bg-brand-terracotta hover:bg-brand-terracotta')}
            aria-pressed={spinning}
            aria-label={spinning ? t('stopSpin') : t('spin')}
            onClick={() => {
              setHintVisible(false);
              setSpinning((v) => !v);
            }}
          >
            {spinning ? <Pause className="h-4 w-4" /> : <Rotate3d className="h-4 w-4" />}
          </button>
          <button type="button" className={tool} aria-label={t('turnRight')} onClick={() => send({ kind: 'rotate', azimuth: step, polar: 0 })}>
            <ArrowRight className="h-4 w-4" />
          </button>
          <span />
          <button type="button" className={tool} aria-label={t('tiltDown')} onClick={() => send({ kind: 'rotate', azimuth: 0, polar: step / 1.5 })}>
            <ArrowDown className="h-4 w-4" />
          </button>
          <span />
        </div>
      </div>
      <div className="absolute end-3 top-3 flex flex-col gap-1.5">
        <button type="button" className={tool} aria-label={t('zoomIn')} onClick={() => send({ kind: 'zoom', factor: 0.8 })}>
          <Plus className="h-4 w-4" />
        </button>
        <button type="button" className={tool} aria-label={t('zoomOut')} onClick={() => send({ kind: 'zoom', factor: 1.25 })}>
          <Minus className="h-4 w-4" />
        </button>
        <button type="button" className={tool} aria-label={t('resetView')} onClick={() => send({ kind: 'reset' })}>
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {hintVisible && (
        <p className="studio-fade pointer-events-none absolute inset-x-0 top-14 text-center text-xs font-medium text-black/55">
          {t('dragHint')}
        </p>
      )}
    </div>
  );
}
