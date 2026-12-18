export interface Point2D {
  x: number;
  y: number;
}

export interface IsometricParcelSvg {
  topPoints: string;
  shadowPoints: string;
  sideFaces: string[];
  vertices: Point2D[];
}

function parseWktCoords(wkt: string): Point2D[] {
  const match = wkt.match(/\(([^()]+)\)/);
  if (!match) {
    return [];
  }

  return match[1]
    .split(",")
    .map((pair) => pair.trim().split(/\s+/).map(Number))
    .filter((nums) => nums.length >= 2 && !Number.isNaN(nums[0]) && !Number.isNaN(nums[1]))
    .map(([x, y]) => ({ x, y }));
}

function normalizeCoords(coords: Point2D[], size: number, padding: number): Point2D[] {
  const xs = coords.map((c) => c.x);
  const ys = coords.map((c) => c.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const usable = size - padding * 2;

  return coords.map((c) => ({
    x: padding + ((c.x - minX) / spanX) * usable,
    y: padding + (1 - (c.y - minY) / spanY) * usable,
  }));
}

/**
 * Parses a WKT POLYGON or POINT into normalized SVG viewport coordinates (0..64).
 */
export function wktToSvgPoints(wkt: string, size = 64, padding = 8): string | null {
  const coords = parseWktCoords(wkt);
  if (coords.length < 2) {
    return null;
  }

  return normalizeCoords(coords, size, padding)
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
}

/**
 * Projects a WKT polygon into a crisp 2.5D extruded isometric cadastral block
 * with a raised top face, ground shadow footprint, extruded side walls, and corner stakes.
 */
export function wktToIsometricSvg(
  wkt: string,
  size = 64,
  padding = 10,
  extrudeX = 4,
  extrudeY = 6
): IsometricParcelSvg | null {
  const coords = parseWktCoords(wkt);
  if (coords.length < 3) {
    return null;
  }

  const basePts = normalizeCoords(coords, size, padding);
  // Subtle isometric foreshortening on Y so top face reads as angled survey tile
  const topPts = basePts.map((p) => ({
    x: p.x,
    y: size * 0.14 + p.y * 0.78 - extrudeY * 0.5,
  }));

  const bottomPts = topPts.map((p) => ({
    x: p.x + extrudeX,
    y: p.y + extrudeY,
  }));

  const shadowPts = bottomPts.map((p) => ({
    x: p.x + 2,
    y: p.y + 3,
  }));

  const sideFaces: string[] = [];
  for (let i = 0; i < topPts.length - 1; i++) {
    const t1 = topPts[i];
    const t2 = topPts[i + 1];
    const b2 = bottomPts[i + 1];
    const b1 = bottomPts[i];
    sideFaces.push(
      `${t1.x.toFixed(1)},${t1.y.toFixed(1)} ${t2.x.toFixed(1)},${t2.y.toFixed(1)} ${b2.x.toFixed(1)},${b2.y.toFixed(1)} ${b1.x.toFixed(1)},${b1.y.toFixed(1)}`
    );
  }

  return {
    topPoints: topPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
    shadowPoints: shadowPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
    sideFaces,
    vertices: topPts.slice(0, -1),
  };
}
