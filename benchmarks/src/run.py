"""Append one LiteSVM report per first-parent commit. No live keys or deployments."""
import argparse, datetime, fcntl, json, os, subprocess, sys
from build import HERE, GIT, WORK, PIN, COMPILER, git, inputs, compile_programs, sha
from runner import harness, measure, OPS

URL='https://github.com/aeyakovenko/percolator-lean.git'
OUT=WORK/'outbox'

FIELDS=['cu','bytes','lamports']
REPEATS=3

def save(path,data):
    temp=path.with_suffix('.tmp')
    temp.write_text(json.dumps(data,indent=2)+'\n')
    os.replace(temp,path)

def changes(now,previous):
    if not previous or previous['fixtureSha256']!=now['fixtureSha256']:
        return None
    return {op:{k:now['metrics'][op][k]-previous['metrics'][op][k] for k in FIELDS} for op in OPS}

def sample(commit, binary, fixture, previous, failed_builds=None):
    report=dict(schemaVersion=1,commit=commit,harnessCommit=PIN,fixtureSha256=fixture,
                measuredAt=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
                environment='LiteSVM 0.18.2',profile='upstream-flat-v1')
    phase='inputs'
    try:
        modules=inputs(commit)
        report['compiler']=COMPILER
        phase='build'
        key=tuple(sorted((name,sha(src)) for name,src in modules.items()))
        if failed_builds is not None and key in failed_builds:
            raise RuntimeError('same inputs already failed this run')
        try:
            path,hashes=compile_programs(modules)
        except (ValueError,RuntimeError,KeyError,OSError,subprocess.SubprocessError):
            if failed_builds is not None:
                failed_builds.add(key)
            raise
        report.update(buildKey=path.name,programs=hashes)
        phase='execution'
        rows=[measure(binary,path) for _ in range(REPEATS)]
        if any(row!=rows[0] for row in rows):
            raise ValueError('inconsistent')
        report.update(status='passed',metrics=rows[0],samples=rows)
        report['delta']=changes(report,previous)
        report['comparedWith']=previous['commit'] if report['delta'] else None
    except (ValueError,RuntimeError,KeyError,OSError,subprocess.SubprocessError) as err:
        print(commit,phase,type(err).__name__,file=sys.stderr)
        report.update(status='failed',phase=phase)
    return report

def run(offline=False, verify=False):
    if not GIT.exists():
        if offline:
            raise RuntimeError('missing offline Git cache')
        subprocess.run(['git','clone','--bare','--no-tags','--single-branch','--branch','main',URL,GIT],check=True)
    if not offline:
        git('fetch','--no-tags',URL,'refs/heads/main:refs/heads/main')
    head=git('rev-parse','refs/heads/main').decode().strip()
    if PIN not in git('rev-list','--first-parent',head).decode().splitlines():
        raise RuntimeError('upstream history no longer contains anchor')
    commits=[PIN]+git('rev-list','--first-parent','--reverse',PIN+'..'+head).decode().splitlines()
    OUT.mkdir(exist_ok=True)
    index=OUT/'index.json'
    if index.exists() and json.loads(index.read_text())['latest'] not in commits:
        raise RuntimeError('refusing to roll back history')
    binary,fixture=harness()
    previous=None
    history=[]
    failed_builds=set()
    for commit in commits:
        target=OUT/(commit+'.json')
        old=json.loads(target.read_text()) if target.exists() else None
        if old and old['status']=='passed':
            if old['commit']!=commit or old['fixtureSha256']!=fixture:
                raise RuntimeError('report identity mismatch, use a new series')
            report=old
            # A recovered predecessor changes only the comparison of the next
            # unpublished report. Never replace a successful measurement.
            delta=changes(old,previous)
            reference=previous['commit'] if delta else None
            if old.get('comparedWith')!=reference:
                report=dict(old,comparedWith=reference,delta=delta)
                save(target,report)
            if verify:
                check=sample(commit,binary,fixture,previous)
                if any(check.get(k)!=old.get(k) for k in ['programs','samples','status','metrics','delta','comparedWith']):
                    raise RuntimeError('reproduction mismatch '+commit)
        else:
            report=sample(commit,binary,fixture,previous,failed_builds)
            if report['status']=='passed' or not old:
                save(target,report)
            elif old['phase']!=report['phase']:
                save(target,report)
            else:
                report=old
        if report['status']=='passed':
            previous=report
        history.append(dict(commit=commit,status=report['status']))
        print(commit[:8],report['status'],report.get('phase',''))
    save(OUT/'latest.json',report)
    save(index,dict(schemaVersion=1,latest=head,history=history))
    return any(item['status']!='passed' for item in history)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--offline',action='store_true')
    parser.add_argument('--verify',action='store_true')
    args=parser.parse_args()
    WORK.mkdir(exist_ok=True,parents=True)
    with (WORK/'run.lock').open('w') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        sys.exit(int(run(args.offline,args.verify)))
