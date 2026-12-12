// SPDX-License-Identifier: Apache-2.0
// Run from the extracted source package. Read-only Devnet RPC via the Solana CLI.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,existsSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const fixtures=new URL('./fixtures/',import.meta.url);
const release=JSON.parse(readFileSync(new URL('release.json',fixtures)));
assert.equal(release.cluster,'devnet');
const temp=mkdtempSync(join(tmpdir(),'labs-inputs-'));
const verified=new Map();
try{
  for(const name of ['launch','vault']){
    const {program,sha256}=release.programs[name];
    assert.match(program,/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
    const target=new URL(name+'.so',fixtures);
    const cached=existsSync(target);
    const path=cached?target:join(temp,name+'.so');
    if(!cached)execFileSync('solana',['program','dump','--url','https://api.devnet.solana.com',program,path],{timeout:45000});
    const bytes=readFileSync(path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,
      name+' does not match the recorded release. Stop and obtain the exact archived build.');
    if(!cached)verified.set(target,bytes);
  }
  for(const [target,bytes] of verified)writeFileSync(target,bytes,{flag:'wx'});
  console.log('Verified both program digests.');
}finally{rmSync(temp,{recursive:true,force:true});}
