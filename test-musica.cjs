const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('publicacion-cloudflare/invitacion.js', 'utf8').split('function waitForAnimations')[0];
function target(extra = {}) { return { events:{}, addEventListener(type, fn) { this.events[type] = fn; }, ...extra }; }
const music = target({ paused:true, play() { this.paused=false; this.events.play?.(); return Promise.resolve(); }, pause() { this.paused=true; this.events.pause?.(); } });
const toggle = target({ querySelector:() => ({}), setAttribute(){}, classList:{toggle(){}} });
const map = target();
const envelope = { hidden:true, querySelector:()=>({}) };
const document = target({ hidden:false, documentElement:{classList:{toggle(){}}}, querySelector(selector) { return ({'.envelope-stage':envelope,'.opening':{},'.hero':{},'.invitation-body':{},'#wedding-music':music,'.music-toggle':toggle})[selector]; }, querySelectorAll:()=>[map] });
const window = target({ matchMedia:()=>({matches:false}) });
vm.runInNewContext(source, {document,window,location:{search:''},URLSearchParams,Promise});
async function run() {
  toggle.events.click(); assert.equal(music.paused,false,'la música se activa');
  document.hidden=true; document.events.visibilitychange(); assert.equal(music.paused,true,'se pausa en segundo plano');
  document.hidden=false; document.events.visibilitychange(); assert.equal(music.paused,false,'se reanuda al volver');
  toggle.events.click(); assert.equal(music.paused,true,'se puede pausar manualmente');
  document.hidden=true; document.events.visibilitychange(); document.hidden=false; document.events.visibilitychange();
  assert.equal(music.paused,true,'respeta la pausa manual al volver');
  toggle.events.click(); map.events.click(); assert.equal(music.paused,true,'se pausa al abrir el mapa');
  toggle.events.click(); window.events.pagehide(); assert.equal(music.paused,true,'se pausa al salir de la página');
  window.events.pageshow(); assert.equal(music.paused,false,'se reanuda al regresar');
  console.log('Pruebas de pausa y reanudación de música: correctas.');
}
run().catch(error=>{console.error(error);process.exitCode=1});
