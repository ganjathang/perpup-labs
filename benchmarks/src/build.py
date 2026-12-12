"""Build only the fixed executable import graph. Never run candidate build scripts."""
import hashlib, json, os, subprocess, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
CACHE = HERE.parent / '.build'
GIT = CACHE / 'labs-upstream.git'
WORK = CACHE / 'labs-bench'
PIN = '8b17ebc624cfa87203f80e9bf97de523aca59d0b'
COMPILER = '0a4ed4d6cadd6152663a6fed441214e83908bf89'
LEAN = CACHE / 'candidate/toolchain'
SVM = (CACHE / 'upgrade-8b17-source/.lake/packages/lean-svm').resolve()
MODULES = 'Layout TypedAccounts Core.Kernels Core.SimpleOps Core.VaultOps Core.TradeAndLiqOps Core.Dispatch OracleAdapter OracleAmmMatcher PercolatorVault'.split()
TARGETS = {'core':'Core.Dispatch','matcher':'OracleAmmMatcher','vault':'PercolatorVault'}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def git(*args):
    return subprocess.check_output(['git','-C',GIT,*args], timeout=120)

def inputs(commit):
    if git('show', commit+':lean-toolchain').strip()!=b'leanprover/lean4:v4.36.0':
        raise ValueError('toolchain')
    packages=json.loads(git('show',commit+':lake-manifest.json'))['packages']
    if len(packages)!=1 or packages[0]['rev']!=COMPILER:
        raise ValueError('compiler')
    return {m:git('show',commit+':Percolator/'+m.replace('.','/')+'.lean') for m in MODULES}

def compile_programs(modules):
    binary=SVM/'.lake/build/bin/lean-svm'
    if subprocess.check_output(['git','-C',SVM,'rev-parse','HEAD']).decode().strip()!=COMPILER:
        raise RuntimeError('wrong local compiler')
    subprocess.run(['git','-C',SVM,'diff','--quiet','HEAD','--'],check=True)
    identity={m:sha(src) for m,src in modules.items()}
    identity.update(compiler=sha(binary.read_bytes()),lean=sha((LEAN/'bin/lean').read_bytes()),builder=sha(Path(__file__).read_bytes()))
    key=sha(json.dumps(identity,sort_keys=True).encode())
    dest=WORK/key
    if not dest.exists():
        with tempfile.TemporaryDirectory(dir=WORK) as tmp:
            root=Path(tmp)
            env=dict(HOME=tmp, TMPDIR=tmp, PATH=str(LEAN/'bin')+':/usr/bin:/bin', LEAN_PATH=f'{root}:{SVM}/.lake/build/lib/lean')
            profile='''(version 1)(deny default)(import "system.sb")(allow process* sysctl-read mach-lookup file-read-metadata file-map-executable)
              (allow file-read* (subpath "/usr") (subpath "/System") (subpath "/Library") (subpath "/dev") (subpath "/private/var/db") (subpath "/bin")
              (subpath (param "LEAN")) (subpath (param "SVM")) (subpath (param "ROOT")))
              (allow file-write* (subpath (param "ROOT")) (literal "/dev/null"))'''
            def run(*cmd):
                subprocess.run(['sandbox-exec','-D','ROOT='+tmp,'-D','LEAN='+str(LEAN),'-D','SVM='+str(SVM/'.lake/build'),'-p',profile,*cmd],
                               env=env,cwd=root,check=True,timeout=900 if cmd[0]==binary else 240)
            for name,src in modules.items():
                path=root/'Percolator'/(name.replace('.','/')+'.lean')
                path.parent.mkdir(parents=True,exist_ok=True)
                path.write_bytes(src)
                run(LEAN/'bin/lean','-o',path.with_suffix('.olean'),path)
            for name,module in TARGETS.items():
                entry=module.removesuffix('.Dispatch')
                run(binary,'build','Percolator.'+module,'Percolator.'+entry+'.entrypoint','--certify','-o',root/(name+'.so'))
            for name in TARGETS:
                path=root/(name+'.so')
                if path.is_symlink() or not path.is_file() or path.stat().st_size>2**22:
                    raise RuntimeError('invalid program output')
            (root/'hashes.json').write_text(json.dumps({n:sha((root/(n+'.so')).read_bytes()) for n in TARGETS}))
            root.rename(dest)
    hashes=json.loads((dest/'hashes.json').read_text())
    if hashes!={n:sha((dest/(n+'.so')).read_bytes()) for n in TARGETS}:
        raise RuntimeError('cached ELF mismatch')
    return dest,hashes

if __name__=='__main__':
    WORK.mkdir(exist_ok=True)
    print(compile_programs(inputs(PIN)))
