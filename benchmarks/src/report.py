"""Generate a Markdown comparison of both independent profiles."""
import json
from build import WORK
from positions import compare, PROFILE

NAMES = dict(market='Create market',vault='Initialize vault',depositFirst='First deposit',
    depositAgain='Repeat deposit',request='Request',cancel='Cancel',withdraw='Settle',
    open='Open',increase='Increase',partialExit='Partial close',fullExit='Full close',
    initDestination='Initialize portfolio',withdrawSource='Withdraw collateral',
    depositDestination='Deposit collateral')

def render(flat, positions):
    ids=[r['commit'] for r in flat]
    if not ids or ids!=[r['commit'] for r in positions]:
        raise ValueError('mismatched timelines')
    out=['# Percolator Lean · LiteSVM measurements','',
         f'{len(ids)} consecutive revisions from `{ids[0][:8]}` through `{ids[-1][:8]}`. Three matching samples per operation and revision.',
         '', '## Transaction costs at the latest revision','',
         'Each block represents about 250 compute units. Bytes include signatures. Fees exclude rent and priority fees.','',
         '| Operation | Compute units | CU | Bytes | Lamports |','|---|---|---:|---:|---:|']
    for group in (positions,flat):
        for op,m in group[-1]['metrics'].items():
            bar='█'*round(m['cu']/250)
            out.append(f"| {NAMES[op]} | {bar} | {m['cu']:,} | {m['bytes']} | {m['lamports']:,} |")
    out+=['','## Capital use','',
          'One-sided open notional divided by total collateral of both traders. Fixed price 100 and combined collateral 400.','']
    for label,bps in zip(('Open','Increase','Partial close','Full close'),positions[-1]['notionalToCollateralBps']):
        out.append(f"- {label}  {'█'*(bps//500)} {bps/100:g}%")
    out+=['','The last three portfolio operations move flat collateral within one DEX. They do not prove cross-version migration or a fill at an inventory limit.',
          '', '## Changes between adjacent commits','',
          'Each cost increase is flagged, even below 5%. A decrease is shown separately. Changes describe this fixture only.','']
    changes=[]
    for group in (flat,positions):
        for a,b in zip(group,group[1:]):
            if a['fixtureSha256']!=b['fixtureSha256']:
                raise ValueError('fixture changed')
            for d in compare(b['metrics'],a['metrics']):
                changes.append(f"- {a['commit'][:8]} → {b['commit'][:8]} · {NAMES[d['operation']]} · {d['field']} {d['before']} → {d['after']} ({d['direction']})")
    out.extend(changes or ['No measured cost changed in either scenario.'])
    return '\n'.join(out)+'\n'

def generate():
    def read(directory, name):
        return json.loads((WORK/directory/(name+'.json')).read_text())
    ids=read(PROFILE,'index')['history']
    result=render([read('outbox',c) for c in ids],[read(PROFILE,c) for c in ids])
    path=WORK/'comparison.md'
    temp=path.with_suffix('.tmp')
    temp.write_text(result)
    temp.replace(path)

if __name__=='__main__':
    generate()
