// Usage: node build.cjs [checkout with three installed, such as slice/sim-engine]
const path = require('path'), fs = require('fs'), root = path.resolve(process.argv[2] ?? path.join(__dirname, '../../../..'));
const es = require(path.join(root, 'node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild'));
const r = es.buildSync({ entryPoints: [path.join(__dirname, 'main.js')], bundle: true, minify: true, write: false, format: 'iife', nodePaths: [path.join(root, 'node_modules/.pnpm/three@0.188.0/node_modules')] });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
fs.writeFileSync(path.join(__dirname, '../tensor.html'), fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8').replace('/*BUNDLE*/', () => js));
console.log('built', Math.round(js.length / 1024), 'KB');
