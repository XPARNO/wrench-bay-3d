// Packs the whole game into one HTML file that opens straight from disk.
// usage: node tools/build_single.mjs path/to/esbuild/lib/main.js out.html
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath, pathToFileURL } from 'node:url';
const [, , lib, out] = process.argv, root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), at = f => path.join(root, f), { build } = (await import(pathToFileURL(path.resolve(lib)))).default;
const js = (await build({ entryPoints: [at('js/main.js')], bundle: true, minify: true, format: 'iife', charset: 'utf8', legalComments: 'inline', write: false, alias: { three: at('vendor/three/three.module.min.js'), addons: at('vendor/three/addons.min.js') } })).outputFiles[0].text;
const files = [...fs.readFileSync(at('js/assets.js'), 'utf8').matchAll(/'(assets\/[^']+)'/g)].map(m => m[1]), data = files.map(f => `<script type="text/plain" data-file="${f}">${zlib.gzipSync(fs.readFileSync(at(f)), { level: 9 }).toString('base64')}</script>`).join('\n');
// the game asks for its files with fetch(); here they are answered from the page itself
const shim = `(()=>{const real=self.fetch;self.fetch=(u,o)=>{const e=document.querySelector('script[data-file="'+u+'"]');if(!e)return real.call(self,u,o);const s=atob(e.textContent),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);e.remove();return Promise.resolve(new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))))}})();`;
const safe = t => t.replace(/<\/script/gi, '<\\/script'), notes = [at('CREDITS.md'), at('assets/hands/LICENSE.txt'), at('vendor/three/LICENSE')].map(f => fs.readFileSync(f, 'utf8')).join('\n\n').replace(/--+/g, '-');
let h = fs.readFileSync(at('index.html'), 'utf8'); const put = (re, t) => { if (!re.test(h)) throw Error('not found: ' + re); h = h.replace(re, () => t); };
put(/<script type="importmap">.*?<\/script>\n/s, ''); put(/<link rel="stylesheet" href="css\/style.css">/, `<style>\n${fs.readFileSync(at('css/style.css'), 'utf8')}\n</style>`); put(/<link rel="stylesheet" href="(https:\/\/fonts[^"]+)">/, h.match(/<link rel="stylesheet" href="(https:\/\/fonts[^"]+)">/)[0].replace('>', ' media="print" onload="this.media=\'all\'">'));
put(/<script type="module" src="js\/main.js"><\/script>/, `${data}\n<script>${shim}</script>\n<script>${safe(js)}</script>`); put(/<html/, `<!--\n${notes}\n-->\n<html`);
fs.writeFileSync(out, h); console.log(out, (h.length / 1e6).toFixed(1) + ' MB,', files.length, 'files inside');
