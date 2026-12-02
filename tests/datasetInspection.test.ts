import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  analyzeRowByRow,
  cleanProblematicRows,
  getCellValidationIssue,
  inspectDatasetStructure,
  saveRowEditsToCsv,
} from '../src/lib/datasetInspection'
import { detectDatasetIssues } from '../src/lib/datasetRepairs'

const VALID_CSV = [
  'algorithm,instance,metric,run_id,value,maximize',
  'NSGAII,ZDT1,HV,0,0.66,True',
  'NSGAII,ZDT1,HV,1,0.67,True',
  'MOEAD,ZDT1,HV,0,0.70,True',
  'MOEAD,ZDT1,HV,1,0.71,True',
].join('\n')

const BROKEN_CSV = [
  'algorithm,instance,metric,run_id,value,maximize',
  'NSGAII,ZDT1,HV,0,0.66,True',
  'NSGAII,ZDT1,HV,-2,not_a_num,maybe',
  'MOEAD,ZDT1,HV,0,0.70,True',
].join('\n')

describe('datasetInspection & datasetRepairs helpers', () => {
  it('recognizes valid tidy 6-column schema and rows', () => {
    const struct = inspectDatasetStructure(VALID_CSV)
    assert.equal(struct.isExactSchemaMatch, true)
    assert.equal(struct.isMissingEntireColumn, false)

    const rows = analyzeRowByRow(VALID_CSV)
    assert.equal(rows.isValid, true)
    assert.equal(rows.totalRows, 4)
    assert.equal(rows.problematicRowsCount, 0)

    const issues = detectDatasetIssues(VALID_CSV)
    assert.deepEqual(issues.missingColumns, [])
    assert.equal(issues.totalRows, 4)
  })

  it('detects corrupt cells, cleans invalid rows, and applies inline edits', () => {
    const rows = analyzeRowByRow(BROKEN_CSV)
    assert.equal(rows.isValid, false)
    assert.deepEqual(rows.problematicRowIndices, [2])

    const cleaned = cleanProblematicRows(BROKEN_CSV)
    assert.equal(cleaned.droppedRowsCount, 1)
    assert.equal(analyzeRowByRow(cleaned.cleanedCsv).isValid, true)

    const edited = saveRowEditsToCsv(BROKEN_CSV, {
      2: { run_id: '1', value: '0.68', maximize: 'True' },
    })
    assert.equal(analyzeRowByRow(edited).isValid, true)

    assert.notEqual(getCellValidationIssue('run_id', '-1'), null)
    assert.notEqual(getCellValidationIssue('value', 'abc'), null)
    assert.notEqual(getCellValidationIssue('maximize', 'nope'), null)
    assert.equal(getCellValidationIssue('value', '0.95'), null)
  })
})
