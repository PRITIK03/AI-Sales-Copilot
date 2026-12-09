import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import {
  createGemGeometry,
  createRibbonGeometry,
  SignalPath,
} from "./signalGeometry";

describe("signal sculpture geometry", () => {
  it("has a closed ribbon with outward faces and no split seam", () => {
    const geometry = createRibbonGeometry();
    try {
      const positions = geometry.getAttribute("position");
      const normals = geometry.getAttribute("normal");
      const index = geometry.getIndex()!;
      const edges = new Map<string, { count: number; winding: number }>();
      const a = new Vector3(),
        b = new Vector3(),
        c = new Vector3();
      const face = new Vector3(),
        normal = new Vector3();
      let smallestArea = Infinity;
      let weakestAlignment = Infinity;
      let greatestNormalError = 0;

      for (let i = 0; i < normals.count; i++) {
        normal.fromBufferAttribute(normals, i);
        greatestNormalError = Math.max(
          greatestNormalError,
          Math.abs(normal.length() - 1),
        );
      }
      for (let i = 0; i < index.count; i += 3) {
        const vertices = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
        a.fromBufferAttribute(positions, vertices[0]);
        b.fromBufferAttribute(positions, vertices[1]);
        c.fromBufferAttribute(positions, vertices[2]);
        face.crossVectors(b.sub(a), c.sub(a));
        smallestArea = Math.min(smallestArea, face.length());
        normal.set(0, 0, 0);
        vertices.forEach((v) => normal.add(a.fromBufferAttribute(normals, v)));
        weakestAlignment = Math.min(
          weakestAlignment,
          face.normalize().dot(normal.normalize()),
        );
        for (let j = 0; j < 3; j++) {
          const start = vertices[j],
            end = vertices[(j + 1) % 3];
          const key = start < end ? `${start}:${end}` : `${end}:${start}`;
          const edge = edges.get(key) ?? { count: 0, winding: 0 };
          edge.count++;
          edge.winding += start < end ? 1 : -1;
          edges.set(key, edge);
        }
      }

      expect(
        [...edges.values()].every(
          ({ count, winding }) => count === 2 && winding === 0,
        ),
      ).toBe(true);
      expect(smallestArea).toBeGreaterThan(1e-7);
      expect(weakestAlignment).toBeGreaterThan(0.9);
      expect(greatestNormalError).toBeLessThan(1e-6);
      expect(index.count / 3).toBeLessThan(20_000);
    } finally {
      geometry.dispose();
    }
  });

  it("leaves clearance between non-adjacent loops of the ribbon", () => {
    const points = new SignalPath().getSpacedPoints(512).slice(0, -1);
    let clearance = Infinity;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const separation = Math.min(j - i, points.length - (j - i));
        if (separation > points.length * 0.1)
          clearance = Math.min(clearance, points[i].distanceTo(points[j]));
      }
    }
    // The cross section fits inside a 0.46-wide tube. Keep an additional gap
    // so distinct crossings cannot merge when seen from the side.
    expect(clearance - 0.46).toBeGreaterThan(0.2);
  });

  it("keeps rounded satellites bounded with finite, outward unit normals", () => {
    const geometry = createGemGeometry();
    try {
      const positions = geometry.getAttribute("position");
      const normals = geometry.getAttribute("normal");
      const point = new Vector3(),
        normal = new Vector3();
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i);
        normal.fromBufferAttribute(normals, i);
        expect(point.length()).toBeLessThanOrEqual(0.191);
        expect(normal.length()).toBeCloseTo(1, 5);
        expect(normal.dot(point)).toBeGreaterThan(0);
      }
    } finally {
      geometry.dispose();
    }
  });
});
