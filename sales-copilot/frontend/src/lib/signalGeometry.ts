import {
  BufferGeometry,
  Color,
  Curve,
  Float32BufferAttribute,
  SphereGeometry,
  Vector3,
} from "three";

const TAU = Math.PI * 2;
const SEGMENTS = 384;
const HALF_WIDTH = 0.22;
const HALF_DEPTH = 0.052;
const BEVEL = 0.026;

// An analytic path avoids the small kinks introduced by interpolating a knot.
// The height leaves clearance between the three over/under crossings.
export class SignalPath extends Curve<Vector3> {
  constructor() {
    super();
    this.arcLengthDivisions = 2048;
  }

  getPoint(t: number, target = new Vector3()) {
    const u = t * TAU;
    const radius = 1.15 + 0.36 * Math.cos(3 * u);
    return target.set(
      radius * Math.cos(2 * u),
      radius * Math.sin(2 * u),
      0.64 * Math.sin(3 * u),
    );
  }

  getTangent(t: number, target = new Vector3()) {
    const u = t * TAU;
    const radius = 1.15 + 0.36 * Math.cos(3 * u);
    const dr = -1.08 * Math.sin(3 * u);
    return target
      .set(
        dr * Math.cos(2 * u) - 2 * radius * Math.sin(2 * u),
        dr * Math.sin(2 * u) + 2 * radius * Math.cos(2 * u),
        1.92 * Math.cos(3 * u),
      )
      .normalize();
  }
}

export function createRibbonGeometry() {
  const path = new SignalPath();
  const frames = path.computeFrenetFrames(SEGMENTS, true);
  const section: { x: number; y: number; nx: number; ny: number }[] = [];
  // Flat faces meet quarter-circle bevels tangentially, without a sharp edge.
  for (let corner = 0; corner < 4; corner++) {
    const cx = (corner === 0 || corner === 3 ? 1 : -1) * (HALF_WIDTH - BEVEL);
    const cy = (corner < 2 ? 1 : -1) * (HALF_DEPTH - BEVEL);
    for (let step = 0; step <= 5; step++) {
      const angle = ((corner + step / 5) * Math.PI) / 2;
      const nx = Math.cos(angle),
        ny = Math.sin(angle);
      section.push({ x: cx + BEVEL * nx, y: cy + BEVEL * ny, nx, ny });
    }
  }
  const stride = section.length;
  const vertices = new Float32Array(SEGMENTS * stride * 3);
  const normals = new Float32Array(vertices.length);
  const colors = new Float32Array(vertices.length);
  const sectionTangents = new Float32Array(vertices.length);
  const indices: number[] = [];
  const iris = new Color("#7362df");
  const pearl = new Color("#c1b0ee");
  const coral = new Color("#eea18c");
  const point = new Vector3();
  const tangent = new Vector3();

  // Both dimensions wrap by index. No duplicate seam vertices means the
  // surface, normals and colour stay continuous through the closing join.
  for (let i = 0; i < SEGMENTS; i++) {
    const u = i / SEGMENTS;
    const center = path.getPointAt(u);
    const normal = frames.normals[i]
      .clone()
      .applyAxisAngle(frames.tangents[i], u * TAU);
    const binormal = frames.binormals[i]
      .clone()
      .applyAxisAngle(frames.tangents[i], u * TAU);
    const color = iris
      .clone()
      .lerp(pearl, (Math.sin(u * TAU * 2) + 1) * 0.38)
      .lerp(coral, Math.max(0, Math.cos(u * TAU)) * 0.55);

    section.forEach(({ x, y, nx, ny }, j) => {
      const offset = (i * stride + j) * 3;
      point
        .copy(center)
        .addScaledVector(normal, x)
        .addScaledVector(binormal, y);
      point.toArray(vertices, offset);
      color.toArray(colors, offset);
      tangent.copy(normal).multiplyScalar(-ny).addScaledVector(binormal, nx);
      tangent.toArray(sectionTangents, offset);
      const a = i * stride + j;
      const b = i * stride + ((j + 1) % stride);
      const c = ((i + 1) % SEGMENTS) * stride + j;
      const d = ((i + 1) % SEGMENTS) * stride + ((j + 1) % stride);
      indices.push(a, b, c, b, d, c);
    });
  }

  const before = new Vector3(),
    after = new Vector3();
  for (let i = 0; i < SEGMENTS; i++) {
    for (let j = 0; j < stride; j++) {
      const offset = (i * stride + j) * 3;
      before.fromArray(
        vertices,
        (((i - 1 + SEGMENTS) % SEGMENTS) * stride + j) * 3,
      );
      after.fromArray(vertices, (((i + 1) % SEGMENTS) * stride + j) * 3);
      // Surface derivatives preserve flat-face shading and the rounded bevel.
      // Area-weighted normals would pull the tiny bevel towards the wide face.
      tangent.fromArray(sectionTangents, offset);
      tangent.cross(after.sub(before)).normalize().toArray(normals, offset);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function createGemGeometry(radius = 0.19) {
  // A rounded octahedron: an Lp surface retains the pyramid silhouette while
  // giving its tips and edges a continuous normal instead of brittle facets.
  const geometry = new SphereGeometry(1, 40, 32);
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const power = 1.3;
  const point = new Vector3();
  const normal = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    for (const axis of ["x", "y", "z"] as const)
      if (Math.abs(point[axis]) < 1e-6) point[axis] = 0;
    const length =
      (Math.abs(point.x) ** power +
        Math.abs(point.y) ** power +
        Math.abs(point.z) ** power) **
      (1 / power);
    point.multiplyScalar(radius / length);
    positions.setXYZ(i, point.x, point.y, point.z);
    normal
      .set(
        Math.sign(point.x) * Math.abs(point.x) ** (power - 1),
        Math.sign(point.y) * Math.abs(point.y) ** (power - 1),
        Math.sign(point.z) * Math.abs(point.z) ** (power - 1),
      )
      .normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  geometry.computeBoundingSphere();
  return geometry;
}
