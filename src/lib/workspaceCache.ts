import {
  BayesianCorrelatedTResult,
  DataExplorationQueryParams,
  DataExplorationResponse,
  EffectSizeForestResult,
  ParetoCollectionSummary,
  ParetoCoverageResponse,
  ParetoPlotRequest,
  ParetoPlotResponse,
  PerformanceProfilesResponse,
  PostHocResult,
  PowerAnalysisResponse,
  RankingAnalysisResponse,
  ReproducibilityResponse,
  StatisticalTableQueryParams,
  StatisticalTableResponse,
  TOSTResult,
} from '../api/types'

const MAX_CACHE_ENTRIES = 200

function setWithLimit<T>(cache: Map<string, T>, key: string, value: T): void {
  if (cache.has(key)) {
    cache.delete(key)
  } else if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value
    if (oldestKey !== undefined) {
      cache.delete(oldestKey)
    }
  }
  cache.set(key, value)
}

function getAndTouch<T>(cache: Map<string, T>, key: string): T | undefined {
  const value = cache.get(key)
  if (value !== undefined) {
    cache.delete(key)
    cache.set(key, value)
  }
  return value
}

function stableSerialize(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(',')}]`
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
    return `{${entries.map(([k, v]) => `${k}:${stableSerialize(v)}`).join(',')}}`
  }
  return String(value)
}

function hashString(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

/**
 * Deterministic dataset cache identifier for both persisted filenames and in-memory CSV text.
 */
export function getDatasetCacheId(
  selectedDatasetFilename?: string | null,
  rawCsv?: string
): string {
  if (selectedDatasetFilename) return selectedDatasetFilename
  if (rawCsv) return `csv-${rawCsv.length}-${hashString(rawCsv)}`
  return 'default'
}

// In-memory response caches (dataset-scoped)
const profilesCache = new Map<string, PerformanceProfilesResponse>()
const powerCache = new Map<string, PowerAnalysisResponse>()
const reproducibilityCache = new Map<string, ReproducibilityResponse>()
const explorationCache = new Map<string, DataExplorationResponse>()
const statsTableCache = new Map<string, StatisticalTableResponse>()
const rankingCache = new Map<string, RankingAnalysisResponse>()
const postHocCache = new Map<string, PostHocResult>()
const effectSizesCache = new Map<string, EffectSizeForestResult>()
const bayesianCorrelatedTCache = new Map<string, BayesianCorrelatedTResult>()
const tostCache = new Map<string, TOSTResult>()

// In-memory response caches (Pareto study-scoped)
const paretoSummaryCache = new Map<string, ParetoCollectionSummary>()
const paretoPlotCache = new Map<string, ParetoPlotResponse>()
const paretoCoverageCache = new Map<string, ParetoCoverageResponse>()

const DATASET_CACHES: Map<string, unknown>[] = [
  profilesCache,
  powerCache,
  reproducibilityCache,
  explorationCache,
  statsTableCache,
  rankingCache,
  postHocCache,
  effectSizesCache,
  bayesianCorrelatedTCache,
  tostCache,
]

/**
 * Generate a cache key for Dolan-Moré performance profiles
 */
export function getProfilesCacheKey(
  datasetId: string,
  metric: string,
  alpha: number,
  paired: boolean = false,
  posthocCorrection: string = 'holm'
): string {
  return `profiles:${datasetId}:${metric}:${alpha}:${paired}:${posthocCorrection}`
}

export function getCachedProfiles(key: string): PerformanceProfilesResponse | undefined {
  return getAndTouch(profilesCache, key)
}

export function setCachedProfiles(key: string, data: PerformanceProfilesResponse): void {
  setWithLimit(profilesCache, key, data)
}

/**
 * Generate a cache key for statistical power analysis & sample sizing
 */
export function getPowerCacheKey(
  datasetId: string,
  metric: string,
  alpha: number,
  targetPower: number,
  targetEffectSize: number,
  paired: boolean = false
): string {
  return `power:${datasetId}:${metric}:${alpha}:${targetPower}:${targetEffectSize}:${paired}`
}

export function getCachedPower(key: string): PowerAnalysisResponse | undefined {
  return getAndTouch(powerCache, key)
}

export function setCachedPower(key: string, data: PowerAnalysisResponse): void {
  setWithLimit(powerCache, key, data)
}

/**
 * Generate a cache key for FAIR reproducibility scripts & artifacts
 */
export function getReproducibilityCacheKey(
  datasetId: string,
  metric: string,
  alpha: number
): string {
  return `repro:${datasetId}:${metric}:${alpha}`
}

export function getCachedReproducibility(key: string): ReproducibilityResponse | undefined {
  return getAndTouch(reproducibilityCache, key)
}

export function setCachedReproducibility(key: string, data: ReproducibilityResponse): void {
  setWithLimit(reproducibilityCache, key, data)
}

/**
 * Generate a cache key for dataset exploration & assumption diagnostics
 */
export function getExplorationCacheKey(
  datasetId: string,
  params: DataExplorationQueryParams
): string {
  const normalized = {
    alpha: params.alpha ?? 0.05,
    metrics: params.metrics && params.metrics.length > 0 ? [...params.metrics].sort() : undefined,
    algorithms:
      params.algorithms && params.algorithms.length > 0 ? [...params.algorithms].sort() : undefined,
    instances:
      params.instances && params.instances.length > 0 ? [...params.instances].sort() : undefined,
  }
  return `explore:${datasetId}:${stableSerialize(normalized)}`
}

export function getCachedExploration(key: string): DataExplorationResponse | undefined {
  return getAndTouch(explorationCache, key)
}

export function setCachedExploration(key: string, data: DataExplorationResponse): void {
  setWithLimit(explorationCache, key, data)
}

/**
 * Generate a cache key for Statistical Workbench tables
 */
export function getStatsTableCacheKey(
  datasetId: string,
  params: StatisticalTableQueryParams
): string {
  const normalized = {
    ...params,
    algorithms_filter:
      params.algorithms_filter && params.algorithms_filter.length > 0
        ? [...params.algorithms_filter].sort()
        : undefined,
    instances_filter:
      params.instances_filter && params.instances_filter.length > 0
        ? [...params.instances_filter].sort()
        : undefined,
  }
  return `statsTable:${datasetId}:${stableSerialize(normalized)}`
}

export function getCachedStatsTable(key: string): StatisticalTableResponse | undefined {
  return getAndTouch(statsTableCache, key)
}

export function setCachedStatsTable(key: string, data: StatisticalTableResponse): void {
  setWithLimit(statsTableCache, key, data)
}

/**
 * Generate a cache key for Friedman/Nemenyi/Bayesian ranking analysis
 */
export interface RankingCacheParams {
  metric: string
  alpha: number
  scope: 'all-instances' | 'single-instance'
  instance?: string
  ropePercent?: number
  algoA?: string
  algoB?: string
  bayesMethod?: 'sign' | 'signed-rank'
  rope?: number
  priorStrength?: number
}

export function getRankingCacheKey(datasetId: string, params: RankingCacheParams): string {
  return `ranking:${datasetId}:${stableSerialize({
    metric: params.metric,
    alpha: params.alpha,
    scope: params.scope,
    instance: params.scope === 'single-instance' ? params.instance : undefined,
    ropePercent: params.ropePercent ?? 1.0,
    algoA: params.algoA || undefined,
    algoB: params.algoB || undefined,
    bayesMethod: params.bayesMethod ?? 'signed-rank',
    rope: params.rope,
    priorStrength: params.priorStrength,
  })}`
}

export function getCachedRanking(key: string): RankingAnalysisResponse | undefined {
  return getAndTouch(rankingCache, key)
}

export function setCachedRanking(key: string, data: RankingAnalysisResponse): void {
  setWithLimit(rankingCache, key, data)
}

/**
 * Generate a cache key for cell-level Post-Hoc Lab comparisons
 */
export interface PostHocCacheParams {
  metric: string
  instance?: string
  method: string
  control?: string
  p_adjust: string
  alpha: number
}

export function getPostHocCacheKey(datasetId: string, params: PostHocCacheParams): string {
  return `posthoc:${datasetId}:${stableSerialize(params)}`
}

export function getCachedPostHoc(key: string): PostHocResult | undefined {
  return getAndTouch(postHocCache, key)
}

export function setCachedPostHoc(key: string, data: PostHocResult): void {
  setWithLimit(postHocCache, key, data)
}

/**
 * Generate a cache key for Effect-Size Forest Plot data
 */
export interface EffectSizesCacheParams {
  metric: string
  scope: 'all-instances' | 'single-instance'
  instance?: string
  reference_algorithm?: string
  alpha: number
  paired: boolean
  p_adjust: string
}

export function getEffectSizesCacheKey(datasetId: string, params: EffectSizesCacheParams): string {
  return `effectSizes:${datasetId}:${stableSerialize(params)}`
}

export function getCachedEffectSizes(key: string): EffectSizeForestResult | undefined {
  return getAndTouch(effectSizesCache, key)
}

export function setCachedEffectSizes(key: string, data: EffectSizeForestResult): void {
  setWithLimit(effectSizesCache, key, data)
}

/**
 * Generate a cache key for Bayesian Correlated t-Test posterior density
 */
export interface BayesianCorrelatedTCacheParams {
  metric: string
  algo_a?: string
  algo_b?: string
  scope: 'all-instances' | 'single-instance'
  instance?: string
  rope: number
  rho?: number
}

export function getBayesianCorrelatedTCacheKey(
  datasetId: string,
  params: BayesianCorrelatedTCacheParams
): string {
  return `bayesCorrT:${datasetId}:${stableSerialize(params)}`
}

export function getCachedBayesianCorrelatedT(key: string): BayesianCorrelatedTResult | undefined {
  return getAndTouch(bayesianCorrelatedTCache, key)
}

export function setCachedBayesianCorrelatedT(key: string, data: BayesianCorrelatedTResult): void {
  setWithLimit(bayesianCorrelatedTCache, key, data)
}

/**
 * Generate a cache key for TOST equivalence test results
 */
export interface TostCacheParams {
  metric: string
  algo_a: string
  algo_b: string
  low_eqbound: number
  high_eqbound: number
  scope: 'all-instances' | 'single-instance'
  instance?: string
  alpha: number
  paired: boolean
  equal_var: boolean
}

export function getTostCacheKey(datasetId: string, params: TostCacheParams): string {
  return `tost:${datasetId}:${stableSerialize(params)}`
}

export function getCachedTost(key: string): TOSTResult | undefined {
  return getAndTouch(tostCache, key)
}

export function setCachedTost(key: string, data: TOSTResult): void {
  setWithLimit(tostCache, key, data)
}

/**
 * Pareto study-scoped caches
 */
export function getParetoSummaryCacheKey(collectionName: string): string {
  return `paretoSummary:${collectionName}:`
}

export function getCachedParetoSummary(key: string): ParetoCollectionSummary | undefined {
  return getAndTouch(paretoSummaryCache, key)
}

export function setCachedParetoSummary(key: string, data: ParetoCollectionSummary): void {
  setWithLimit(paretoSummaryCache, key, data)
}

export function getParetoPlotCacheKey(collectionName: string, params: ParetoPlotRequest): string {
  const normalized = {
    ...params,
    algorithms: params.algorithms ? [...params.algorithms].sort() : undefined,
  }
  return `paretoPlot:${collectionName}:${stableSerialize(normalized)}`
}

export function getCachedParetoPlot(key: string): ParetoPlotResponse | undefined {
  return getAndTouch(paretoPlotCache, key)
}

export function setCachedParetoPlot(key: string, data: ParetoPlotResponse): void {
  setWithLimit(paretoPlotCache, key, data)
}

export function getParetoCoverageCacheKey(
  collectionName: string,
  instance: string,
  algorithms: string[],
  filterDominated: boolean
): string {
  return `paretoCoverage:${collectionName}:${stableSerialize({
    instance,
    algorithms: [...algorithms].sort(),
    filterDominated,
  })}`
}

export function getCachedParetoCoverage(key: string): ParetoCoverageResponse | undefined {
  return getAndTouch(paretoCoverageCache, key)
}

export function setCachedParetoCoverage(key: string, data: ParetoCoverageResponse): void {
  setWithLimit(paretoCoverageCache, key, data)
}

/**
 * Invalidate all or dataset-specific workspace caches
 */
export function clearWorkspaceCache(datasetId?: string): void {
  if (!datasetId) {
    for (const cache of DATASET_CACHES) {
      cache.clear()
    }
    return
  }

  const marker = `:${datasetId}:`
  for (const cache of DATASET_CACHES) {
    for (const key of cache.keys()) {
      if (key.includes(marker)) cache.delete(key)
    }
  }
}

/**
 * Invalidate all or collection-specific Pareto caches
 */
export function clearParetoCache(collectionName?: string): void {
  if (!collectionName) {
    paretoSummaryCache.clear()
    paretoPlotCache.clear()
    paretoCoverageCache.clear()
    return
  }

  const marker = `:${collectionName}:`
  for (const cache of [paretoSummaryCache, paretoPlotCache, paretoCoverageCache] as Map<
    string,
    unknown
  >[]) {
    for (const key of cache.keys()) {
      if (key.includes(marker)) cache.delete(key)
    }
  }
}
