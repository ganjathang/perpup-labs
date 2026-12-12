import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import run

class BenchmarkTests(unittest.TestCase):
    def setUp(self):
        for name,value in [('inputs',{}),('compile_programs',(Path('build'),{})),
                           ('measure',{op:{'cu':30,'bytes':300,'lamports':5000} for op in run.OPS})]:
            mock=patch.object(run,name,return_value=value)
            setattr(self,name,mock.start())
            self.addCleanup(mock.stop)

    def test_change_and_unrelated_fixture(self):
        first=run.sample('a','bin','f',None)
        second=run.sample('b','bin','f',first)
        self.assertEqual(second['delta']['request']['cu'],0)
        self.assertIsNone(run.changes(dict(second,fixtureSha256='new'), first))
        second['metrics']={'request':{'cu':23,'bytes':300,'lamports':5000},**{k:v for k,v in first['metrics'].items() if k!='request'}}
        self.assertEqual(run.changes(second,first)['request']['cu'],-7)

    def test_failed_build_has_no_numbers(self):
        self.compile_programs.side_effect=RuntimeError('local path must stay local')
        result=run.sample('b','bin','f',None)
        self.assertEqual(result['phase'],'build')
        self.assertNotIn('metrics',result)
        self.assertNotIn('local path',json.dumps(result))
        self.measure.assert_not_called()

    def test_inconsistent_repetitions(self):
        self.measure.side_effect=[{'a':1},{'a':2},{'a':1}]
        result=run.sample('b','bin','f',None)
        self.assertEqual(result['phase'],'execution')
        self.assertNotIn('samples',result)

    def test_history_retries_failure_and_preserves_success(self):
        head='b'*40
        with TemporaryDirectory() as tmp, patch.object(run,'OUT',Path(tmp)),patch.object(run,'GIT',Path(tmp)),patch.object(run,'harness',return_value=('bin','f')),patch.object(run,'git') as git:
            git.side_effect=[head.encode(),run.PIN.encode(),head.encode()]*3
            self.inputs.side_effect=[{},ValueError('compiler'),{}]
            self.assertTrue(run.run(offline=True))
            before=(Path(tmp)/(run.PIN+'.json')).read_bytes()
            self.assertEqual(json.loads((Path(tmp)/'latest.json').read_text())['status'],'failed')
            self.assertFalse(run.run(offline=True))
            self.assertFalse(run.run(offline=True))
            self.assertEqual(self.measure.call_count,6)
            self.assertEqual((Path(tmp)/(run.PIN+'.json')).read_bytes(),before)
            self.assertEqual(json.loads((Path(tmp)/'latest.json').read_text())['comparedWith'],run.PIN)

    def test_build_failure_is_shared_only_with_identical_inputs_in_one_run(self):
        failed=set()
        self.compile_programs.side_effect=TimeoutError()
        for rev in ('a','b'):
            self.assertEqual(run.sample(rev,'bin','f',None,failed)['phase'],'build')
        self.assertEqual(self.compile_programs.call_count,1)
        self.compile_programs.side_effect=None
        self.inputs.return_value={'source':b'new'}
        self.assertEqual(run.sample('c','bin','f',None,failed)['status'],'passed')
        self.inputs.return_value={}
        self.assertEqual(run.sample('b','bin','f',None,set())['status'],'passed')
        self.assertEqual(self.measure.call_count,6)
