import { useEffect, useRef } from 'react';

const COLOR = '#545454';
const GRID = 30;          // dots on each side of the centre
const SPACING = 33;
const DOT_SIZE = 2.4;
const LINES = 200;
const FOCAL = 1 / Math.tan(25 * Math.PI / 180); // 50° field of view

const random = (min, max) => min + Math.random() * (max - min);

// A field of dots that ripples like water, plus a burst of short lines spinning around the centre
function createScene() {
  const dots = [];
  for (let i = -GRID; i <= GRID; i++) {
    for (let j = -GRID; j <= GRID; j++) {
      dots.push({ x: (i + 0.5) * SPACING, y: random(-150, -145), z: (j + 0.5) * SPACING });
    }
  }
  const lines = Array.from({ length: LINES }, () => {
    const z = random(-1, 1);
    const r = Math.sqrt(1 - z * z);
    const angle = random(0, Math.PI * 2);
    const inner = random(40, 60);
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r, z, inner, outer: inner + random(12, 20) };
  });
  return { dots, lines };
}

export default function DotsBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { dots, lines } = createScene();
    const camera = { x: 0, y: 250, z: 50 };
    const target = { x: 0, y: 75, z: 350 };
    const spin = { x: 0, y: 0, z: 0 };
    let width, height, frame, last;
    let time = 0;

    // Camera looks at the centre. Returns the screen position and distance of a point.
    const project = (view, x, y, z) => {
      const dx = x - camera.x, dy = y - camera.y, dz = z - camera.z;
      const depth = dx * view.fx + dy * view.fy + dz * view.fz;
      if (depth < 1) return null;
      const scale = FOCAL * height / 2 / depth;
      return {
        x: width / 2 + (dx * view.rx + dz * view.rz) * scale,
        y: height / 2 - (dx * view.ux + dy * view.uy + dz * view.uz) * scale,
        scale
      };
    };

    const draw = () => {
      const length = Math.hypot(camera.x, camera.y, camera.z);
      const fx = -camera.x / length, fy = -camera.y / length, fz = -camera.z / length;
      const flat = Math.hypot(fx, fz);
      const rx = -fz / flat, rz = fx / flat;
      const view = { fx, fy, fz, rx, rz, ux: -rz * fy, uy: rz * fx - rx * fz, uz: rx * fy };

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = ctx.strokeStyle = COLOR;
      for (const d of dots) {
        const p = project(view, d.x, d.y, d.z);
        if (!p) continue;
        const size = Math.max(DOT_SIZE * p.scale / FOCAL, 1);
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }

      const [sx, cx, sy, cy, sz, cz] = [spin.x, spin.y, spin.z].flatMap(a => [Math.sin(a), Math.cos(a)]);
      ctx.beginPath();
      for (const l of lines) {
        const x1 = l.x * cz - l.y * sz, y1 = l.x * sz + l.y * cz;
        const x2 = x1 * cy + l.z * sy, z1 = -x1 * sy + l.z * cy;
        const y2 = y1 * cx - z1 * sx, z2 = y1 * sx + z1 * cx;
        const a = project(view, x2 * l.inner, y2 * l.inner, z2 * l.inner);
        const b = project(view, x2 * l.outer, y2 * l.outer, z2 * l.outer);
        if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      }
      ctx.stroke();
    };

    const animate = (now) => {
      const step = last ? Math.min((now - last) / (1000 / 60), 5) : 1; // 1 = one frame at 60 fps
      last = now;
      time += step;
      for (const d of dots) d.y += 0.1 * step * Math.sin(d.z * 0.02 + d.x * 0.015 + time * 0.02);
      for (const axis of ['x', 'y', 'z']) camera[axis] += (target[axis] - camera[axis]) * 0.003 * step;
      spin.z += 0.002 * step;
      spin.x += 0.0008 * step;
      spin.y += 0.0005 * step;
      draw();
      frame = requestAnimationFrame(animate); // the browser pauses this while the tab is hidden
    };

    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    };
    const follow = (e) => {
      const point = e.touches?.[0] || e;
      target.x = (point.clientX / width - 0.5) * 100;
      target.y = 50 + point.clientY / height * 50;
    };

    // People who ask their system for less motion get a still picture
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) Object.assign(camera, target);
    resize();
    window.addEventListener('resize', resize);
    if (!still) {
      window.addEventListener('mousemove', follow);
      window.addEventListener('touchmove', follow, { passive: true });
      frame = requestAnimationFrame(animate);
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', follow);
      window.removeEventListener('touchmove', follow);
    };
  }, []);

  return (
    <canvas ref={canvasRef} aria-hidden="true" style={{
      position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: -1, background: 'var(--bg)'
    }} />
  );
}
