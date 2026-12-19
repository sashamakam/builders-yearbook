// WheelEvent has no cross-browser gesture-end signal. Track each burst by
// direction, spacing and its velocity envelope, including the decaying tail.
export function wheelPixels(e, viewport) {
  const mode = e.deltaMode;
  const x = e.deltaX || 0, y = e.deltaY || 0;
  const horizontal = Math.abs(x) > Math.abs(y);
  return {
    horizontal,
    delta: (horizontal ? x : y) * (mode === 1 ? 16 : mode === 2 ? viewport : 1)
  };
}
export function wheelIntent({repeat = false} = {}) {
  let burst;
  function reset() { burst = null; }
  function push(delta, now, scrollable = false) {
    const d = Math.sign(delta), speed = Math.abs(delta);
    if (speed < .1) return 0;
    const gap = burst ? now - burst.last : Infinity;
    const surge = burst && burst.fired && now - burst.start > 105 &&
      speed > Math.max(3, burst.prev * 2.15) && burst.prev < burst.peak * .5;
    if (!burst || gap > 155 || d !== burst.dir || surge) {
      burst = {dir:d, start:now, sum:0, peak:0, prev:0, fired:false, native:scrollable};
    }
    const b = burst;
    b.last = now;
    b.peak = Math.max(speed,b.peak);
    b.prev = speed;
    // A burst that scrolled text keeps ownership through its last inertial
    // event. The next gesture at the boundary can turn the page.
    if (b.native || scrollable) { b.native = true; return 0; }
    b.sum += speed;
    if (b.fired) {
      if (!repeat || now - b.firedAt < 375 || speed < Math.max(1.5,b.peak*.64) || b.sum < 85) return 0;
    } else if (b.sum < 12) return 0;
    b.fired = true;
    b.firedAt = now;
    b.sum = 0;
    return d;
  }
  return {push,reset};
}
export function canScroll(el,direction) {
  if (!el || el.scrollHeight <= el.clientHeight + 1) return false;
  return direction > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 1;
}
