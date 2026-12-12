import unittest
from positions import OPS,parse,compare
from report import render

class PositionTests(unittest.TestCase):
    def setUp(self):
        self.raw=''.join(f'LABS {op} 1000 513 15000\n' for op in OPS)+'CAPITAL [2500, 7500, 5000, 0]\n'
    def test_incomplete_or_inconsistent(self):
        self.assertEqual(len(parse(self.raw)['metrics']),7)
        for text in (self.raw.replace('open','close'),self.raw.replace('513','1300'),
                     self.raw.replace('7500','5000'),self.raw.split('CAPITAL')[0]):
            with self.assertRaises(ValueError):
                parse(text)
    def test_direction_and_fixture(self):
        a=dict(commit='a'*40,fixtureSha256='f',**parse(self.raw))
        b=dict(commit='b'*40,fixtureSha256='f',**parse(self.raw))
        b['metrics']['open'].update(cu=1001,bytes=512)
        self.assertEqual([x['direction'] for x in compare(b['metrics'],a['metrics'])],['regression','decrease'])
        self.assertIn('1000 → 1001 (regression)',render([a,b],[a,b]))
        self.assertIn('No measured cost changed',render([a],[a]))
        b['fixtureSha256']='new'
        with self.assertRaises(ValueError):
            render([a,b],[a,b])
