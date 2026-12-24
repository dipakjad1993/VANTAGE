import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const budget = {
  maxJavaScriptBytes: 500_000,
  maxCssBytes: 150_000,
};

const files = fs.readdirSync(path.join(dist, 'assets'));
const js = files.filter((name) => name.endsWith('.js'));
const css = files.filter((name) => name.endsWith('.css'));
const largestJs = Math.max(...js.map((name) => fs.statSync(path.join(dist, 'assets', name)).size));
const largestCss = Math.max(...css.map((name) => fs.statSync(path.join(dist, 'assets', name)).size));

if (largestJs > budget.maxJavaScriptBytes) {
  throw new Error(`Largest JS chunk ${largestJs} bytes exceeds ${budget.maxJavaScriptBytes}`);
}
if (largestCss > budget.maxCssBytes) {
  throw new Error(`Largest CSS chunk ${largestCss} bytes exceeds ${budget.maxCssBytes}`);
}

console.log(`Performance budget OK: JS=${largestJs} CSS=${largestCss}`);
