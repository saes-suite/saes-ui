import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  clearParetoCache,
  clearWorkspaceCache,
  getBayesianCorrelatedTCacheKey,
  getCachedBayesianCorrelatedT,
  getCachedEffectSizes,
  getCachedExploration,
  getCachedParetoCoverage,
  getCachedParetoPlot,
  getCachedParetoSummary,
  getCachedPostHoc,
  getCachedPower,
  getCachedProfiles,
  getCachedRanking,
  getCachedReproducibility,
  getCachedStatsTable,
  getCachedTost,
  getDatasetCacheId,
  getEffectSizesCacheKey,
  getExplorationCacheKey,
  getParetoCoverageCacheKey,
  getParetoPlotCacheKey,
  getParetoSummaryCacheKey,
  getPostHocCacheKey,
  getPowerCacheKey,
  getProfilesCacheKey,
  getRankingCacheKey,
  getReproducibilityCacheKey,
  getStatsTableCacheKey,
  getTostCacheKey,
  setCachedBayesianCorrelatedT,
  setCachedEffectSizes,
  setCachedExploration,
  setCachedParetoCoverage,
  setCachedParetoPlot,
  setCachedParetoSummary,
  setCachedPostHoc,
  setCachedPower,
  setCachedProfiles,
  setCachedRanking,
  setCachedReproducibility,
  setCachedStatsTable,
  setCachedTost,
} from '../src/lib/workspaceCache'
import {
  BayesianCorrelatedTResult,
  DataExplorationResponse,
  EffectSizeForestResult,
  ParetoCollectionSummary,
  ParetoCoverageResponse,
  ParetoPlotResponse,
  PerformanceProfilesResponse,
  PostHocResult,
  PowerAnalysisResponse,
  RankingAnalysisResponse,
  ReproducibilityResponse,
  StatisticalTableResponse,
  TOSTResult,
} from '../src/api/types'

