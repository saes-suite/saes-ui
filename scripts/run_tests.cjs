#!/usr/bin/env node
/**
 * Compile TypeScript unit tests with tsc and execute them via Node's built-in test runner.
 */

const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const rootDir = path.resolve(__dirname, '..')
const outDir = path.join(rootDir, '.test-dist')
const tscBin = path.join(
  rootDir,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'tsc.cmd' : 'tsc'
)

function collectTests(dir) {
  const results = []
  if (!fs.existsSync(dir)) return results
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectTests(full))
    } else if (entry.name.endsWith('.test.js')) {
      results.push(full)
    }
  }
  return results
}

try {
  fs.rmSync(outDir, { recursive: true, force: true })
  execFileSync(tscBin, ['-p', path.join(rootDir, 'tsconfig.test.json')], {
    cwd: rootDir,
    stdio: 'inherit',
  })
  fs.writeFileSync(path.join(outDir, 'package.json'), JSON.stringify({ type: 'commonjs' }))

  const testFiles = collectTests(path.join(outDir, 'tests'))
  if (testFiles.length === 0) {
    throw new Error('No compiled *.test.js files found in .test-dist/tests')
  }

  execFileSync(process.execPath, ['--test', ...testFiles], {
    cwd: rootDir,
    stdio: 'inherit',
  })
} finally {
  fs.rmSync(outDir, { recursive: true, force: true })
}
