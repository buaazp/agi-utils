'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const agyUpdate = require(path.resolve(__dirname, '../agy-update'));

test('isAntigravityShipItCommand matches only Antigravity ShipIt', () => {
  assert.equal(
    agyUpdate.isAntigravityShipItCommand(
      '/Applications/Visual Studio Code.app/Contents/Frameworks/Squirrel.framework/Resources/ShipIt com.microsoft.VSCode.ShipIt'
    ),
    false
  );
  assert.equal(
    agyUpdate.isAntigravityShipItCommand(
      '/Applications/Slack.app/Contents/Frameworks/Squirrel.framework/Resources/ShipIt com.tinyspeck.slackmacgap.ShipIt'
    ),
    false
  );
  assert.equal(
    agyUpdate.isAntigravityShipItCommand(
      '/Applications/Antigravity.app/Contents/Frameworks/Squirrel.framework/Resources/ShipIt com.google.antigravity.ShipIt'
    ),
    true
  );
  assert.equal(
    agyUpdate.isAntigravityShipItCommand(
      '/Users/example/Applications/Antigravity.app/Contents/Frameworks/Squirrel.framework/Resources/ShipIt'
    ),
    true
  );
});

test('parseArgs supports new and legacy flags', () => {
  const o1 = agyUpdate.parseArgs(['--plugins', '--workspace', '/tmp/ws']);
  assert.equal(o1.listPlugins, true);
  assert.equal(o1.workspace, '/tmp/ws');

  const o2 = agyUpdate.parseArgs(['--init-plugins-config', '--check', '--force', '--app=/tmp/Antigravity.app']);
  assert.equal(o2.initPluginsConfig, true);
  assert.equal(o2.dryRun, true);
  assert.equal(o2.force, true);
  assert.equal(o2.appPath, '/tmp/Antigravity.app');
});

test('sortPluginsByStage respects dependsOn and detects cycles', () => {
  const sorted = agyUpdate.sortPluginsByStage([
    { id: 'c', stage: 'asar-patch', order: 1, dependsOn: ['b'] },
    { id: 'b', stage: 'asar-patch', order: 20, dependsOn: ['a'] },
    { id: 'a', stage: 'asar-patch', order: 30, dependsOn: [] }
  ]);
  assert.deepEqual(sorted['asar-patch'].map(p => p.id), ['a', 'b', 'c']);

  assert.throws(() => {
    agyUpdate.sortPluginsByStage([
      { id: 'x', stage: 'asar-patch', order: 1, dependsOn: ['y'] },
      { id: 'y', stage: 'asar-patch', order: 2, dependsOn: ['x'] }
    ]);
  }, /环路/);
});

