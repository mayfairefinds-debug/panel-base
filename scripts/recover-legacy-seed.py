"""Extract literal seed records without importing or executing legacy Python.
Usage: python3 scripts/recover-legacy-seed.py PATH > staged-seed.json
Output is reference data for explicit review, never player state or mechanics.
"""
import ast
import hashlib
import json
import pathlib
import sys


def recover(path):
    raw = pathlib.Path(path).read_bytes()
    if len(raw) > 2_000_000:
        raise ValueError('Seed file exceeds recovery bound')
    tree = ast.parse(raw)
    allowed = {'SEED_TYPES', 'SEED_ABILITIES', 'SEED_BUILDINGS',
               'SEED_SHOP_TEMPLATES', 'SEED_AI_POOL', 'SEED_ACHIEVEMENTS'}
    groups = {}
    for statement in tree.body:
        if not isinstance(statement, ast.Assign):
            continue
        for target in statement.targets:
            if isinstance(target, ast.Name) and target.id in allowed:
                if target.id in groups:
                    raise ValueError('Duplicate seed assignment: ' + target.id)
                # literal_eval rejects calls, imports, comprehensions and attribute access.
                groups[target.id] = ast.literal_eval(statement.value)
    if not groups:
        raise ValueError('No supported literal seed collections')
    records, diagnostics, identities = [], [], set()
    for group, rows in groups.items():
        if not isinstance(rows, list) or len(rows) > 1000:
            raise ValueError('Invalid seed collection ' + group)
        for index, row in enumerate(rows):
            if not isinstance(row, dict):
                raise ValueError('Seed record must be a dictionary')
            key = row.get('id', row.get('key', row.get('name')))
            if not isinstance(key, str) or not key:
                key = 'row-' + str(index)
                diagnostics.append(group + ': row has no stable legacy ID at ' + str(index))
            identity = group + ':' + key
            if identity in identities:
                raise ValueError('Duplicate seed identity ' + identity)
            identities.add(identity)
            records.append({'sourceId': identity, 'collection': group, 'legacyId': key, 'data': row})
    ability_ids = {str(r['legacyId']) for r in records if r['collection'] == 'SEED_ABILITIES'}
    for record in records:
        for ref in record['data'].get('ability_pool', []):
            if ref not in ability_ids:
                diagnostics.append(record['sourceId'] + ': unresolved ability ' + str(ref))
    return {'format': 'panelbase-legacy-seed-stage', 'version': 1,
            'sourceHash': hashlib.sha256(raw).hexdigest(), 'records': records,
            'diagnostics': diagnostics,
            'boundary': 'Reference data only; no battle, XP, specialization or runtime rules adopted. Sprite paths are unresolved references, not permission to import assets.'}


if __name__ == '__main__':
    try:
        print(json.dumps(recover(sys.argv[1]), ensure_ascii=False, allow_nan=False, indent=2))
    except (ValueError, SyntaxError, IndexError, OSError) as error:
        sys.exit('Recovery rejected: ' + str(error))
