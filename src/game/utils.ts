import { Vector2D } from './types';

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const distance = (v1: Vector2D, v2: Vector2D) => {
  const dx = v1.x - v2.x;
  const dy = v1.y - v2.y;
  return Math.sqrt(dx * dx + dy * dy);
};

export const normalize = (v: Vector2D): Vector2D => {
  const len = Math.sqrt(v.x * v.x + v.y * v.y);
  if (len === 0) return { x: 0, y: 0 };
  return { x: v.x / len, y: v.y / len };
};

export const angleBetween = (v1: Vector2D, v2: Vector2D) => {
  return Math.atan2(v2.y - v1.y, v2.x - v1.x);
};

export const randomRange = (min: number, max: number) => Math.random() * (max - min) + min;

export const checkCollision = (p1: Vector2D, r1: number, p2: Vector2D, r2: number) => {
  return distance(p1, p2) < (r1 + r2);
};
