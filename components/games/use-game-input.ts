'use client';
import { useEffect, useRef } from 'react';

export function useGameKeys(active:boolean, handler:(key:string, repeated:boolean) => void, keys:string[]) {
  const latest = useRef(handler);
  latest.current = handler;
  const keyList = keys.join('|');
  useEffect(() => {
    if (!active) return;
    const allowed = keyList.split('|');
    function onKey(event:KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && ['INPUT','SELECT','TEXTAREA'].includes(event.target.tagName)) return;
      const key = event.key.toLowerCase();
      // A focused button keeps its native Space press, and one outside the game keeps Enter too.
      const button = event.target instanceof HTMLElement ? event.target.closest('button,a,summary') : null;
      if (button && (key === ' ' || (key === 'enter' && !button.closest('.game-stage')))) return;
      if (allowed.includes(key)) { event.preventDefault(); latest.current(key, event.repeat); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, keyList]);
}

/**
 * In-game confirms fire when the left mouse button is let go, not when it goes down.
 * The press has to start on the game, but the release counts wherever the cursor ends up.
 * On-screen controls (buttons, data-own-click) keep their own clicks.
 */
export function useLeftRelease(active:boolean, handler:() => void, touch = true) {
  const latest = useRef(handler);
  useEffect(() => { latest.current = handler; });
  useEffect(() => {
    if (!active) return;
    let pressed:number | null = null;
    function down(event:PointerEvent) {
      if (event.button !== 0 || !event.isPrimary || (!touch && event.pointerType === 'touch')) return;
      if (!(event.target instanceof Element) || !event.target.closest('.game-stage')) return;
      if (event.target.closest('[data-slot="button"],[data-own-click]')) return;
      pressed = event.pointerId;
    }
    // With several mouse buttons held, letting go of the left one arrives as pointermove, so mouse input listens to mouseup.
    function mouseUp(event:MouseEvent) { if (event.button === 0) release(); }
    function pointerUp(event:PointerEvent) { if (event.pointerType !== 'mouse' && event.pointerId === pressed) release(); }
    function release() { if (pressed === null) return; pressed = null; latest.current(); }
    function cancel() { pressed = null; }
    window.addEventListener('pointerdown', down);
    window.addEventListener('mouseup', mouseUp);
    window.addEventListener('pointerup', pointerUp);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('mouseup', mouseUp);
      window.removeEventListener('pointerup', pointerUp);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('blur', cancel);
    };
  }, [active, touch]);
}

export function useGameFrame(active:boolean, frame:(dt:number, seconds:number) => void) {
  const callback = useRef(frame);
  callback.current = frame;
  useEffect(() => {
    if (!active) return;
    const start = performance.now();
    let last = start;
    let handle = 0;
    function tick(now:number) {
      callback.current(Math.min((now-last)/1000, 0.05), (now-start)/1000);
      last = now;
      handle = requestAnimationFrame(tick);
    }
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [active]);
}

// clock is the run clock: seconds left, or seconds elapsed when duration is 0 (no limit).
// Graded games pass a score to onFinish instead of being ranked by time.
export type GameProps = {active:boolean; clock:number; duration:number; onFinish:(success:boolean, message:string, score?:number) => void};
