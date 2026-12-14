import * as THREE from 'three';
import type { GarmentPattern } from '@/lib/avatar/try-on';
import { luminance, mix, shade } from '@/lib/avatar/geometry';

/*
 * Fabric textures drawn on a canvas, so garments read as the product
 * (stripes, checks, denim twill…) without shipping image assets. Textures are
 * cached per pattern + colour and shared between meshes.
 */

const cache = new Map<string, THREE.CanvasTexture>();
const SIZE = 256;

/** A colour that stands out on the base: light on dark fabric, dark on light. */
function contrast(base: string, amount = 0.45) {
  return luminance(base) > 0.55 ? shade(base, -amount) : mix(base, '#ffffff', amount + 0.2);
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function draw(pattern: GarmentPattern, color: string, ctx: CanvasRenderingContext2D) {
  const accent = contrast(color);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SIZE, SIZE);

  switch (pattern) {
    case 'stripes': {
      ctx.fillStyle = accent;
      for (let y = 0; y < SIZE; y += 32) ctx.fillRect(0, y, SIZE, 14);
      break;
    }
    case 'checks': {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = accent;
      for (let x = 0; x < SIZE; x += 64) ctx.fillRect(x, 0, 26, SIZE);
      for (let y = 0; y < SIZE; y += 64) ctx.fillRect(0, y, SIZE, 26);
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = shade(color, -0.35);
      for (let x = 44; x < SIZE; x += 64) ctx.fillRect(x, 0, 4, SIZE);
      for (let y = 44; y < SIZE; y += 64) ctx.fillRect(0, y, SIZE, 4);
      ctx.globalAlpha = 1;
      break;
    }
    case 'floral': {
      const rand = seeded(7);
      const petals = ['#E8A0B4', '#F4D35E', '#FFFFFF', '#E76F51'];
      for (let i = 0; i < 26; i++) {
        const cx = rand() * SIZE;
        const cy = rand() * SIZE;
        const r = 7 + rand() * 7;
        const petal = petals[i % petals.length];
        ctx.fillStyle = '#5B8C5A';
        ctx.beginPath();
        ctx.ellipse(cx + r, cy + r * 0.6, r * 0.7, r * 0.3, 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = petal;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#F2C14E';
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'denim': {
      const rand = seeded(11);
      for (let i = 0; i < 2600; i++) {
        ctx.fillStyle = rand() > 0.5 ? shade(color, 0.18) : shade(color, -0.2);
        ctx.globalAlpha = 0.25 + rand() * 0.25;
        ctx.fillRect(rand() * SIZE, rand() * SIZE, 2, 1);
      }
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (let x = -SIZE; x < SIZE; x += 5) {
        ctx.beginPath();
        ctx.moveTo(x, SIZE);
        ctx.lineTo(x + SIZE, 0);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'knit': {
      // Cable knit: twisted vertical ropes on a ribbed ground.
      ctx.strokeStyle = shade(color, -0.18);
      ctx.lineWidth = 2;
      for (let x = 0; x < SIZE; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, SIZE);
        ctx.stroke();
      }
      for (let x = 16; x < SIZE; x += 64) {
        for (let y = 0; y < SIZE; y += 32) {
          ctx.fillStyle = shade(color, 0.12);
          ctx.beginPath();
          ctx.ellipse(x + 8, y + 8, 12, 9, 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(x + 8, y + 24, 12, 9, -0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = shade(color, -0.25);
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      break;
    }
    case 'pique': {
      ctx.fillStyle = shade(color, -0.07);
      for (let y = 0; y < SIZE; y += 6) {
        for (let x = (y / 6) % 2 ? 3 : 0; x < SIZE; x += 6) ctx.fillRect(x, y, 2, 2);
      }
      break;
    }
    case 'quilted': {
      ctx.strokeStyle = shade(color, -0.3);
      ctx.lineWidth = 3;
      for (let y = 0; y < SIZE; y += 42) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(SIZE, y);
        ctx.stroke();
      }
      const g = ctx.createLinearGradient(0, 0, 0, 42);
      g.addColorStop(0, 'rgba(255,255,255,0.18)');
      g.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.18)');
      for (let y = 0; y < SIZE; y += 42) {
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(0, y);
        ctx.fillRect(0, 0, SIZE, 42);
        ctx.restore();
      }
      break;
    }
    case 'solid':
    default: {
      // A faint weave so flat colours still read as fabric under light.
      const rand = seeded(3);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rand() > 0.5 ? shade(color, 0.06) : shade(color, -0.06);
        ctx.fillRect(rand() * SIZE, rand() * SIZE, 2, 2);
      }
    }
  }
}

/** Fabric texture for a garment, tiled `repeat` times around and down. */
export function fabricTexture(pattern: GarmentPattern, color: string, repeat: [number, number] = [3, 2]) {
  const key = `${pattern}|${color}|${repeat.join('x')}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  draw(pattern, color, ctx);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}
