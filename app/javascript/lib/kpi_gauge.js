// Geometry for the semicircular key performance indicator instrument.
// The dial is drawn in a 400 × 240 viewBox; 0% sits on the left and 200% on the right.
export const DIAL = { width: 400, height: 240, cx: 200, cy: 200 };
export const MAX_VALUE = 200;

const round = (number) => Math.round(number * 100) / 100;

const angleOf = (value) => Math.PI * (1 - value / MAX_VALUE);

export function polar(radius, value) {
  const angle = angleOf(value);
  return {
    x: round(DIAL.cx + radius * Math.cos(angle)),
    y: round(DIAL.cy - radius * Math.sin(angle)),
  };
}

// An annular sector between two values; bands never exceed a half turn.
export function arcPath(from, to, outer, inner) {
  const a = polar(outer, from);
  const b = polar(outer, to);
  const c = polar(inner, to);
  const d = polar(inner, from);
  return `M ${a.x} ${a.y} A ${outer} ${outer} 0 0 1 ${b.x} ${b.y} L ${c.x} ${c.y} A ${inner} ${inner} 0 0 0 ${d.x} ${d.y} Z`;
}

// Needle rotation in degrees, where 0° points straight up (100%).
export const needleRotation = (value) => (value / MAX_VALUE) * 180 - 90;

// Converts a pointer offset from the dial's centre (y increases upwards) to a value.
// Anything below the horizon snaps to the nearer end of the dial.
export function offsetToValue(dx, dy) {
  if (dy <= 0) return dx < 0 ? 0 : MAX_VALUE;
  const angle = Math.atan2(dy, dx);
  return Math.min(
    MAX_VALUE,
    Math.max(0, Math.round((1 - angle / Math.PI) * MAX_VALUE)),
  );
}

export const clampValue = (value) =>
  Math.min(MAX_VALUE, Math.max(0, Math.round(value)));
