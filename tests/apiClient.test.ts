import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { SaesApiClient } from '../src/api/client'

describe('SaesApiClient', () => {
  it('manages core and AI service base URLs cleanly', () => {
    const client = new SaesApiClient('http://127.0.0.1:8060', 'http://127.0.0.1:8070')
    assert.equal(client.getBaseUrl(), 'http://127.0.0.1:8060')
    assert.equal(client.getAiBaseUrl(), 'http://127.0.0.1:8070')

    client.setBaseUrl('http://localhost:9060')
    client.setAiBaseUrl('http://localhost:9070')
    assert.equal(client.getBaseUrl(), 'http://localhost:9060')
    assert.equal(client.getAiBaseUrl(), 'http://localhost:9070')

    client.resetAiBaseUrl()
    assert.equal(client.getAiBaseUrl(), 'http://127.0.0.1:8070')
  })

  it('calls backend bundled, inspect, repair, and validate endpoints with expected payloads', async () => {
    const client = new SaesApiClient()
    const calls: Array<{ method: string; url: string; body?: unknown }> = []

    const fakeAxios = {
      get: async (url: string) => {
        calls.push({ method: 'GET', url })
        if (url === '/api/v1/datasets/bundled') {
          return {
            data: [{ name: 'swarmintelligence', filename: 'swarmintelligence.csv', description: 'demo' }],
          }
        }
        if (url === '/api/v1/plugins/pareto/bundled') {
          return {
            data: [
              {
                name: 'zdt_biobjective_fronts',
                filename: 'zdt_biobjective_fronts.csv',
                title: 'ZDT Bi-Objective Fronts (2D)',
                description: '2D ZDT fronts',
                n_objectives: 2,
                instances: ['ZDT1', 'ZDT3'],
                algorithms: ['MOEA/D', 'NSGA-II', 'SPEA2'],
                n_runs: 15,
              },
            ],
          }
        }
        return { data: { status: 'ok', version: '2.1.1', service: 'saes-api' } }
      },
      post: async (url: string, body?: unknown) => {
        calls.push({ method: 'POST', url, body })
        if (url === '/api/v1/plugins/pareto/collections/bundled') {
          return {
            data: {
              name: 'zdt_biobjective_fronts',
              instances: ['ZDT1', 'ZDT3'],
              algorithms: ['MOEA/D', 'NSGA-II', 'SPEA2'],
              total_fronts: 90,
              total_points: 4901,
              reference_instances: ['ZDT1', 'ZDT3'],
              instance_details: {},
            },
          }
        }
        if (url === '/api/v1/datasets/inspect') {
          return {
            data: {
              is_valid: true,
              headers: ['algorithm', 'instance', 'metric', 'run_id', 'value', 'maximize'],
              required_columns: ['algorithm', 'instance', 'metric', 'run_id', 'value', 'maximize'],
              missing_columns: [],
              suggested_mapping: {},
              total_rows: 4,
              valid_rows: 4,
              problematic_rows: 0,
              problematic_row_indices: [],
              issues: [],
            },
          }
        }
        if (url === '/api/v1/datasets/repair') {
          return {
            data: {
              repaired_csv: 'a,b\n1,2\n',
              dropped_rows: 1,
              edited_cells: 0,
              applied_mapping: {},
              remaining_issues: 0,
              is_valid: true,
            },
          }
        }
        return { data: { is_valid: true, error_count: 0, warning_count: 0, issues: [] } }
      },
    }

    // Inject fake axios transport on the private client field for deterministic offline unit tests
    ;(client as unknown as { client: typeof fakeAxios }).client = fakeAxios

    const health = await client.getHealth()
    assert.equal(health.status, 'ok')

    const bundled = await client.listBundledDatasets()
    assert.equal(bundled.length, 1)
    assert.equal(bundled[0].name, 'swarmintelligence')

    const insp = await client.inspectCsv('algorithm,instance,metric,run_id,value,maximize\n')
    assert.equal(insp.is_valid, true)

    const rep = await client.repairCsv({ content: 'raw', drop_invalid_rows: true })
    assert.equal(rep.dropped_rows, 1)

    const val = await client.validateDatasetFromPath('bench.csv')
    assert.equal(val.is_valid, true)

    const bundledPareto = await client.listBundledParetoCollections()
    assert.equal(bundledPareto.length, 1)
    assert.equal(bundledPareto[0].name, 'zdt_biobjective_fronts')

    const loadedPareto = await client.loadBundledParetoCollection('zdt_biobjective_fronts')
    assert.equal(loadedPareto.name, 'zdt_biobjective_fronts')

    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /health',
        'GET /api/v1/datasets/bundled',
        'POST /api/v1/datasets/inspect',
        'POST /api/v1/datasets/repair',
        'POST /api/v1/datasets/bench.csv/validate',
        'GET /api/v1/plugins/pareto/bundled',
        'POST /api/v1/plugins/pareto/collections/bundled',
      ]
    )
  })
})
