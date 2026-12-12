export function emitter() {
  const positions = [];
  const colors = [];
  let col = [0, 0, 0];
  return {
    positions, colors,
    color(r, g, b) { col = [r, g, b]; },
    tri(a, b, c) {
      for (const p of [a, b, c]) { positions.push(p[0], p[1], p[2]); colors.push(col[0], col[1], col[2]); }
    },
    quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); },
  };
}
