import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { enrichCellWithAssumptions } from '../src/lib/stats'
import { BenchmarkRecord, CellAnalysis } from '../src/api/types'

describe('enrichCellWithAssumptions', () => {
  it('formats backend Shapiro-Wilk and Levene results without recomputing p-values', () => {
    const cell: CellAnalysis = {
      instance: 'DTLZ2',
      metric: 'HV',
      test_name: "Welch's t-test",
      statistic: 3.42,
      p_value: 0.0021,
      degrees_of_freedom: 18.4,
      is_significant: true,
      effect_size_name: "Hedges' g",
      effect_size_value: 1.12,
      effect_size_magnitude: 'large',
      warnings: [],
      group_summaries: {
        NSGAII: { n: 25, mean: 0.68 },
        SMPSO: { n: 25, mean: 0.61 },
      },
      raw_assumptions: [
        {
          name: 'Normality (Shapiro-Wilk) [NSGAII]',
          statistic: 0.97,
          p_value: 0.421,
          passed: true,
          alpha: 0.05,
        },
        {
          name: 'Normality (Shapiro-Wilk) [SMPSO]',
          statistic: 0.96,
          p_value: 0.312,
          passed: true,
          alpha: 0.05,
        },
        {
          name: 'Homoscedasticity (Levene)',
          statistic: 5.14,
          p_value: 0.028,
          passed: false,
          alpha: 0.05,
        },
      ],
    }

    const enriched = enrichCellWithAssumptions(cell, [], 0.05)
    assert.equal(enriched.assumptions?.normality?.passed, true)
    assert.equal(enriched.assumptions?.normality?.p_values['NSGAII'], 0.421)
    assert.equal(enriched.assumptions?.normality?.p_values['SMPSO'], 0.312)
    assert.equal(enriched.assumptions?.homoscedasticity?.passed, false)
    assert.equal(enriched.assumptions?.homoscedasticity?.p_value, 0.028)
    assert.deepEqual(enriched.assumptions?.sample_sizes, { NSGAII: 25, SMPSO: 25 })
    assert.match(enriched.assumptions?.decision_reasoning || '', /Welch's t-test/i)
  })

  it('derives sample sizes from records when group_summaries are omitted and respects interpretation', () => {
    const records: BenchmarkRecord[] = [
      { algorithm: 'A', instance: 'ZDT1', metric: 'HV', run_id: 0, value: 0.8, maximize: true },
      { algorithm: 'A', instance: 'ZDT1', metric: 'HV', run_id: 1, value: 0.81, maximize: true },
      { algorithm: 'B', instance: 'ZDT1', metric: 'HV', run_id: 0, value: 0.7, maximize: true },
      { algorithm: 'B', instance: 'ZDT1', metric: 'HV', run_id: 1, value: 0.72, maximize: true },
    ]
    const cell: CellAnalysis = {
      instance: 'ZDT1',
      metric: 'HV',
      test_name: "Student's t-test",
      statistic: 4.5,
      p_value: 0.01,
      degrees_of_freedom: 2,
      is_significant: true,
      effect_size_name: "Cohen's d",
      effect_size_value: 2.1,
      effect_size_magnitude: 'large',
      warnings: [],
      interpretation: 'Backend authoritative interpretation.',
    }

    const enriched = enrichCellWithAssumptions(cell, records, 0.05)
    assert.deepEqual(enriched.assumptions?.sample_sizes, { A: 2, B: 2 })
    assert.equal(enriched.assumptions?.decision_reasoning, 'Backend authoritative interpretation.')
  })
})
