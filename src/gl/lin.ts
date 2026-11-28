/** Linear interpolation through [week, value] keys. */
export function lin(w: number, keys: [number, number][]) {
  if (w <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (w <= keys[i][0]) {
      const [w0, v0] = keys[i - 1], [w1, v1] = keys[i];
      return v0 + ((v1 - v0) * (w - w0)) / (w1 - w0);
    }
  }
  return keys[keys.length - 1][1];
}
