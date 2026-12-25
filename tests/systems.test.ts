import { wrapLines } from '../src/systems/wrap';
import { describe, expect, it } from 'vitest';
import { Dialogue, spokenLength } from '../src/systems/dialogue';
import { facingFrom, stickInput, velocityFrom } from '../src/systems/movement';

const none = { left: false, right: false, up: false, down: false };

describe('移動', () => {
  it('斜走與直走同速', () => {
    const v = velocityFrom({ ...none, right: true, down: true }, 200);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(200);
  });
  it('相反方向互相抵銷', () => {
    expect(velocityFrom({ ...none, left: true, right: true }, 200)).toEqual({ x: 0, y: 0 });
  });
  it('停下時保留面向，斜走時不跳動，反向時轉身', () => {
    expect(facingFrom({ x: 0, y: 0 }, 'up')).toBe('up');
    expect(facingFrom({ x: 1, y: 1 }, 'down')).toBe('down');
    expect(facingFrom({ x: 1, y: 1 }, 'right')).toBe('right');
    expect(facingFrom({ x: -1, y: 0 }, 'right')).toBe('left');
  });
});

describe('對話', () => {
  const make = () => new Dialogue([{ who: 'boy', text: '師父好' }, { who: 'master', text: '嗯' }]);
  it('每句直接完整顯示，按一下換句，最後結束', () => {
    const d = make();
    expect(d.view()).toMatchObject({ text: '師父好', speaker: 'boy', onLeft: true, right: 'master' });
    expect(d.advance()).toBe(true);
    expect(d.view()).toMatchObject({ text: '嗯', speaker: 'master', onLeft: false });
    expect(d.advance()).toBe(false);
  });
});

describe('慢慢說的句子', () => {
  it('一個字一個字說，刪節號停比較久，最後一定說完', () => {
    expect(spokenLength('一二三', 250, 100)).toBe(2);
    expect(spokenLength('一……二', 600, 100)).toBe(2);
    expect(spokenLength('一……二', 9999, 100)).toBe(4);
  });
});

describe('中文換行', () => {
  const w = (t: string, n: number) => wrapLines(t, n, (s) => [...s].length);
  it('標點不在行首，引號不在行尾', () => {
    expect(w('一二三四。五', 4)).toEqual(['一二三', '四。五']);
    expect(w('一二三「四五」', 4)).toEqual(['一二三', '「四五」']);
    expect(w('一二三四」。五', 5)).toEqual(['一二三', '四」。五']);
  });
  it('保留換行與全部文字，英文不拆開，極窄也不會卡住', () => {
    expect(w('甲\n\n乙', 9)).toEqual(['甲', '', '乙']);
    expect(w('看NOWnews報', 7)).toEqual(['看', 'NOWnews', '報']);
    expect(w('。。。。', 1).join('')).toBe('。。。。');
  });
});

describe('手機搖桿', () => {
  const on = (x: number, y: number) => Object.entries(stickInput({ x, y })).filter(([, v]) => v).map(([k]) => k).sort().join('+');
  it('換成八方向，輕碰不動', () => {
    expect(on(0.2, 0.1)).toBe('');
    expect([on(1, 0.1), on(-1, -0.1), on(0.1, 1), on(0, -1)]).toEqual(['right', 'left', 'down', 'up']);
    expect([on(0.7, 0.7), on(-0.6, 0.6), on(0.6, -0.7), on(-0.7, -0.7)]).toEqual(['down+right', 'down+left', 'right+up', 'left+up']);
  });
});
