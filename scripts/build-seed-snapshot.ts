import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildCaseOrders, buildCasePatients, buildOfflinePatients } from '../lib/data/cases'

/**
 * Emits the demo snapshot from the graduation-project case files in
 * lib/data/cases.json. No random data: the same 14 cases on every build.
 */
function main() {
  const patients = buildCasePatients()
  const orders = buildCaseOrders(patients)
  const offline = buildOfflinePatients(patients)

  const directory = join(process.cwd(), 'lib', 'data')
  mkdirSync(directory, { recursive: true })
  writeFileSync(join(directory, 'seed-full.json'), `${JSON.stringify({ generatedAt: new Date().toISOString(), patients, orders }, null, 2)}\n`)
  writeFileSync(join(directory, 'seed-offline.json'), `${JSON.stringify(offline, null, 2)}\n`)
  process.stdout.write(`Wrote ${patients.length} patients and ${orders.length} orders.\n`)
}

main()
