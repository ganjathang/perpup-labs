"""Instrument a trusted fixed harness, never Rust or Cargo files from a candidate."""
from build import HERE, WORK, PIN, sha, git
import os, subprocess, re, json

OPS = ['market','vault','depositFirst','depositAgain','request','cancel','withdraw']

def harness(positions=False):
    runner=WORK/('positions-runner' if positions else 'runner')
    (runner/'src').mkdir(exist_ok=True,parents=True)
    files={}
    for path in ['Cargo.lock','Cargo.toml','src/main.rs','src/boring_tests.rs']:
        content=git('show',PIN+':svm-runner/'+path).decode()
        if path.endswith('.rs'):
            content=content.replace('Keypair::new()', 'crate::fixture_key()')
        if path=='src/main.rs':
            marker='    (res.compute_units_consumed, wire)'
            if content.count(marker)!=1:
                raise RuntimeError('instrumentation mismatch')
            content=content.replace(marker,'    LAST.with(|m| m.set(Some((res.compute_units_consumed,wire,res.fee))));\n'+marker)
            content+='\n'+(HERE/'instrument.rs').read_text()
        if path=='src/boring_tests.rs':
            content+='\n'+(HERE/('positions.rs' if positions else 'scenario.rs')).read_text()
        files[path]=sha(content.encode())
        dest=runner/path
        if not dest.exists() or dest.read_text()!=content:
            dest.write_text(content)
    env=dict(PATH=os.environ['PATH'],HOME=os.environ['HOME'],TMPDIR=os.environ.get('TMPDIR','/tmp'),CARGO_BUILD_JOBS='4')
    out=subprocess.check_output(['cargo','+nightly-2026-11-19','test','--offline','--locked','--no-run','--message-format=json-render-diagnostics'],env=env,cwd=runner,timeout=900)
    binary,=[json.loads(line)['executable'] for line in out.splitlines() if json.loads(line).get('executable')]
    return binary,sha(json.dumps(files,sort_keys=True).encode())

def measure(binary,path):
    out=subprocess.check_output([binary,'--exact','boring_tests::labs_benchmark','--nocapture'],env={'LABS_ELFS':str(path)},cwd=WORK,timeout=60)
    values=re.findall(r'LABS (\w+) (\d+) (\d+) (\d+)',out.decode())
    if [v[0] for v in values]!=OPS:
        raise RuntimeError('missing operation')
    return {name:dict(cu=int(cu),bytes=int(wire),lamports=int(fee)) for name,cu,wire,fee in values}

if __name__=='__main__':
    print(harness())
