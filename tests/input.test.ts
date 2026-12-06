import { describe, expect, it } from 'vitest';
import { Input } from '../src/engine/input';

describe('Input', () => {
  it('reports pressed for exactly one tick', () => {
    const i = new Input();
    i.bind('confirm', 'Enter', 'Space');
    i.push({ kind: 'keydown', code: 'Space' });
    i.beginTick();
    expect(i.pressed('confirm')).toBe(true);
    expect(i.down('confirm')).toBe(true);
    i.beginTick();
    expect(i.pressed('confirm')).toBe(false);
    expect(i.down('confirm')).toBe(true);
  });

  it('never loses a tap that starts and ends within one frame', () => {
    const i = new Input();
    i.push({ kind: 'mousedown', button: 0 });
    i.push({ kind: 'mouseup', button: 0 });
    i.beginTick();
    expect(i.mousePressed(0)).toBe(true);
    expect(i.mouseReleased(0)).toBe(false);
    i.beginTick();
    expect(i.mouseReleased(0)).toBe(true);
    expect(i.mouseDown(0)).toBe(false);
  });

  it('keeps the order of fast down-up-down sequences', () => {
    const i = new Input();
    i.push({ kind: 'keydown', code: 'KeyA' });
    i.push({ kind: 'keyup', code: 'KeyA' });
    i.push({ kind: 'keydown', code: 'KeyA' });
    i.beginTick();
    expect(i.keyPressed('KeyA')).toBe(true);
    i.beginTick();
    expect(i.keyReleased('KeyA')).toBe(true);
    i.beginTick();
    expect(i.keyPressed('KeyA')).toBe(true);
    expect(i.keyDown('KeyA')).toBe(true);
  });

  it('queued events wait until an update runs', () => {
    const i = new Input();
    i.push({ kind: 'keydown', code: 'KeyB' });
    // No beginTick yet (a frame with zero fixed updates): nothing is reported or lost.
    expect(i.keyPressed('KeyB')).toBe(false);
    i.beginTick();
    expect(i.keyPressed('KeyB')).toBe(true);
  });
});
