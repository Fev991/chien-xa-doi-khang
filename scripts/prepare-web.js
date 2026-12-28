const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'www');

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

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

copyRecursive(path.join(root, 'index.html'), path.join(outDir, 'index.html'));
copyRecursive(path.join(root, 'manifest.json'), path.join(outDir, 'manifest.json'));
copyRecursive(path.join(root, 'ota-config.json'), path.join(outDir, 'ota-config.json'));
copyRecursive(path.join(root, 'js'), path.join(outDir, 'js'));
copyRecursive(path.join(root, 'assets'), path.join(outDir, 'assets'));

console.log('Prepared web bundle in www/');
