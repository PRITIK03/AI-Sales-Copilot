"""Fail on tracked secrets, generated files, or oversized repository content.

Run from anywhere in the checkout. Also inspects untracked, non-ignored files
so it is useful before staging. Prints filenames only, never secret values.
"""
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
EXCLUDED = {'node_modules', '.venv', 'venv', '_pydeps', '__pycache__', 'dist', '.local', 'test-results', 'playwright-report', 'raw-assets', 'downloads'}
PATTERNS = [
    re.compile(rb'sk-or-v1-[A-Za-z0-9]{24,}'),
    re.compile(rb'\bsk-proj-[A-Za-z0-9_-]{40,}'),
    re.compile(rb'\bgh[pousr]_[A-Za-z0-9]{30,}'),
    re.compile(rb'\bgithub_pat_[A-Za-z0-9_]{40,}'),
    re.compile(rb'\btvly-[A-Za-z0-9_-]{20,}'),
    re.compile(rb'\bre_[A-Za-z0-9]{24,}'),
    re.compile(rb'\bpat-[a-z]{2}\d-[a-f0-9-]{32,}'),
    re.compile(rb'\bAKIA[A-Z0-9]{16}\b'),
    re.compile(rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),
]


def main():
    output = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT)
    paths = sorted(set(output.decode().split('\0')) - {''})
    failures = []
    for relative in paths:
        path = ROOT / relative
        if not path.is_file():
            continue
        is_env = path.name == '.env' or (path.name.startswith('.env.') and not path.name.endswith('.example'))
        if is_env or EXCLUDED.intersection(path.parts) or path.suffix in {'.db','.pem','.key','.mp4','.mov','.webm','.glb','.gltf','.zip'}:
            failures.append(f'Forbidden repository artifact: {relative}')
            continue
        if path.stat().st_size > 5_000_000:
            failures.append(f'File exceeds 5 MB: {relative}')
            continue
        if any(pattern.search(path.read_bytes()) for pattern in PATTERNS):
            failures.append(f'Potential credential: {relative}')
    for path in ['.env', 'sales-copilot/backend/.env', 'sales-copilot/frontend/node_modules/check.js', '.local/check.mp4']:
        result = subprocess.run(['git','check-ignore','--no-index','-q',path],cwd=ROOT)
        if result.returncode != 0:
            failures.append(f'Missing ignore rule: {path}')
    for failure in failures:
        print(failure)
    print(f'Repository check: {len(paths)} candidate files; {len(failures)} issues.')
    return bool(failures)


if __name__ == '__main__':
    sys.exit(main())
