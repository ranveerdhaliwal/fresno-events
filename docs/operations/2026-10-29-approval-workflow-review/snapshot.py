from pathlib import Path
import importlib.util, json, sys, collections

OUT = Path(__file__).parent
spec = importlib.util.spec_from_file_location('authorized_ops', OUT.parent / '2026-10-24-promotion-review' / 'authorized-actions.py')
ops = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ops)
label = sys.argv[1]
assert label.replace('-', '').isalnum()
for table, select in [('event_candidates', '*'), ('events', '*,venues(name,address,city,lat,lng)')]:
    rows = []
    for offset in range(0, 100000, 1000):
        batch = ops.db(table, {'select': select, 'order': 'id', 'offset': str(offset), 'limit': '1000'})
        rows.extend(batch)
        if len(batch) < 1000: break
    (OUT / (label + '-' + table + '.json')).write_text(json.dumps(rows, indent=2) + '\n')
    print(table, len(rows), dict(collections.Counter(row['status'] for row in rows)), flush=True)
