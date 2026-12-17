"""Regenerate only the world layout inside game/assets.js (fast iteration on ps_world.py)."""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import ps_world as W
p = Path(__file__).resolve().parent / 'game' / 'assets.js'
a = p.read_text(); A = json.loads(a[len('window.PS_ASSETS='):-1])
A['world'] = W.generate()
missing = {pl[0] for pl in A['world']['places'] if pl[0] not in A['models']}
if missing: print('WARNING: placements reference models not exported:', sorted(missing))
p.write_text('window.PS_ASSETS=' + json.dumps(A, separators=(',', ':')) + ';')
print('world spliced:', len(A['world']['places']), 'placements')
