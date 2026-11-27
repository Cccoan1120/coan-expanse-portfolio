import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

// A local review scene imports the actual character; it adds no route to the site.
const name = process.argv[2] || 'after';
if (!['before', 'after'].includes(name)) throw new Error('Use before or after');
const base = 'http://127.0.0.1:5192';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5192', '--strictPort'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
let output = '';
server.stdout.on('data', chunk => { output += chunk; });
server.stderr.on('data', chunk => { output += chunk; });
let browser;
try {
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error(output);
    try { if ((await fetch(base)).ok) break; } catch {}
    if (i === 79) throw new Error('Review server did not start');
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1320, height: 820 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/__avatar-review', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><title>Avatar review</title>
<style>*{box-sizing:border-box}body{margin:0;background:#eeeee6;color:#303d36;font-family:system-ui,sans-serif}h1{position:absolute;top:42px;left:64px;font-size:24px;font-weight:550;letter-spacing:3px;margin:0}canvas{display:block}footer{position:absolute;bottom:48px;width:100%;display:flex;justify-content:space-around;font-size:14px;letter-spacing:4px;color:#637168}</style>
<h1>${name === 'before' ? '原模板角色' : '陈宵瀚 · 岛屿漫游形象'}</h1><footer><span>正面</span><span>侧面</span><span>背面</span></footer>
<script type="module">
import * as T from '/node_modules/three/build/three.module.js';
import { makeHiker, animateHiker } from '/src/models.js';
const scene = new T.Scene();
scene.background = new T.Color('#eeeee6');
const renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
renderer.setSize(1320,820); renderer.setPixelRatio(1);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.3;
document.body.append(renderer.domElement);
const camera = new T.OrthographicCamera(-4.6,4.6,2.86,-2.86,0.1,40);
camera.position.set(0,3.8,10);camera.lookAt(0,1.65,0);
scene.add(new T.HemisphereLight('#fff9ed','#627b6a',2.5));
const key = new T.DirectionalLight('#fff7e7',3.2);key.position.set(-3,7,5);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-7;key.shadow.camera.right=7;key.shadow.camera.top=6;key.shadow.camera.bottom=-5;
key.shadow.normalBias=.025; key.shadow.bias=-.0001;key.shadow.radius=4;scene.add(key);
const fill=new T.DirectionalLight('#c5e0ed',1.2);fill.position.set(5,4,-5);scene.add(fill);
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:'#eeeee6',roughness:1}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const figures=[];
for(const [i,angle] of [0,Math.PI*.39,Math.PI].entries()){
 const figure=makeHiker();figure.position.set((i-1)*3.02,-.025,0);figure.rotation.y=angle;scene.add(figure);figures.push(figure);
}
await Promise.all(figures.map(f => f.userData.ready));
renderer.render(scene,camera);
// Exercise both animated and reduced-motion poses on the actual rig.
for (const figure of figures) {
 animateHiker(figure,.7,1);
 if(!Number.isFinite(figure.userData.legs[0].rotation.x)) throw new Error('Invalid walk pose');
 animateHiker(figure,.7,1,true);
 if(figure.userData.legs[0].rotation.x!==0) throw new Error('Reduced motion did not settle');
}
renderer.render(scene,camera);
window.reviewReady=true;
window.reviewWalk = () => {
 for (const figure of figures) animateHiker(figure, Math.PI / 18, 1);
 renderer.render(scene,camera);
};
</script></html>` }));
  await page.goto(`${base}/__avatar-review`);
  await page.waitForFunction(() => window.reviewReady);
  if (errors.length) throw new Error(errors.join('\n'));
  await fs.mkdir('.visual', { recursive: true });
  const file = path.resolve('.visual', `avatar-${name}.png`);
  await page.screenshot({ path: file });
  await page.evaluate(() => window.reviewWalk());
  const walkFile = path.resolve('.visual', `avatar-${name}-walking.png`);
  await page.screenshot({ path: walkFile });
  console.log(JSON.stringify({ file, walkFile, errors, animatedAndReducedMotion: 'passed' }));
} finally {
  await browser?.close();
  server.kill();
}
