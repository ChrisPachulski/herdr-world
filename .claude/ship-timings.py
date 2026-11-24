# Prints minutes per stage of a finished ship-treatment workflow, from its saved record
# (~/.claude/projects/<slug>/workflows/<runId>.json) or a task output file.
import json
import sys


def load(path: str) -> dict:
    text = open(path).read()
    data = json.loads(text[text.find('{'):text.rfind('}') + 1])
    return data


def stages(data: dict) -> list[tuple[str, float, float]]:
    progress = data.get('workflowProgress') or next((v for v in data.values() if isinstance(v, list) and v and isinstance(v[0], dict) and v[0].get('type', '').startswith('workflow_')), [])
    agents = [a for a in progress if a.get('type') == 'workflow_agent' and a.get('startedAt')]
    start = min(a['startedAt'] for a in agents)
    return [(a['label'].split(':')[0], (a['startedAt'] - start) / 60000, a.get('durationMs', 0) / 60000) for a in agents]


for path in sys.argv[1:]:
    rows = stages(load(path))
    end = max(at + took for _, at, took in rows)
    print(f'{path.rsplit("/", 1)[-1]}  {end / 60:.1f} h')
    for name, at, took in rows:
        print(f'  {name:<16} +{at:4.0f}  {took:4.0f} min')
