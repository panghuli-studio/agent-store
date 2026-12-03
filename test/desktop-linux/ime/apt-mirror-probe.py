import hashlib
import json
from pathlib import Path
import subprocess
import tempfile


metadata = subprocess.check_output(
    ['apt-cache', 'show', '--no-all-versions', 'fonts-noto-cjk'], text=True
)
filename = next(line.split(': ', 1)[1] for line in metadata.splitlines() if line.startswith('Filename: '))
endpoints = [f'{protocol}://{host}/ubuntu/{filename}' for host in
             ['azure.archive.ubuntu.com', 'archive.ubuntu.com'] for protocol in ['http', 'https']]
results = []
for round_number in range(2):
    for url in endpoints if round_number == 0 else reversed(endpoints):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'package-range'
            result = subprocess.run(
                ['curl', '--fail', '--silent', '--show-error', '--max-time', '30',
                 '--range', '0-2097151', '--output', str(output), '--write-out', '%{json}', url],
                text=True, capture_output=True, timeout=35,
            )
            timing = json.loads(result.stdout)
            data = output.read_bytes() if output.exists() else b''
            row = {
                'round': round_number + 1, 'url': url, 'exit': result.returncode,
                'status': timing['http_code'], 'seconds': timing['time_total'],
                'bytes': len(data), 'bytes_per_second': timing['speed_download'],
                'complete_range': result.returncode == 0 and len(data) >= 2097152 and data.startswith(b'!<arch>\n'),
                'range_sha256': hashlib.sha256(data[:2097152]).hexdigest(),
                'stderr': result.stderr,
            }
            results.append(row)
            print(json.dumps(row), flush=True)
            Path('/tmp/apt-mirror-probe.json').write_text(json.dumps(results, indent=2))
complete = [row for row in results if row['complete_range']]
assert complete, 'No endpoint returned a complete Debian package range'
assert len({row['range_sha256'] for row in complete}) == 1, 'Package bytes differ between archive endpoints'
