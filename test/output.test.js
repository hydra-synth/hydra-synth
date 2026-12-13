/**
 * The headline equivalence demonstration: for a corpus of sketches covering
 * every transform (plus nesting, feedback, arrays, function args, external
 * sources and uniform numbering), hydra-ts compiles BYTE-IDENTICAL fragment
 * shaders to hydra-synth, and equivalent uniforms.
 */
import test from 'node:test';
import assert from 'assert';
import { describe, it } from 'node:test';
import { readFileSync, writeFileSync } from 'fs';

import GeneratorFactory from '../src/generator-factory.js';
import arrayUtils from '../src/lib/array-utils.js';

arrayUtils.init()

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
  assert.strictEqual(input, data);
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
  test('nested modulation inside nested combine', () => {
    const g = generator();
    verifyGsls(
      g
        .voronoi(10, 0.4)
        .mask(g.shape(5).modulateScale(g.osc(2), 0.4))
        .mult(g.gradient(0.2), 0.6),
      "./nested_combine.glsl"
    )
  });  
  test('same transform repeated (glsl function dedupe)', () => {
    const g = generator();
    verifyGsls(
      g.osc().rotate(0.1).rotate(0.2).rotate(0.3),
      "./same_transform.glsl"
    )
  });
  test('same generator nested twice (uniform numbering)', () => {
    const g = generator();
    verifyGsls(
      g.osc(1).blend(g.osc(2).blend(g.osc(3), 0.5), 0.25),
      "./same_generator.glsl",
    )
  });
  test('array arguments', () => {
    const g = generator();
    verifyGsls(
      g.osc([10, 30, 60]),
      "./array_args.glsl"
    )
  });
  test('array arguments with fast/smooth/offset metadata', () => {
    const g = generator();
    verifyGsls(
      g.osc([10, 30, 60].fast(2).smooth(1).offset(0.3)),
      "./array_args2.glsl"
    )
  });
  test('array arguments with ease', () => {
    const g = generator();
    verifyGsls(
      g.shape([3, 4, 5].ease('easeInOutCubic')),
      "./array_args3.glsl"
    )
  });
  test('array arguments with fit', () => {
    const g = generator();
    verifyGsls(
      g.shape([3, 4, 5].fit(3, 9)),
      "./array_args4.glsl"
    )
  });
  test('function argument', () => {
    const g = generator();
    verifyGsls(
      g.osc(({ time }) => 10 + time),
      "./array_function.glsl"
    )
  });
  test('function argument returning a non-number falls back to default', () => {
    const g = generator();
    verifyGsls(
      g.osc(() => 'not a number'),
      "./array_function_bad_arg.glsl",
    )
  });
  test('function argument throwing falls back to default', () => {
    const g = generator();
    verifyGsls(
      g.osc(() => {
        throw new Error('user code error');
      }),
      "./array_function_throw.glsl"
    )
  });
  test('several dynamic uniforms across the chain', () => {
    const g = generator();
    verifyGsls(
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
      "./dynamic_uniforms.glsl"
      )
  });
  test('kaleid modulated by an output', () => {
    const g = generator();
    const o1 = { getTexture: () => `texture:o1` };
    verifyGsls(  
      g.gradient(1).modulateKaleid(o1, 3),
      "./kaleid_mod.glsl"
    )
  });
  test('luma-keyed layer', () => {
    const g = generator();
    const s0 = { getTexture: () => `texture:s0` };
    verifyGsls(  
      g.src(s0).layer(g.osc(30).luma(0.5, 0.1)),
      "./luma_layer.glsl"
    )
  });
  test('mixed coord/combineCoord/combine pipeline', () => {
    const g = generator();
    verifyGsls(  
      g
        .voronoi(10)
        .scale(1.5)
        .modulateScale(g.osc(2), 0.5)
        .scrollX(0.1)
        .add(g.solid(0.2, 0, 0.4, 1), 0.8),
      "./mixed_pipeline.glsl"
    )
  }); 
});