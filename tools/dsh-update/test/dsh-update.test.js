'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const dshUpdateBin = path.resolve(__dirname, '../dsh-update');

test('dsh-update --help prints usage and exits 0', () => {
  const res = spawnSync('bash', [dshUpdateBin, '--help'], { encoding: 'utf8' });
  assert.equal(res.status, 0);
  assert.match(res.stdout, /dsh-update/);
  assert.match(res.stdout, /--dry-run/);
  assert.match(res.stdout, /--rollback/);
});

test('dsh-update rejects unknown flags cleanly', () => {
  const res = spawnSync('bash', [dshUpdateBin, '--definitely-unknown-flag'], { encoding: 'utf8' });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /unknown option/);
});

test('dsh-update clean --dry-run inspects isolated backup directory without deleting', () => {
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-update-test-'));
  try {
    const sampleBackup = path.join(fakeHome, '.dsh', 'backups', 'dsh-update-20260101-000000');
    fs.mkdirSync(sampleBackup, { recursive: true });
    fs.writeFileSync(path.join(sampleBackup, 'plugins.txt'), 'demo\n');

    const res = spawnSync('bash', [dshUpdateBin, 'clean', '--dry-run'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome }
    });
    assert.equal(res.status, 0);
    assert.match(res.stdout, /would remove dsh-update-20260101-000000/);
    assert.equal(fs.existsSync(sampleBackup), true);
  } finally {
    fs.rmSync(fakeHome, { recursive: true, force: true });
  }
});
