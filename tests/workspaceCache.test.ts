import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  clearWorkspaceCache,
  getCachedPower,
  getCachedProfiles,
  getCachedReproducibility,
  getPowerCacheKey,
  getProfilesCacheKey,
  getReproducibilityCacheKey,
  setCachedPower,
  setCachedProfiles,
  setCachedReproducibility,
} from '../src/lib/workspaceCache'
import {
  PerformanceProfilesResponse,
  PowerAnalysisResponse,
  ReproducibilityResponse,
} from '../src/api/types'

describe('workspaceCache', () => {
  it('stores, retrieves, and selectively invalidates dataset caches', () => {
    clearWorkspaceCache()

    const profKeyA = getProfilesCacheKey('bench_a.csv', 'HV', 0.05, false, 'holm')
    const profKeyB = getProfilesCacheKey('bench_b.csv', 'HV', 0.05, false, 'holm')
    const pwrKeyA = getPowerCacheKey('bench_a.csv', 'HV', 0.05, 0.8, 0.5, false)
    const reproKeyA = getReproducibilityCacheKey('bench_a.csv', 'HV', 0.05)

    const dummyProf = { metric: 'HV' } as unknown as PerformanceProfilesResponse
    const dummyPwr = { overall_power_health: 'Good' } as unknown as PowerAnalysisResponse
    const dummyRepro = { python_script: 'import saes' } as unknown as ReproducibilityResponse

    setCachedProfiles(profKeyA, dummyProf)
    setCachedProfiles(profKeyB, dummyProf)
    setCachedPower(pwrKeyA, dummyPwr)
    setCachedReproducibility(reproKeyA, dummyRepro)

    assert.equal(getCachedProfiles(profKeyA), dummyProf)
    assert.equal(getCachedPower(pwrKeyA), dummyPwr)
    assert.equal(getCachedReproducibility(reproKeyA), dummyRepro)

    // Selective invalidation clears bench_a.csv only
    clearWorkspaceCache('bench_a.csv')
    assert.equal(getCachedProfiles(profKeyA), undefined)
    assert.equal(getCachedPower(pwrKeyA), undefined)
    assert.equal(getCachedReproducibility(reproKeyA), undefined)
    assert.equal(getCachedProfiles(profKeyB), dummyProf)

    // Full invalidation
    clearWorkspaceCache()
    assert.equal(getCachedProfiles(profKeyB), undefined)
  })
})
