"""Verify size and actual ZIP compression of an ARM64 release APK.
Read-only. Does not replace apksigner, manifest, ELF alignment or device tests.
"""
import argparse
from collections import Counter
from pathlib import Path
import re
import sys
import zipfile

LIMIT = 35_000_000
BUNDLE = 'assets/index.android.bundle'

def inspect(path):
    errors = []
    size = path.stat().st_size
    print(f'APK: {path}\nSize: {size:,} bytes ({size / 1_000_000:.3f} MB)')
    with zipfile.ZipFile(path) as z:
        infos = z.infolist()
        if len({i.filename for i in infos}) != len(infos):
            errors.append('Duplicate archive entries')
        bad = z.testzip()
        if bad:
            errors.append(f'CRC failure: {bad}')
        libs = [i for i in infos if re.fullmatch(r'lib/[^/]+/[^/]+\.so', i.filename)]
        abis = {i.filename.split('/')[1] for i in libs}
        methods = Counter(i.compress_type for i in libs)
        print(f'ABIs: {", ".join(sorted(abis)) or "none"}')
        print(f'Native libraries: {len(libs)}; DEFLATE: {methods[zipfile.ZIP_DEFLATED]}; STORED: {methods[zipfile.ZIP_STORED]}')
        print(f'Native compressed bytes: {sum(i.compress_size for i in libs):,}')
        print(f'Native original bytes: {sum(i.file_size for i in libs):,}')
        if abis != {'arm64-v8a'}:
            errors.append('Expected ARM64-only native libraries')
        for i in libs:
            if i.compress_type != zipfile.ZIP_DEFLATED:
                errors.append(f'Native library not DEFLATED: {i.filename}')
        if BUNDLE not in z.namelist():
            errors.append('Missing React Native JS bundle')
        else:
            b = z.getinfo(BUNDLE)
            print(f'JS bundle: {b.compress_size:,} compressed / {b.file_size:,} original bytes; method {b.compress_type}')
            if b.compress_type != zipfile.ZIP_DEFLATED:
                errors.append('React Native JS bundle not DEFLATED')
        for i in infos:
            if i.filename.endswith('.onnx'):
                errors.append(f'Unexpected bundled ONNX model: {i.filename}')
    if size > LIMIT:
        errors.append(f'APK exceeds limit by {size-LIMIT:,} bytes')
    else:
        print(f'Size budget remaining: {LIMIT-size:,} bytes')
    return errors

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('apk', type=Path)
    a = p.parse_args()
    try:
        errors = inspect(a.apk)
    except (OSError, ValueError, RuntimeError, zipfile.BadZipFile, NotImplementedError) as exc:
        print(f'FAIL: {exc}', file=sys.stderr)
        return 1
    for error in errors:
        print('FAIL:', error, file=sys.stderr)
    print(f'Compression/size gate: {"FAILED" if errors else "PASSED"} ({len(errors)} issues).')
    print('Separate signature, merged manifest, ELF alignment and device checks required.')
    return 1 if errors else 0

if __name__ == '__main__':
    sys.exit(main())
