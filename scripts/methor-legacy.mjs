// GitHub Pages serves the static export verbatim. Old direct downloads need
// real files, while an old document URL must carry its query and fragment.
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const redirect = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MetHoR has moved</title>
  <link rel="canonical" href="https://yeezie6.github.io/methor/">
  <script>location.replace('/methor/' + location.search + location.hash)</script>
</head>
<body><p>Continue to the <a href="/methor/">MetHoR project page</a>.</p></body>
</html>
`;

// Enumerate exact path spellings. Only ordinary static files and directories
// are safe to mirror, including when the output directory was passed by hand.
function inventory(root, relative = '', items = []) {
  const dir = join(root, relative);
  if (!lstatSync(dir).isDirectory()) throw new Error('Expected real directory: ' + dir);
  for (const name of readdirSync(dir).sort()) {
    const key = join(relative, name);
    const stat = lstatSync(join(root, key));
    if (!stat.isDirectory() && !stat.isFile()) throw new Error('Not a static file: ' + key);
    items.push([key, stat.isDirectory()]);
    if (stat.isDirectory()) inventory(root, key, items);
  }
  return items;
}

function build(out) {
  const source = join(out, 'methor');
  const legacy = join(out, 'MetHoR');
  const names = readdirSync(out);
  if (!names.includes('methor') || !lstatSync(source).isDirectory() ||
      !readdirSync(source).includes('index.html') || !lstatSync(join(source, 'index.html')).isFile()) {
    throw new Error('Missing exported methor/index.html under ' + out);
  }
  // On a case-insensitive volume the old spelling already reads the live tree.
  // In particular, never write a redirect into its shared index.html.
  if (!names.includes('MetHoR') && existsSync(legacy)) {
    console.log('MetHoR aliases methor on this volume. Leaving the export intact.');
    return;
  }
  const items = inventory(source);
  if (names.includes('MetHoR')) {
    // A repeated build with identical output is a no-op. Refuse to overwrite
    // any different file, an extra directory, or even a stale previous copy.
    const same = JSON.stringify(inventory(legacy)) === JSON.stringify(items) &&
      items.every(([key, dir]) => dir || (key === 'index.html'
        ? readFileSync(join(legacy, key), 'utf8') === redirect
        : readFileSync(join(source, key)).equals(readFileSync(join(legacy, key)))));
    if (!same) throw new Error('Refusing to overwrite different MetHoR content. Use a clean export.');
    console.log('MetHoR compatibility files are already current.');
    return;
  }
  const temp = mkdtempSync(join(out, '.methor-legacy-'));
  try {
    for (const [key, dir] of items) {
      if (dir) mkdirSync(join(temp, key));
      else if (key === 'index.html') writeFileSync(join(temp, key), redirect, { flag: 'wx' });
      else copyFileSync(join(source, key), join(temp, key));
    }
    // mkdtemp starts at 0700 on Linux. The published directory should be
    // just as traversable as its canonical sibling after artifact extraction.
    if (process.platform !== 'win32') chmodSync(temp, lstatSync(source).mode & 0o777);
    renameSync(temp, legacy);
  } catch (error) {
    rmSync(temp, { recursive: true, force: true });
    throw error;
  }
  console.log('Exported MetHoR compatibility page and direct downloads.');
}

if (process.argv.length > 3) throw new Error('Usage: node scripts/methor-legacy.mjs [out]');
build(realpathSync(process.argv[2] || 'out'));
