const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const cfgPath = path.join(root, 'ota-config.json');
const wwwDir = path.join(root, 'www');
const docsDir = path.join(root, 'docs');
const otaOutDir = path.join(docsDir, 'ota');

const args = process.argv.slice(2);
const shouldBump = args.includes('--bump');
const noteIdx = args.indexOf('--notes');
const customNotes = noteIdx !== -1 && args[noteIdx + 1] ? args[noteIdx + 1] : null;

const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));

if (shouldBump) {
  cfg.build = (Number(cfg.build) || 1) + 1;
  const parts = String(cfg.version || '1.0.0').split('.').map(n => parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  parts[2] += 1;
  cfg.version = parts.join('.');
  if (customNotes) cfg.notes = customNotes;
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  console.log(`Bumped OTA version -> v${cfg.version} (Build #${cfg.build})`);
}

// 1. Build clean www/
execSync('node scripts/prepare-web.js', { cwd: root, stdio: 'inherit' });

// 2. Copy full playable web app into docs/ (for GitHub Pages!)
function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

fs.rmSync(docsDir, { recursive: true, force: true });
copyRecursive(wwwDir, docsDir);
copyRecursive(path.join(root, 'privacy.html'), path.join(docsDir, 'privacy.html'));
fs.mkdirSync(otaOutDir, { recursive: true });

// 3. Create docs/ota/bundle.zip containing www/* (cross-platform: Windows PowerShell / Linux zip)
const zipPath = path.join(otaOutDir, 'bundle.zip');
if (process.platform === 'win32') {
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${wwwDir}\\*' -DestinationPath '${zipPath}' -Force"`,
    { stdio: 'inherit' }
  );
} else {
  execSync(`cd "${wwwDir}" && zip -rq "${zipPath}" .`, { stdio: 'inherit' });
}

// 4. Write docs/ota/version.json manifest
const zipSizeKB = Math.round((fs.statSync(zipPath).size / 1024) * 10) / 10;
const manifest = {
  version: cfg.version,
  build: cfg.build,
  minApkVersion: cfg.minApkVersion || 1,
  bundleUrl: 'bundle.zip',
  bundleSizeKB: zipSizeKB,
  notes: cfg.notes || '',
  updatedAt: new Date().toISOString()
};
fs.writeFileSync(path.join(otaOutDir, 'version.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

// Disable Jekyll on GitHub Pages
fs.writeFileSync(path.join(docsDir, '.nojekyll'), '', 'utf8');

console.log(`OTA package built: docs/ota/bundle.zip (${zipSizeKB} KB) + docs/ota/version.json (v${manifest.version} #${manifest.build})`);
