import { describe, expect, it } from 'vitest';
import { discreteGaussianDelta } from './discrete';
import { gaussianLatticeVariance, lattice, type MechanismSpec } from './mechanism';
import { rat, toNumber } from './rational';

describe('the sampled discrete Gaussian privacy profile', () => {
  const count: MechanismSpec = {
    kind: 'discrete-gaussian',
    eps: rat(1),
    delta: 1e-5,
    sensitivity: 1,
    gridSteps: 1,
  };

  it('keeps a discrete count estimate separate from the continuous target', () => {
    const sigma = Math.sqrt(toNumber(gaussianLatticeVariance(count)));
    // Independently summed positive excess of both integer PMFs to 14σ.
    const delta = discreteGaussianDelta(sigma, lattice(count).shift, 1);
    expect(delta).toBeCloseTo(1.03452842e-5, 12);
    expect(delta).toBeGreaterThan(count.delta);
  });

  it('uses the conservative shift bound for the rounded payroll example', () => {
    const payroll = { ...count, sensitivity: 250_000, gridSteps: 50 };
    const sigma = Math.sqrt(toNumber(gaussianLatticeVariance(payroll)));
    expect(lattice(payroll).shift).toBe(51);
    const delta = discreteGaussianDelta(sigma, lattice(payroll).shift, 1);
    expect(delta).toBeCloseTo(1.38171509e-5, 12);
    expect(delta).toBeGreaterThan(discreteGaussianDelta(sigma, 50, 1));
  });
});
