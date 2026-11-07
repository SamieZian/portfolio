// Where the hero's 3D gold orb lands on screen, using the same camera and layout maths as Story3D
// (camera z 7, fov 42, y 0.3; stage offset and scale per aspect; orb radius 1.15).
// The CSS poster and the intro's fly-in both use it, so the hand-off lines up exactly.
export function heroOrbRect(w: number, h: number) {
  const aspect = w / h;
  const narrow = aspect < 1;
  const px = h / (2 * 7 * Math.tan((21 * Math.PI) / 180)); // pixels per world unit at z = 0
  const s = narrow ? Math.min(0.5, aspect / 1.15) : Math.min(1, aspect / 1.75);
  const rootX = narrow ? 0 : 1.25, rootY = narrow ? 1.7 : 0;
  const d = 2 * 1.15 * s * px;
  return { x: w / 2 + rootX * px, y: h / 2 - (rootY - 0.3) * px, d };
}
