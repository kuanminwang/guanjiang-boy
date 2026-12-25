export interface Vec2 { x: number; y: number }
export interface MoveInput { left: boolean; right: boolean; up: boolean; down: boolean }
export type Facing = 'down' | 'up' | 'left' | 'right';

/** 方向輸入轉成速度；斜走不會比較快，相反方向互相抵銷。 */
export function velocityFrom(input: MoveInput, speed: number): Vec2 {
  const x = Number(input.right) - Number(input.left);
  const y = Number(input.down) - Number(input.up);
  const length = Math.hypot(x, y);
  return length === 0 ? { x: 0, y: 0 } : { x: (x / length) * speed, y: (y / length) * speed };
}

/** 搖桿（推到底為 1）換成八方向輸入；輕輕碰到不算，免得站不穩。 */
export function stickInput({ x, y }: Vec2): MoveInput {
  if (Math.hypot(x, y) < 0.28) return { left: false, right: false, up: false, down: false };
  const step = Math.round(Math.atan2(y, x) / (Math.PI / 4)), dx = Math.round(Math.cos((step * Math.PI) / 4)), dy = Math.round(Math.sin((step * Math.PI) / 4));
  return { left: dx < 0, right: dx > 0, up: dy < 0, down: dy > 0 };
}

/** 四方向面向。斜走時若原本的面向仍符合移動方向就保留，避免來回跳動。 */
export function facingFrom(v: Vec2, current: Facing): Facing {
  if (v.x === 0 && v.y === 0) return current;
  const horizontal: Facing | null = v.x > 0 ? 'right' : v.x < 0 ? 'left' : null;
  const vertical: Facing | null = v.y > 0 ? 'down' : v.y < 0 ? 'up' : null;
  if (current === horizontal || current === vertical) return current;
  return horizontal ?? vertical ?? current;
}
