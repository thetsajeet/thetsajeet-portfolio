'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { sound } from '../utils/sound';

interface MatrixRainIntroProps {
  onEnter: () => void;
}

const FONT_SIZE = 14;
const COLUMN_WIDTH = 36;
const ROW_HEIGHT = 20;
const FRAME_INTERVAL_MS = 50;
const GLYPHS =
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ<>*+=:';
const BACKGROUND = '#fafafa';
const GLYPH_RGB = '23, 23, 23';

const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

interface Strand {
  head: number;
  speed: number;
  length: number;
  depth: number;
  glyphs: string[];
}

export const MatrixRainIntro: React.FC<MatrixRainIntroProps> = ({ onEnter }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isExiting, setIsExiting] = useState(false);

  const triggerEnter = useCallback(() => {
    if (isExiting) return;
    setIsExiting(true);
    sound.tick();
    setTimeout(() => {
      sound.whoosh();
      onEnter();
    }, 550);
  }, [isExiting, onEnter]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        triggerEnter();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerEnter]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let rows = 0;
    let strands: Strand[] = [];

    // Soften glyphs behind the monogram and the footer prompt so both stay legible.
    const legibility = (x: number, y: number) => {
      const cx = (x - width / 2) / (Math.min(width, height) * 0.3);
      const cy = (y - height / 2) / (Math.min(width, height) * 0.3);
      const center = Math.min(1, Math.sqrt(cx * cx + cy * cy));
      const px = (x - width / 2) / 260;
      const py = (y - (height - 64)) / 36;
      const prompt = Math.min(1, Math.sqrt(px * px + py * py));
      return (0.35 + 0.65 * center) * (0.15 + 0.85 * prompt);
    };

    const createStrand = (startOnScreen: boolean): Strand => {
      const length = 8 + Math.floor(Math.random() * 20);
      return {
        head: startOnScreen
          ? Math.random() * (rows + length) - rows * 0.4
          : -Math.random() * rows * 0.35,
        speed: 0.45 + Math.random() * 0.55,
        length,
        depth: Math.random() < 0.35 ? 0.4 + Math.random() * 0.15 : 0.75 + Math.random() * 0.25,
        glyphs: Array.from({ length }, randomGlyph),
      };
    };

    const draw = () => {
      ctx.fillStyle = BACKGROUND;
      ctx.fillRect(0, 0, width, height);

      strands.forEach((strand, col) => {
        const x = col * COLUMN_WIDTH + COLUMN_WIDTH / 2;
        const headRow = Math.floor(strand.head);
        for (let i = 0; i < strand.length; i++) {
          const row = headRow - i;
          if (row < 0 || row > rows) continue;
          const y = row * ROW_HEIGHT;
          const fade = 1 - i / strand.length;
          const alpha = i === 0 ? 1 : 0.14 + 0.66 * fade;
          ctx.fillStyle = `rgba(${GLYPH_RGB}, ${alpha * strand.depth * legibility(x, y)})`;
          ctx.fillText(strand.glyphs[row % strand.length], x, y);
        }
      });
    };

    const step = () => {
      strands.forEach((strand, col) => {
        const prevRow = Math.floor(strand.head);
        strand.head += strand.speed;
        const headRow = Math.floor(strand.head);
        if (headRow !== prevRow && headRow >= 0) {
          strand.glyphs[headRow % strand.length] = randomGlyph();
        }
        if (Math.random() < 0.03) {
          strand.glyphs[Math.floor(Math.random() * strand.length)] = randomGlyph();
        }
        if (strand.head - strand.length > rows) {
          strands[col] = createStrand(false);
        }
      });
    };

    const setup = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      rows = Math.ceil(height / ROW_HEIGHT);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${FONT_SIZE}px 'Space Mono', ui-monospace, 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'MS Gothic', monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      const columns = Math.ceil(width / COLUMN_WIDTH);
      strands = Array.from({ length: columns }, (_, i) => strands[i] ?? createStrand(true));
      draw();
    };

    setup();
    window.addEventListener('resize', setup);

    let animationFrameId = 0;
    let lastFrame = 0;

    const render = (time: number) => {
      animationFrameId = requestAnimationFrame(render);
      if (time - lastFrame < FRAME_INTERVAL_MS) return;
      lastFrame = time;
      step();
      draw();
    };

    if (!reducedMotion) {
      animationFrameId = requestAnimationFrame(render);
    }

    return () => {
      window.removeEventListener('resize', setup);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div
      onClick={triggerEnter}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between bg-neutral-50 text-neutral-800 select-none overflow-hidden cursor-pointer transition-all duration-600 ease-out ${
        isExiting ? 'opacity-0 -translate-y-8 blur-md pointer-events-none' : 'opacity-100 translate-y-0 blur-none'
      }`}
    >
      {/* Matrix Rain Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full cursor-pointer"
      />

      {/* Top minimal status: "Portfolio" on left, "Indicator · Site Live" on right */}
      <header className="relative z-10 w-full max-w-6xl px-6 pt-10 flex justify-between items-center text-xs tracking-widest uppercase text-neutral-400 font-mono">
        <span>PORTFOLIO</span>
        <span className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>LIVE</span>
        </span>
      </header>

      {/* Central Monogram "TS" Initials */}
      <div className="relative z-10 flex flex-col items-center justify-center group pointer-events-none">
        <div className="relative w-64 h-64 md:w-80 md:h-80 flex items-center justify-center">
          <div className="relative flex items-center justify-center select-none">
            <span
              className="text-7xl md:text-9xl font-bold tracking-tight text-neutral-300 font-mono transition-colors duration-500 filter drop-shadow-sm group-hover:text-neutral-500"
              style={{ fontFamily: "'Press Start 2P', 'Space Mono', monospace" }}
            >
              TS
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Interactive Prompt */}
      <footer className="relative z-10 w-full max-w-6xl px-6 pb-12 flex flex-col items-center text-center gap-3">
        <p className="text-sm md:text-base font-normal tracking-wide text-neutral-600">
          Press <kbd className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-300 text-black font-mono text-xs shadow-xs">Enter</kbd> or click anywhere to explore
        </p>

      </footer>
    </div>
  );
};
