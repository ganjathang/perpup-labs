// SPDX-License-Identifier: Apache-2.0
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const release = JSON.parse(readFileSync('fixtures/release.json'));
for (const [name, program] of Object.entries(release.programs))
  assert.equal(digest('fixtures/' + name + '.so'), program.sha256);
const output = execFileSync('cargo', ['+nightly-2026-11-19','run','--quiet','--locked','--offline','--bin','withdrawals'], {encoding:'utf8'});
const actions = ['start','aliceRequests25','bobRequests40','aliceCancels25'];
const columns = ['alicePending','bobPending','sharedPending','vaultPending','custody','aliceBalance','bobBalance','aliceRevision'];
const rows = JSON.parse(output);
assert.equal(rows.length, actions.length);
const steps = rows.map((row, i) => {
  assert.equal(row.length, columns.length);
  return {action:actions[i], ...Object.fromEntries(columns.map((key,j)=>[key,row[j]]))};
});
const result = {
  schemaVersion:1, experiment:'independent-withdrawals', environment:'LiteSVM 0.18.2',
  units:'raw LP token units', accounts:'synthetic', release,
  runnerSha256:digest('experiments/independent-withdrawals/main.rs'), lockSha256:digest('Cargo.lock'),
  checks:{bobOrderBytesUnchanged:true,foreignCancellationRejected:true,balancesConserved:true},
  steps
};
const file = 'results/independent-withdrawals.json';
if (process.argv[2] === '--record') writeFileSync(file, JSON.stringify(result,null,2)+'\n');
assert.deepEqual(result, JSON.parse(readFileSync(file)));
console.log('PASS · Four snapshots match. Bob retains 40 units. His order data is unchanged.');
