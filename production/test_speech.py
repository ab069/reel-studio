"""Fast checks for speech timing and word comparison. No models. Run: python production/test_speech.py"""
from narrate import retime
from hear import differences
b = {'duration': 12, 'beats': [{'at': 0}, {'at': 3, 'gap': 1.0}, {'at': 6}, {'at': 9}],
     'sfx': [{'at': 3.5, 'sound': 'pop'}, {'at': 11.9, 'sound': 'bell'}]}
retime(b, [1.2, 2.0, None, .4])
assert [x['at'] for x in b['beats']] == [0, 2.2, 4.55, 7.9], b
assert b['duration'] == 11 and b['sfx'][0]['at'] == 2.7 and b['sfx'][1]['at'] == 10.8, b
assert differences('Crumbs, on your chin.', 'crumbs on your chin') == (1.0, [])
assert differences('one two three', 'one four three')[1] == [('two', 'four')]
print('speech checks ok')
