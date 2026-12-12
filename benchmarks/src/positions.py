"""Measure direct trades and a flat collateral transfer, separately from the vault series."""
import json, re, subprocess
from build import WORK, sha
from runner import harness

OPS = ('open','increase','partialExit','fullExit','initDestination','withdrawSource','depositDestination')
FIELDS = ('cu','bytes','lamports')
PROFILE = 'direct-positions-v1'

def parse(output):
    rows = re.findall(r'^LABS (\w+) (\d+) (\d+) (\d+)$', output, re.M)
    if tuple(row[0] for row in rows) != OPS:
        raise ValueError('incomplete transaction series')
    metrics = {name:dict(zip(FIELDS,map(int,values))) for name,*values in rows}
    if any(min(row.values())<=0 or row['bytes']>1232 for row in metrics.values()):
        raise ValueError('invalid transaction measurement')
    ratios, = re.findall(r'^CAPITAL (\[.*\])$', output, re.M)
    if json.loads(ratios) != [2500,7500,5000,0]:
        raise ValueError('unexpected notional or collateral')
    return dict(metrics=metrics,notionalToCollateralBps=json.loads(ratios))

def sample(binary, directory):
    text = subprocess.check_output([binary,'--exact','boring_tests::labs_positions','--nocapture'],
        text=True, env={'LABS_ELFS':str(directory)}, cwd=WORK, timeout=60)
    return parse(text)

def compare(metrics, previous):
    return [dict(operation=op,field=k,before=before,after=metrics[op][k],
                 direction='regression' if metrics[op][k]>before else 'decrease')
            for op,row in metrics.items() for k,before in previous[op].items()
            if metrics[op][k]!=before]

def measure_series(source, destination, verify=False):
    from run import save
    destination.mkdir(parents=True,exist_ok=True)
    index=json.loads((source/'index.json').read_text())
    binary,fixture=harness(True)
    rows=[]
    for entry in index['history']:
        commit=entry['commit']
        if not re.fullmatch('[a-f0-9]{40}',commit) or entry['status']!='passed':
            raise ValueError('unverified baseline')
        base=json.loads((source/(commit+'.json')).read_text())
        key=base['buildKey']
        if base['commit']!=commit or base['status']!='passed' or not re.fullmatch('[a-f0-9]{64}',key):
            raise ValueError('invalid build')
        path=destination/(commit+'.json')
        old=json.loads(path.read_text()) if path.exists() else None
        if not old or verify:
            program=WORK/key
            if sha((program/'core.so').read_bytes())!=base['programs']['core']:
                raise ValueError('program mismatch')
            samples=[sample(binary,program) for _ in range(3)]
        else:
            samples=old['samples']
        if len(samples)!=3 or any(s!=samples[0] for s in samples):
            raise ValueError('inconsistent simulation')
        metrics=samples[0]['metrics']
        item=dict(profile=PROFILE,fixtureSha256=fixture,commit=commit,core=base['programs']['core'],
                  samples=samples,**samples[0],comparedWith=rows[-1]['commit'] if rows else None,
                  changes=compare(metrics,rows[-1]['metrics']) if rows else [])
        if old and item!=old:
            raise ValueError('series changed, check fixture and samples')
        if not old:
            save(path,item)
        rows.append(item)
    save(destination/'index.json',dict(profile=PROFILE,history=[row['commit'] for row in rows]))
    return rows

if __name__=='__main__':
    import sys
    rows=measure_series(WORK/'outbox',WORK/PROFILE,'--verify' in sys.argv)
    print(len(rows),rows[-1]['commit'],sum(len(r['changes']) for r in rows),'changes')
