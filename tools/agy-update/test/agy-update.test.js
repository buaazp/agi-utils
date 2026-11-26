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