test('discoverAllPlugins discovers .agy-patch.json, registry overrides, and preSnapshot states', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-update-test-'));
  try {
    const customDir = path.join(tmpDir, 'my-custom-plugin');
    fs.mkdirSync(customDir, { recursive: true });
    fs.writeFileSync(
      path.join(customDir, '.agy-patch.json'),
      JSON.stringify({
        id: 'my-custom-plugin',
        name: 'My Custom Plugin',
        stage: 'asar-patch',
        order: 45,
        dependsOn: ['agy-kit'],
        platforms: ['darwin', 'win32'],
        detect: {
          asarMarkers: [{ file: 'dist/utils.js', regex: 'MY_CUSTOM_HOOK' }]
        },
        commands: {
          install: 'node install.js',
          verify: 'node status.js'
        }
      })
    );

    const preSnapshot = {
      agyCli: { offersPatched: true },
      asar: { readable: true, mainJs: '', utilsJs: '/* MY_CUSTOM_HOOK */', preloadJs: '' },
      languageServer: { savedConfig: { promptTier: 4, chineseTitle: true } },
      contextBridge: null,
      codexTheme: { active: false, deployedExists: false }
    };

    const config = {
      exists: true,
      overrides: {
        'antigravity-thinking-translator': { enabled: false }
      },
      plugins: [
        {
          id: 'explicit-daemon',
          enabled: true,
          stage: 'daemon-sync',
          platforms: ['darwin'],
          dir: tmpDir,
          commands: { install: 'echo ok' }
        }
      ]
    };

    const plugins = agyUpdate.discoverAllPlugins({
      workspaceDir: tmpDir,
      appInfo: null,
      agyBin: '/tmp/agy',
      preSnapshot,
      prevState: { activePlugins: [] },
      config,
      platform: 'darwin'
    });

    const byId = new Map(plugins.map(p => [p.id, p]));
    assert.equal(byId.get('antigravity-thinking-translator').active, false);
    assert.equal(byId.get('my-custom-plugin').active, true);
    assert.equal(byId.get('explicit-daemon').active, true);
    assert.equal(byId.get('agy-cli-unlock').active, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildCvEnhanceArgs maps savedConfig and contextBridge modes', () => {
  const plan1 = agyUpdate.buildCvEnhanceArgs({
    languageServer: {
      savedConfig: { promptTier: 4, chineseTitle: true, contextMode: 'dynamic' }
    },
    contextBridge: null
  });
  assert.deepEqual(plan1, {
    subcommand: 'enhance',
    args: ['--tier', '4', '--title', 'on', '--context', 'dynamic']
  });

  const plan2 = agyUpdate.buildCvEnhanceArgs({
    languageServer: {
      savedConfig: null,
      desktopUnlockMode: 'fixed',
      desktopUnlockLimit: 524288
    },
    contextBridge: null
  });
  assert.deepEqual(plan2, {
    subcommand: 'unlock',
    args: ['--mode', 'fixed', '--limit', '524288']
  });
});

test('initPluginsConfigTemplate & loadPluginsConfig round-trip cleanly', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-update-cfg-'));
  try {
    const cfgPath = path.join(tmpDir, 'agy-update.plugins.json');
    const created = agyUpdate.initPluginsConfigTemplate(cfgPath, false);
    assert.equal(created.created, true);
    const dup = agyUpdate.initPluginsConfigTemplate(cfgPath, false);
    assert.equal(dup.created, false);
    const loaded = agyUpdate.loadPluginsConfig(cfgPath);
    assert.equal(loaded.exists, true);
    assert.ok(loaded.plugins.length >= 1);
    assert.ok(loaded.overrides['agy-cli-unlock']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function buildMinimalAsar(filesMap) {
  const entries = Object.entries(filesMap);
  const tree = { files: {} };
  const chunks = [];
  let offset = 0;
  for (const [relPath, content] of entries) {
    const buf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const parts = relPath.split('/');
    let cur = tree;
    for (let i = 0; i < parts.length - 1; i++) {
      cur.files[parts[i]] ||= { files: {} };
      cur = cur.files[parts[i]];
    }
    cur.files[parts[parts.length - 1]] = { size: buf.length, offset: String(offset) };
    chunks.push(buf);
    offset += buf.length;
  }
  const jsonBuf = Buffer.from(JSON.stringify(tree), 'utf8');
  const padding = (4 - (jsonBuf.length % 4)) % 4;
  const headerBuf = Buffer.concat([jsonBuf, Buffer.alloc(padding)]);
  const prefix = Buffer.alloc(16);
  prefix.writeUInt32LE(4, 0);
  prefix.writeUInt32LE(8 + headerBuf.length, 4);
  prefix.writeUInt32LE(4 + headerBuf.length, 8);
  prefix.writeUInt32LE(jsonBuf.length, 12);
  return Buffer.concat([prefix, headerBuf, ...chunks]);
}

test('alignAsarHashAndKitState aligns plist hash and archives stale agy-kit state when hook is absent', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-update-align-'));
  try {
    const asarPath = path.join(tmpDir, 'app.asar');
    const infoPlist = path.join(tmpDir, 'Info.plist');
    const payloadDest = path.join(tmpDir, 'agy-kit-payload.js');
    const stateFile = path.join(tmpDir, 'state', 'install-state.json');

    fs.writeFileSync(asarPath, buildMinimalAsar({ 'dist/main.js': 'console.log("clean");' }));
    fs.writeFileSync(infoPlist, '<plist>old</plist>');
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify({ status: 'installed', installedHeaderHash: 'old-hash' }));

    let plistHash = 'stale-official-hash';
    const res = agyUpdate.alignAsarHashAndKitState(
      { asarPath, infoPlist, payloadDest, languageServerPath: null },
      {
        stateFile,
        readPlistHash: () => plistHash,
        writePlistHash: h => { plistHash = h; }
      }
    );

    assert.equal(res.changedPlist, true);
    assert.equal(res.hookPresent, false);
    assert.equal(res.stateAction, 'archived-stale');
    assert.equal(res.plistAsarHash, res.asarHeaderHash);
    assert.equal(fs.existsSync(stateFile), false);
    assert.equal(fs.existsSync(path.join(path.dirname(stateFile), 'Info.plist.orig.bak')), true);
    const archivedFiles = fs.readdirSync(path.dirname(stateFile)).filter(n => n.startsWith('install-state.json.pre-reinstall.'));
    assert.equal(archivedFiles.length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('alignAsarHashAndKitState syncs agy-kit state when startup hook is present', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-update-sync-'));
  try {
    const asarPath = path.join(tmpDir, 'app.asar');
    const infoPlist = path.join(tmpDir, 'Info.plist');
    const payloadDest = path.join(tmpDir, 'agy-kit-payload.js');
    const stateFile = path.join(tmpDir, 'state', 'install-state.json');

    fs.writeFileSync(asarPath, buildMinimalAsar({ 'dist/main.js': '/* AGY_KIT_STARTUP_HOOK_V8 */\nconsole.log("hooked");' }));
    fs.writeFileSync(infoPlist, '<plist>current</plist>');
    fs.writeFileSync(payloadDest, 'payload-content');
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify({
      status: 'installed',
      installedHeaderHash: 'outdated-header',
      installedPlistSha256: 'outdated-plist',
      installedPayloadSha256: 'outdated-payload'
    }));

    let plistHash = 'outdated-plist-hash';
    const res = agyUpdate.alignAsarHashAndKitState(
      { asarPath, infoPlist, payloadDest, languageServerPath: null },
      {
        stateFile,
        readPlistHash: () => plistHash,
        writePlistHash: h => { plistHash = h; }
      }
    );

    assert.equal(res.changedPlist, true);
    assert.equal(res.hookPresent, true);
    assert.equal(res.stateAction, 'synced');
    const updated = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    assert.equal(updated.installedHeaderHash, res.asarHeaderHash);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sanitizeMacBundleForAdhocSign removes stale notarization ticket and strips xattrs when present', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-update-sanitize-'));
  try {
    const bundleDir = path.join(tmpDir, 'Antigravity.app');
    const contentsDir = path.join(bundleDir, 'Contents');
    fs.mkdirSync(contentsDir, { recursive: true });
    const ticketPath = path.join(contentsDir, 'CodeResources');
    fs.writeFileSync(ticketPath, 'stale-notarization-ticket');

    let strippedTarget = null;
    const res = agyUpdate.sanitizeMacBundleForAdhocSign(bundleDir, {
      forceStrip: true,
      hasXattrs: true,
      stripWithDitto: dir => {
        strippedTarget = dir;
      }
    });

    assert.equal(res.removedTicket, true);
    assert.equal(res.strippedXattrs, true);
    assert.equal(fs.existsSync(ticketPath), false);
    assert.equal(strippedTarget, bundleDir);

    const resClean = agyUpdate.sanitizeMacBundleForAdhocSign(bundleDir, {
      forceStrip: false,
      hasQuarantine: false
    });
    assert.equal(resClean.removedTicket, false);
    assert.equal(resClean.strippedXattrs, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
