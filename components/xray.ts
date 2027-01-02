import * as THREE from 'three';
type P = { x: number; y: number; z: number };
type Part = { n: string; v: number[]; i: number[]; a: number; b: number; h?: number[] };

const material = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying vec3 n; void main(){ n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec3 n; void main(){ float e=1.-abs(normalize(n).z); gl_FragColor=vec4(.82,.78,1., .07+.6*e*e); }',
});

export async function createXray(canvas: HTMLCanvasElement) {
  const parts: Part[] = await (await fetch('/anatomy.json')).json();
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -5000, 5000);
  const mesh = (p: Part) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.v, 3));
    g.setIndex(p.i); g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; scene.add(m);
    return m;
  };
  const skull = mesh(parts.find(p => p.n === 'skull')!);
  const jawPart = parts.find(p => p.n === 'jaw')!;
  const jaw = mesh(jawPart);
  const bones = parts.filter(p => p.n === 'hand');
  const hands = [0, 1].map(() => bones.map(mesh));
  let W = 0, H = 0;

  return {
    draw(w: number, h: number, faces: P[][], marks: P[][], labels: string[], boxes: { x: number; y: number; w: number; h: number }[]) {
      if (w !== W || h !== H) { W = w; H = h; renderer.setSize(w, h, false); camera.right = w; camera.top = h; camera.updateProjectionMatrix(); }
      const at = (p: P) => new THREE.Vector3(p.x * w, h - p.y * h, -p.z * w);
      scene.children.forEach(c => (c.visible = false));
      const f = faces[0];
      if (f) {
        const o = at(f[152]);
        const y = at(f[168]).sub(o); const size = y.length(); y.normalize();
        const x = at(f[454]).sub(at(f[234])); x.addScaledVector(y, -x.dot(y)).normalize();
        const z = new THREE.Vector3().crossVectors(x, y);
        o.addScaledVector(z, -0.06 * size);
        const head = new THREE.Matrix4().makeBasis(x, y, z).scale(new THREE.Vector3(size, size, size)).setPosition(o);
        const open = Math.min(0.5, (at(f[13]).distanceTo(at(f[14])) / size) * 0.9);
        const [hx, hy, hz] = jawPart.h!;
        skull.matrix.copy(head);
        jaw.matrix.copy(head)
          .multiply(new THREE.Matrix4().makeTranslation(hx, hy, hz))
          .multiply(new THREE.Matrix4().makeRotationX(open))
          .multiply(new THREE.Matrix4().makeTranslation(-hx, -hy, -hz));
        skull.visible = jaw.visible = true;
      }
      marks.slice(0, 2).forEach((m, k) => {
        const p = m.map(at);
        const side = labels[k] === 'Left' ? 1 : -1; // labels assume a mirrored image
        const normal = new THREE.Vector3().crossVectors(p[5].clone().sub(p[0]), p[17].clone().sub(p[0])).normalize().multiplyScalar(side);
        bones.forEach((b, j) => {
          const y = p[b.b].clone().sub(p[b.a]); const len = y.length(); y.normalize();
          const z = normal.clone().addScaledVector(y, -normal.dot(y)).normalize();
          const x = new THREE.Vector3().crossVectors(y, z).multiplyScalar(side);
          const s = hands[k][j];
          s.matrix.makeBasis(x.multiplyScalar(len), y.multiplyScalar(len), z.multiplyScalar(len)).setPosition(p[b.a]);
          s.visible = true;
        });
      });
      renderer.setScissorTest(false); renderer.clear();
      renderer.autoClear = false; renderer.setScissorTest(true);
      boxes.forEach(b => { renderer.setScissor(b.x, h - b.y - b.h, b.w, b.h); renderer.render(scene, camera); });
    },
    dispose() { scene.children.forEach(c => (c as THREE.Mesh).geometry.dispose()); renderer.dispose(); },
  };
}
