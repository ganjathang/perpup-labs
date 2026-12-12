"""Reproduce the accounting checks and Lean Proofs model package without a signer."""
import gzip, io, re, shutil, tarfile
from pathlib import Path
import tempfile, hashlib, subprocess, os, json, sys

HERE=Path(__file__).resolve().parent

def require(cond,message):
    if not cond:
        raise ValueError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

CHECKER='148332da1cbdf44c31bf00677afaafb038bf62a0'
PINS={'envs.json':'4cd39f02039ddeb739f653883a6bc380563069208b8c23968443244838cb3136',
      'common.mjs':'c1eaa3137ca2ff6bdf60f339e67763369b40b3eaba5b4b4a2465c9a8f52ca4d4',
      'Compare.lean':'5698f4527a7f582bc1fe138105789c124d13116cd5213305bcdebc69bcba1eab'}
PACKAGES={'statement':['Bounty.lean','Bounty/Sanity.lean','README.md','bounty.json'],
          'solution':['Solution.lean']}


def archive(name):
    stream=io.BytesIO()
    with tarfile.open(fileobj=stream,mode='w',format=tarfile.USTAR_FORMAT) as tar:
        for path in PACKAGES[name]:
            data=(HERE/name/path).read_bytes()
            info=tarfile.TarInfo(path)
            info.size=len(data)
            tar.addfile(info,io.BytesIO(data))
    return gzip.compress(stream.getvalue(),mtime=0)

def literal(values):
    return '⟨'+','.join(map(str,values))+'⟩'

def examples(rows):
    lines=['import Bounty','import WalletReservations','open Bounty']
    history=json.loads((HERE/'history.json').read_bytes())
    for market in ('SOL','TRUMP'):
        states=history[market]
        require([r['action'] for r in states]==['buy','withdrawal-request','withdrawal-cancel',
                'withdrawal-request','withdrawal-settle'],'unexpected historical sequence')
        for prev,curr in zip(states,states[1:]):
            free,pending=int(prev['availableLpRaw']),int(prev['pendingLpRaw'])
            next_free,next_pending=int(curr['availableLpRaw']),int(curr['pendingLpRaw'])
            op=curr['action']
            burned=0
            if op=='withdrawal-request':
                action=f'(.request {next_pending})'
            elif op=='withdrawal-cancel':
                action='.cancel'
            else:
                burned=pending-next_pending
                action=f'(.settle {burned})'
            lines.append(f'example : WalletReservations.transition ⟨{free},{pending},0⟩ {action} = some ⟨{next_free},{next_pending},{burned}⟩ := by decide')
    for row in rows:
        a,b=row['before'],row['after']
        require(all(len(s)==12 and all(type(x)==int and 0<=x<2**64 for x in s) for s in (a,b)),'bad account field')
        require(row['owner'] in (0,1) and row['op'] in (17,18),'unknown operation')
        i=row['owner']*3
        j=3-i
        require(a[j:j+3]==b[j:j+3],'other wallet changed')
        require(row['accepted'] or a==b,'failed operation changed state')
        for s in (a,b):
            require(s[7]==s[1]+s[4] and s[6]+s[0]+s[3]==s[8],'aggregate mismatch')
        request='true' if row['op']==17 else 'false'
        args=' '.join(str(row[k]) for k in ('signer','owner','revision','amount'))
        end=f"some ({literal(b[i:i+3])},{literal(b[6:])})" if row['accepted'] else 'none'
        lines.append(f"example : step {literal(a[i:i+3])} {literal(a[6:])} {args} {request} = {end} := by decide")
    return '\n'.join(lines)+'\n'

