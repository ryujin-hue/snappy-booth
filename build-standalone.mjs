// Bundle index.html + styles.css + app.js into a single self-contained dist/index.html
// Useful for offline sharing or previewing inside a chat webview.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'styles.css'), 'utf8');
const js = readFileSync(join(root, 'app.js'), 'utf8');

const bundled = html
  .replace('<link rel="stylesheet" href="styles.css" />', `<style>\n${css}\n</style>`)
  .replace('<script src="app.js"></script>', `<script>\n${js.replace(/<\/script>/gi, '<\\/script>')}\n</script>`);

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', 'index.html'), bundled);
copyFileSync(join(root, '_headers'), join(root, 'dist', '_headers'));
console.log('Built dist/index.html + dist/_headers');