describe('workspaceCache', () => {
  it('stores, retrieves, and selectively invalidates dataset caches across all workspace tabs', () => {
    clearWorkspaceCache()

    const profKeyA = getProfilesCacheKey('bench_a.csv', 'HV', 0.05, false, 'holm')
    const profKeyB = getProfilesCacheKey('bench_b.csv', 'HV', 0.05, false, 'holm')
    const pwrKeyA = getPowerCacheKey('bench_a.csv', 'HV', 0.05, 0.8, 0.5, false)
    const reproKeyA = getReproducibilityCacheKey('bench_a.csv', 'HV', 0.05)
    const exploreKeyA = getExplorationCacheKey('bench_a.csv', { alpha: 0.05 })
    const exploreKeyB = getExplorationCacheKey('bench_b.csv', { alpha: 0.05 })
    const tableKeyA = getStatsTableCacheKey('bench_a.csv', {
      metric: 'HV',
      table_type: 'instance_algorithm',
      test_type: 'auto',
      alpha: 0.05,
    })
    const rankKeyA = getRankingCacheKey('bench_a.csv', {
      metric: 'HV',
      alpha: 0.05,
      scope: 'all-instances',
    })
    const postHocKeyA = getPostHocCacheKey('bench_a.csv', {
      metric: 'HV',
      instance: 'ZDT1',
      method: 'auto',
      p_adjust: 'holm',
      alpha: 0.05,
    })
    const effectKeyA = getEffectSizesCacheKey('bench_a.csv', {
      metric: 'HV',
      scope: 'single-instance',
      instance: 'ZDT1',
      alpha: 0.05,
      paired: false,
      p_adjust: 'holm',
    })
    const corrTKeyA = getBayesianCorrelatedTCacheKey('bench_a.csv', {
      metric: 'HV',
      algo_a: 'NSGAII',
      algo_b: 'SMPSO',
      scope: 'all-instances',
      rope: 0.01,
    })
    const tostKeyA = getTostCacheKey('bench_a.csv', {
      metric: 'HV',
      algo_a: 'NSGAII',
      algo_b: 'SMPSO',
      low_eqbound: -0.05,
      high_eqbound: 0.05,
      scope: 'all-instances',
      alpha: 0.05,
      paired: false,
      equal_var: false,
    })

    const dummyProf = { metric: 'HV' } as unknown as PerformanceProfilesResponse
    const dummyPwr = { overall_power_health: 'Good' } as unknown as PowerAnalysisResponse
    const dummyRepro = { python_script: 'import saes' } as unknown as ReproducibilityResponse
    const dummyExplore = { total_rows: 100 } as unknown as DataExplorationResponse
    const dummyTable = { metric: 'HV' } as unknown as StatisticalTableResponse
    const dummyRank = { metric: 'HV' } as unknown as RankingAnalysisResponse
    const dummyPostHoc = { method: 'dunn' } as unknown as PostHocResult
    const dummyEffect = { metric: 'HV' } as unknown as EffectSizeForestResult
    const dummyCorrT = { prob_a_better: 0.9 } as unknown as BayesianCorrelatedTResult
    const dummyTost = { equivalent: true } as unknown as TOSTResult

    setCachedProfiles(profKeyA, dummyProf)
    setCachedProfiles(profKeyB, dummyProf)
    setCachedPower(pwrKeyA, dummyPwr)
    setCachedReproducibility(reproKeyA, dummyRepro)
    setCachedExploration(exploreKeyA, dummyExplore)
    setCachedExploration(exploreKeyB, dummyExplore)
    setCachedStatsTable(tableKeyA, dummyTable)
    setCachedRanking(rankKeyA, dummyRank)
    setCachedPostHoc(postHocKeyA, dummyPostHoc)
    setCachedEffectSizes(effectKeyA, dummyEffect)
    setCachedBayesianCorrelatedT(corrTKeyA, dummyCorrT)
    setCachedTost(tostKeyA, dummyTost)

    assert.equal(getCachedProfiles(profKeyA), dummyProf)
    assert.equal(getCachedPower(pwrKeyA), dummyPwr)
    assert.equal(getCachedReproducibility(reproKeyA), dummyRepro)
    assert.equal(getCachedExploration(exploreKeyA), dummyExplore)
    assert.equal(getCachedStatsTable(tableKeyA), dummyTable)
    assert.equal(getCachedRanking(rankKeyA), dummyRank)
    assert.equal(getCachedPostHoc(postHocKeyA), dummyPostHoc)
    assert.equal(getCachedEffectSizes(effectKeyA), dummyEffect)
    assert.equal(getCachedBayesianCorrelatedT(corrTKeyA), dummyCorrT)
    assert.equal(getCachedTost(tostKeyA), dummyTost)

    // Selective invalidation clears bench_a.csv only
    clearWorkspaceCache('bench_a.csv')
    assert.equal(getCachedProfiles(profKeyA), undefined)
    assert.equal(getCachedPower(pwrKeyA), undefined)
    assert.equal(getCachedReproducibility(reproKeyA), undefined)
    assert.equal(getCachedExploration(exploreKeyA), undefined)
    assert.equal(getCachedStatsTable(tableKeyA), undefined)
    assert.equal(getCachedRanking(rankKeyA), undefined)
    assert.equal(getCachedPostHoc(postHocKeyA), undefined)
    assert.equal(getCachedEffectSizes(effectKeyA), undefined)
    assert.equal(getCachedBayesianCorrelatedT(corrTKeyA), undefined)
    assert.equal(getCachedTost(tostKeyA), undefined)

    // bench_b.csv remains cached
    assert.equal(getCachedProfiles(profKeyB), dummyProf)
    assert.equal(getCachedExploration(exploreKeyB), dummyExplore)

    // Full invalidation
    clearWorkspaceCache()
    assert.equal(getCachedProfiles(profKeyB), undefined)
    assert.equal(getCachedExploration(exploreKeyB), undefined)
  })

  it('produces order-independent cache keys and distinct in-memory CSV ids', () => {
    const k1 = getStatsTableCacheKey('bench.csv', {
      metric: 'HV',
      algorithms_filter: ['SMPSO', 'NSGAII'],
      instances_filter: ['ZDT2', 'ZDT1'],
      alpha: 0.05,
    })
    const k2 = getStatsTableCacheKey('bench.csv', {
      alpha: 0.05,
      instances_filter: ['ZDT1', 'ZDT2'],
      algorithms_filter: ['NSGAII', 'SMPSO'],
      metric: 'HV',
    })
    assert.equal(k1, k2)

    assert.equal(getDatasetCacheId('bench.csv', 'a,b\n1,2'), 'bench.csv')
    const idA = getDatasetCacheId(null, 'a,b\n1,2')
    const idB = getDatasetCacheId(null, 'a,b\n1,3')
    assert.notEqual(idA, idB)
  })

  it('stores and selectively invalidates Pareto caches', () => {
    clearParetoCache()

    const sumKeyA = getParetoSummaryCacheKey('study_a')
    const sumKeyB = getParetoSummaryCacheKey('study_b')
    const plotKeyA = getParetoPlotCacheKey('study_a', {
      instance: 'ZDT1',
      mode: 'eaf-diff',
      algorithms: ['NSGAII', 'SMPSO'],
    })
    const covKeyA = getParetoCoverageCacheKey('study_a', 'ZDT1', ['NSGAII', 'SMPSO'], true)

    const dummySum = { name: 'study_a' } as unknown as ParetoCollectionSummary
    const dummyPlot = { plotly_figure: { data: [], layout: {} } } as unknown as ParetoPlotResponse
    const dummyCov = { pairs: [] } as unknown as ParetoCoverageResponse

    setCachedParetoSummary(sumKeyA, dummySum)
    setCachedParetoSummary(sumKeyB, dummySum)
    setCachedParetoPlot(plotKeyA, dummyPlot)
    setCachedParetoCoverage(covKeyA, dummyCov)

    assert.equal(getCachedParetoSummary(sumKeyA), dummySum)
    assert.equal(getCachedParetoPlot(plotKeyA), dummyPlot)
    assert.equal(getCachedParetoCoverage(covKeyA), dummyCov)

    clearParetoCache('study_a')
    assert.equal(getCachedParetoSummary(sumKeyA), undefined)
    assert.equal(getCachedParetoPlot(plotKeyA), undefined)
    assert.equal(getCachedParetoCoverage(covKeyA), undefined)
    assert.equal(getCachedParetoSummary(sumKeyB), dummySum)

    clearParetoCache()
    assert.equal(getCachedParetoSummary(sumKeyB), undefined)
  })
})
