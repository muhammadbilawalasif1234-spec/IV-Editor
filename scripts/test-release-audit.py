import hashlib
import importlib.util
import pathlib
import struct
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location('release_audit', pathlib.Path(__file__).with_name('audit-release.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def elf(align=16384, vaddr=0, kind=1):
    b = bytearray(128)
    b[:6] = b'\x7fELF\x02\x01'
    struct.pack_into('<Q', b, 32, 64)
    struct.pack_into('<HH', b, 54, 56, 1)
    struct.pack_into('<IIQQQQQQ', b, 64, kind, 5, 0, vaddr, 0, 128, 128, align)
    return bytes(b)


class AuditTests(unittest.TestCase):
    def test_elf_aligned(self): self.assertEqual(m.elf_errors(elf()), [])
    def test_elf_4k(self): self.assertTrue(m.elf_errors(elf(4096)))
    def test_elf_mismatch(self): self.assertTrue(m.elf_errors(elf(vaddr=4096)))
    def test_elf_malformed(self): self.assertTrue(m.elf_errors(b'bad'))
    def test_elf_no_load(self): self.assertTrue(m.elf_errors(elf(kind=2)))
    def test_elf_bad_power(self): self.assertTrue(m.elf_errors(elf(24576)))
    def package(self, suffix, *, model=None, arch='arm64-v8a', align=16384, compress=zipfile.ZIP_DEFLATED, js=True):
        temp = tempfile.TemporaryDirectory(); self.addCleanup(temp.cleanup)
        p = pathlib.Path(temp.name) / ('test' + suffix)
        prefix = '' if suffix == '.apk' else 'base/'
        with zipfile.ZipFile(p, 'w', compression=compress) as z:
            if model is not None: z.writestr(prefix+'assets/models/model.onnx', model)
            if js: z.writestr(prefix+'assets/index.android.bundle', b'js')
            z.writestr(prefix+'lib/'+arch+'/libtest.so', elf(align))
        return m.audit(p, ('model.onnx',))[0]
    def test_aab_ok(self): self.assertEqual(self.package('.aab'), [])
    def test_apk_ok(self): self.assertEqual(self.package('.apk'), [])
    def test_apk_abi_split_ok(self): self.assertEqual(self.package('.apk', arch='x86'), [])
    def test_bundled_model_rejected(self): self.assertTrue(any('must not be bundled' in e for e in self.package('.aab',model=b'model')))
    def test_bad_model_rejected(self): self.assertTrue(any('must not be bundled' in e for e in self.package('.aab',model=b'bad')))
    def test_missing_arm64(self): self.assertTrue(any('no arm64' in e for e in self.package('.aab',arch='armeabi-v7a')))
    def test_bad_elf(self): self.assertTrue(any('p_align' in e for e in self.package('.aab',align=4096)))
    def test_apk_zip_alignment(self): self.assertTrue(any('ZIP-aligned' in e for e in self.package('.apk',compress=zipfile.ZIP_STORED)))
    def test_missing_js(self): self.assertTrue(any('JS bundle' in e for e in self.package('.aab',js=False)))

if __name__ == '__main__': unittest.main(verbosity=2)
