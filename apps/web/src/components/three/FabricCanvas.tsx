'use client';

import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Color, Vector2, type ShaderMaterial } from 'three';

// Both shaders use the same height function: the vertex shader moves the cloth, the
// fragment shader works out its slope at every pixel, so the sheen stays smooth.
const CLOTH = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;

  // Height of the cloth at p: broad folds bent by a slow drift, finer creases on top.
  float cloth(vec2 p) {
    float t = uTime * 0.22;
    vec2 q = p + 0.35 * vec2(sin(p.y * 0.9 + t), cos(p.x * 0.7 - t * 0.8));
    float along = q.x * 0.92 + q.y * 0.55;
    float h = 0.34 * sin(along * 1.7 + 0.7 * sin(q.y * 0.8 + t));
    h += 0.15 * sin(along * 3.6 - t * 1.3 + 1.1 * sin(q.y * 0.6));
    h += 0.05 * sin(along * 7.5 + q.y * 1.4 + t * 1.7);
    // The cloth dips softly under the pointer.
    h -= 0.22 * exp(-1.6 * dot(p - uPointer, p - uPointer));
    return h;
  }
`;

const vertexShader = /* glsl */ `
  ${CLOTH}
  varying vec2 vPoint;
  varying vec3 vWorld;
  void main() {
    vPoint = position.xy;
    vec4 world = modelMatrix * vec4(position.xy, cloth(position.xy), 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  ${CLOTH}
  uniform vec3 uBase;
  uniform vec3 uSheen;
  varying vec2 vPoint;
  varying vec3 vWorld;
  void main() {
    const float e = 0.01;
    float h = cloth(vPoint);
    vec3 n = normalize(vec3(
      h - cloth(vPoint + vec2(e, 0.0)),
      h - cloth(vPoint + vec2(0.0, e)),
      e
    ));
    vec3 view = normalize(cameraPosition - vWorld);
    vec3 light = normalize(vec3(-0.45, 0.6, 0.75));
    float diffuse = max(dot(n, light), 0.0);
    float shine = max(dot(n, normalize(light + view)), 0.0);
    float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);

    vec3 color = uBase * (0.16 + 0.95 * diffuse);
    color += uBase * 1.5 * pow(shine, 9.0);           // satin: a wide, soft highlight
    color += uSheen * 0.3 * pow(shine, 48.0);         // and a narrow one where folds crest
    color += uSheen * 0.07 * rim;
    color *= 0.62 + 0.38 * smoothstep(-0.5, 0.35, h); // valleys fall into shadow

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const createUniforms = () => ({
  uTime: { value: 4 },
  uPointer: { value: new Vector2() },
  uBase: { value: new Color('#2b5440') },
  uSheen: { value: new Color('#ebc4a6') },
});

/** Far enough away that the dip doesn't show. */
const AWAY = 50;

function Cloth({ still }: { still: boolean }) {
  const material = useRef<ShaderMaterial>(null);
  const [uniforms] = useState(createUniforms);
  const { width, height } = useThree((s) => s.viewport);
  const canvas = useThree((s) => s.gl.domElement);
  const target = useRef({ x: AWAY, y: AWAY });

  // The canvas sits behind the headline, so the pointer is followed on the window.
  useEffect(() => {
    if (still) return;
    const onMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      target.current = {
        x: ((event.clientX - box.left) / box.width - 0.5) * width,
        y: (0.5 - (event.clientY - box.top) / box.height) * height,
      };
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [canvas, width, height, still]);

  const placed = useRef(false);
  useFrame((_, delta) => {
    const live = material.current?.uniforms as ReturnType<typeof createUniforms> | undefined;
    if (!live) return;
    const pointer = live.uPointer.value;
    const { x, y } = target.current;
    // Until the first move the dip stays out of view; then it starts at the pointer
    // instead of sweeping in from outside.
    if (!placed.current) {
      pointer.set(x, y);
      placed.current = x !== AWAY;
    }
    if (still) return;
    const step = Math.min(delta, 0.05); // no jump after the tab was in the background
    live.uTime.value += step;
    pointer.lerp(new Vector2(x, y), 1 - Math.exp(-3 * step));
  });

  return (
    <mesh>
      {/* A little larger than the view, so its edges never show */}
      <planeGeometry args={[width * 1.3, height * 1.3, 120, 80]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </mesh>
  );
}

type Props = { still: boolean; paused: boolean; onReady: () => void };

export default function FabricCanvas({ still, paused, onReady }: Props) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 5], fov: 42 }}
      frameloop={still || paused ? 'demand' : 'always'}
      gl={{ antialias: false, powerPreference: 'low-power' }}
      onCreated={onReady}
      flat
    >
      <Cloth still={still} />
    </Canvas>
  );
}