def check(checkout,rows):
    require(subprocess.check_output(['git','-C',checkout,'rev-parse','HEAD'],text=True).strip()==CHECKER,'wrong checker commit')
    checker=checkout/'checker'
    for name,pin in PINS.items():
        require(sha((checker/name).read_bytes())==pin,'checker source mismatch')
    env=dict(os.environ)
    data=json.loads((HERE/'statement/bounty.json').read_text())
    release=json.loads((HERE.parent/'fixtures/release.json').read_bytes())
    expected=json.loads((HERE/'proof.json').read_bytes())
    require(data['program']==release['programs']['launch']['program'] and data['cluster']==release['cluster'],'wrong target')
    spec,=json.loads((checker/'envs.json').read_text())
    require(data['env']==spec['name'],'environment mismatch')
    archives={}
    with tempfile.TemporaryDirectory() as temp:
        wd=Path(temp)
        env['LEAN_PATH']=temp
        def run(*cmd):
            return subprocess.check_output(cmd,cwd=wd,env=env,text=True,timeout=180).strip()
        require('version 4.36.0,' in run('lean','--version'),'toolchain changed')
        for name in PACKAGES:
            blob=archive(name)
            path=wd/(name+'.tar.gz')
            path.write_bytes(blob)
            cmd='unpack-package' if name=='statement' else 'unpack-archive'
            result=run('node',checker/'common.mjs',cmd,path,name)
            if name=='statement':
                manifest=result
                require(re.fullmatch('[a-f0-9]{64}',manifest),'invalid statement hash')
            run('node',checker/'common.mjs','lint',name)
            shutil.copytree(wd/name,wd,dirs_exist_ok=True)
            archives[name]=sha(blob)
        shutil.copy(HERE/'WalletReservations.lean',wd)
        shutil.copy(HERE/'Bridge.lean',wd)
        require(examples(rows)==(HERE/'Cases.lean').read_text(),'evidence mismatch')
        shutil.copy(HERE/'Cases.lean',wd)
        for module in ('Bounty','Bounty/Sanity','Solution','WalletReservations','Bridge','Cases'):
            run('lean','-DwarningAsError=true','-o',module+'.olean',module+'.lean')
        for proposition in ('Bounty.Target','¬ Bounty.Target'):
            (wd/'Probe.lean').write_text('import Bounty\nexample : '+proposition+' := by\n  try unfold Bounty.Target\n  first | decide | trivial | simp | omega | grind\n')
            probe=subprocess.run(['lean','Probe.lean'],cwd=wd,env=env,capture_output=True,text=True,timeout=120)
            require(probe.returncode==1 and 'error' in probe.stdout,'unexpected vacuity probe result')
        for path,module,names in [('statement','Bounty',['Bounty.Target']),
            ('solution','Solution',['Solution.target','Bounty.Target']),
            ('satisfiable','Bounty.Sanity',['Bounty.Sanity.satisfiable']),
            ('discriminates','Bounty.Sanity',['Bounty.Sanity.discriminates']),
            ('bridge','Bridge',['Bridge.request_refines','Bridge.cancel_refines','Bridge.settle_refines'])]:
            out=wd/(path+'.ndjson')
            with out.open('wb') as stream:
                subprocess.run(['leanexport',module,'--',*names],env=env,cwd=wd,check=True,stdout=stream,timeout=180)
            config=dict(export_file_path=str(out),permitted_axioms=['propext','Classical.choice','Quot.sound'],
                unpermitted_axiom_hard_error=True,nat_extension=True,string_extension=True,
                pp_declars=[names[-1]],pp_to_stdout=True,print_success_message=True)
            (wd/'nanoda.json').write_text(json.dumps(config))
            require('Lean default kernel accepts the solution' in run('leanchecker','--from-export',out),'kernel rejection')
            require(re.search(r'Checked \d+ declarations with no (typechecker )?errors',run('nanoda_bin','nanoda.json')),'nanoda rejection')
        for args in [[],['solution.ndjson']]:
            require(run('lean','--run',checker/'Compare.lean','statement.ndjson',*args).endswith('compare: accept'),'target mismatch')
    require(archives==expected['archives'] and manifest==expected['statementHash'],'package drift')
    require(sha(json.dumps(rows,sort_keys=True).encode())==expected['traceSha256'],'trace drift')
    require(expected['release']==release['sourceCommit'] and expected['checker']==CHECKER,'revision drift')
    require(expected['level']=='model' and expected['hostedVerdict'] is None and expected['bytecodeProof'] is False,'scope drift')
    require(expected['cases']==len(rows)==16 and expected['accepted']==sum(r['accepted'] for r in rows)==9,'case count drift')
    require(expected['programs']=={k:v['sha256'] for k,v in release['programs'].items()},'program drift')
    print('Local model checks passed',manifest)

if __name__=='__main__':
    check(Path(sys.argv[1]).resolve(),json.loads((HERE/'trace.json').read_bytes()))
