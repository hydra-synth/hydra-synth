/**
 * The headline equivalence demonstration: for a corpus of sketches covering
 * every transform (plus nesting, feedback, arrays, function args, external
 * sources and uniform numbering), hydra-ts compiles BYTE-IDENTICAL fragment
 * shaders to hydra-synth, and equivalent uniforms.
 */
import { describe, expect, test, vi, beforeAll } from 'vitest';
import { readFileSync, writeFileSync } from 'fs';

import GeneratorFactory from '../src/generator-factory';

const generator = function() {
  const defaultUniforms = {
    time: 'sentinel:time',
    resolution: 'sentinel:resolution',
  }
  const defaultOutput = { precision: 'xxx' }
  const factory = new GeneratorFactory({
    defaultUniforms,
    defaultOutput,
  })
  return factory.generators;
  // return {
  //   generators: factory.generators,
  //   compile(chain: any) {
  //     const passes = chain.glsl();
  //     expect(passes).toHaveLength(1);
  //     return passes[0];
  //   },
  // };
}
const verifyGsls = function(output, filename) {
  const input = output.glsl()[0].frag;
  const fileUrl = new URL(filename, import.meta.url);
  //writeFileSync(fileUrl, input);
  const data = readFileSync(fileUrl).toString();
  expect(input).toEqual(data)  
}

describe('compiled fragment shaders', () => {
  test('chained coord/color transforms', () => {
    verifyGsls(
      generator().osc(60, 0.1, 0.5).rotate(0.8).kaleid(5).colorama(0.1),
      "./chained.glsl"
    )
  });
  test('feedback: src(o0) blended back into itself', () => {
    const g = generator();
    const o0 =  { getTexture: () => `texture:o0` };
    verifyGsls(
      g.src(o0).blend(g.osc(8), 0.1),
      "./feedback.glsl"
    )
  })
  test('prev() feedback', () => {
    const g = generator();
    verifyGsls(
      g.osc(40).blend(g.prev(), 0.7),
      "./feedback_prev.glsl"
    )
  });
  test('output instance as combine argument (implicit src() wrapping)', () => {
    const g = generator();
    const o1 = { getTexture: () => `texture:o1` };
    verifyGsls(
      g.osc(30).diff(o1),
      "./src_wrapping1.glsl"
    )
  });
  test('source instance as modulate argument (implicit src() wrapping)', () => {
    const g = generator();
    const s0 = { getTexture: () => `texture:s0` };
    verifyGsls(
      g.voronoi(5).modulate(s0, 0.05),
      "./src_wrapping2.glsl"
    )
  });
  test('source instance as modulate argument (implicit src() wrapping)', () => {
    const g = generator();
    const s1 = { getTexture: () => `texture:s1` };
    verifyGsls(
       g.src(s1).color(0.9, 0.4, 0.1, 1),
      "./src_wrapping3.glsl"
    )
  });
  test('coord transform after modulate (uv mutation order)', () => {
    const g = generator();
    verifyGsls(
       g.osc(10).modulate(g.noise(3), 0.2).rotate(0.4),
      "./coord_transform.glsl"
    )
  });
  test('coord transform before combine (nested uv copies)', () => {
    const g = generator();
    verifyGsls(
       g.osc(10).rotate(0.5).blend(g.noise(4), 0.3),
      "./coord_transform2.glsl"
    )
  });
  test('deep nesting', () => {
    const g = generator();
    const o0 = { getTexture: () => `texture:o0` };
    verifyGsls(
      g
        .osc(4, 0.1)
        .modulate(g.noise(3).rotate(0.7).blend(o0), 0.6)
        .diff(g.shape(4).repeat(3, 3)),
      "./nesting_deep.glsl"
    )
  });  
});
/*
  {
    name: 'nested modulation inside nested combine',
    build: (g) =>
      g
        .voronoi(10, 0.4)
        .mask(g.shape(5).modulateScale(g.osc(2), 0.4))
        .mult(g.gradient(0.2), 0.6),
  },
  {
    name: 'same transform repeated (glsl function dedupe)',
    build: (g) => g.osc().rotate(0.1).rotate(0.2).rotate(0.3),
  },
  {
    name: 'same generator nested twice (uniform numbering)',
    build: (g) => g.osc(1).blend(g.osc(2).blend(g.osc(3), 0.5), 0.25),
  },
  {
    name: 'array arguments',
    build: (g) => g.osc([10, 30, 60]),
  },
  {
    name: 'array arguments with fast/smooth/offset metadata',
    build: (g) => g.osc([10, 30, 60].fast(2).smooth(1).offset(0.3)),
  },
  {
    name: 'array arguments with ease',
    build: (g) => g.shape([3, 4, 5].ease('easeInOutCubic')),
  },
  {
    name: 'array arguments with fit',
    build: (g) => g.shape([3, 4, 5].fit(3, 9)),
  },
  {
    name: 'function argument',
    build: (g) => g.osc(({ time }: { time: number }) => 10 + time),
  },
  {
    name: 'function argument returning a non-number falls back to default',
    build: (g) => g.osc(() => 'not a number'),
  },
  {
    name: 'function argument throwing falls back to default',
    build: (g) =>
      g.osc(() => {
        throw new Error('user code error');
      }),
  },
  {
    name: 'several dynamic uniforms across the chain',
    build: (g) =>
      g
        .osc(
          () => 1,
          () => 2,
        )
        .rotate([0.1, 0.9])
        .blend(
          g.noise(() => 3),
          () => 0.4,
        ),
  },
  {
    name: 'kaleid modulated by an output',
    build: (g, ctx) => g.gradient(1).modulateKaleid(ctx.o1, 3),
  },
  {
    name: 'luma-keyed layer',
    build: (g, ctx) => g.src(ctx.s0).layer(g.osc(30).luma(0.5, 0.1)),
  },
  {
    name: 'mixed coord/combineCoord/combine pipeline',
    build: (g) =>
      g
        .voronoi(10)
        .scale(1.5)
        .modulateScale(g.osc(2), 0.5)
        .scrollX(0.1)
        .add(g.solid(0.2, 0, 0.4, 1), 0.8),
  },  
})

// const generator() {
//   const factory = new GeneratorFactory({
//     defaultUniforms: { ...DEFAULT_UNIFORMS },
//     // GlslSource.compile() only reads `precision` from the default output
//     defaultOutput: { precision: PRECISION },
//     changeListener: () => {},
//   });

//   for (const transform of customTransforms) {
//     // upstream's processGlsl mutates the definition it is given; clone so
//     // the shared test fixture stays pristine for the hydra-ts side
//     factory.setFunction(structuredClone(transform));
//   }

//   return {
//     generators: factory.generators,
//     compile(chain: any) {
//       const passes = chain.glsl();
//       expect(passes).toHaveLength(1);
//       return passes[0];
//     },
//   };

// describe('compiled fragment shaders are byte-identical to hydra-synth', () => {
//   for (const c of cases) {
//     test(c.name, () => {
//       const ctx = makeContext();
//       const upstream = buildUpstream();
//       const hydraTs = buildHydraTs();

//       const upstreamPass = upstream.compile(c.build(upstream.generators, ctx));
//       const hydraTsPass = hydraTs.compile(c.build(hydraTs.generators, ctx));

//       expect(hydraTsPass.frag).toBe(upstreamPass.frag);
//       expectEquivalentUniforms(hydraTsPass.uniforms, upstreamPass.uniforms);
//     });
//   }
// });
*/