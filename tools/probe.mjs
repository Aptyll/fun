import fs from 'node:fs';
import { execSync } from 'node:child_process';
let s = fs.readFileSync(new URL('./browsers.mjs', import.meta.url), 'utf8');
const a = s.indexOf('async function play()'), b = s.indexOf('/** Window shapes');
s = s.slice(0, a) + `async function play(){
 const sh=(c)=>{try{return execFileSync('bash',['-c',c],{timeout:20000}).toString().trim()}catch(e){return 'ERR '+String(e.stderr||e.message).slice(0,200)}};
 const snap=(n)=>sh('screencapture -x /tmp/'+n+'.png && sips -s format jpeg -s formatOptions 55 -Z 1000 /tmp/'+n+'.png --out /tmp/'+n+'.jpg >/dev/null; echo "PIC '+n+' $(base64 -i /tmp/'+n+'.jpg | tr -d "\\\\n")"');
 await visit('debug'); await run(()=>{localStorage.setItem('fun.settings','{"quality":"high"}')}); await resize(900,560); await visit('debug'); await loaded(); await wait(3000);
 console.log(snap('title')); 
 await visit('debug&play'); await loaded();
 await run(()=>{window.__ev=[];const t0=performance.now();for(const k of ['keydown','keyup','keypress','blur','focus','pointerdown','pointerup','mousedown','mouseup','contextmenu','click'])addEventListener(k,(e)=>__ev.push([Math.round(performance.now()-t0),k,e.code??e.button,e.buttons??e.key,e.repeat?'rep':'',e.metaKey?'meta':'',e.isTrusted].join('/')),true)});
 const show=async(n)=>console.log(n,JSON.stringify(await run(()=>{const e=__ev.splice(0);return [e,fun.hero.doing,fun.input.move.x,document.hasFocus(),document.activeElement.tagName]})));
 await key.down('d'); await wait(600); await show('down d'); await key.up('d'); await wait(600); await show('up d');
 await key.press('f'); await wait(500); await show('press f');
 await act('key','keys',[{type:'keyDown',value:'a'},{type:'pause',duration:300},{type:'keyUp',value:'a'}]); await wait(500); await show('a in one go');
 await call('DELETE','/session/'+session+'/actions').catch((e)=>console.log(e.message)); await wait(300); await show('release all');
 await mouse(move(500,300),press(2),lift(2)); await wait(700); await show('right in one go');
 await mouse(move(300,300),press(0),lift(0)); await wait(700); await show('left in one go');
 console.log('front', sh('osascript -e \\'tell application "Safari" to activate\\''));
 console.log('os keys', sh('osascript -e \\'tell application "System Events" to key down "d"\\' -e \\'delay 0.5\\' -e \\'tell application "System Events" to key up "d"\\'')); await wait(500); await show('os d');
 console.log('os space', sh('osascript -e \\'tell application "System Events" to key code 49\\'')); await wait(500); await show('os space');
 console.log('os cmd', sh('osascript -e \\'tell application "System Events" to key code 53\\'')); await wait(900); await show('os escape');
 console.log(snap('play'));
 await run(()=>document.querySelectorAll('.ui-screen').forEach(()=>dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}))));
 for (const [n,f] of Object.entries({
  plain:()=>{const g=Object.assign(document.createElement('canvas'),{width:8,height:8}).getContext('2d');g.fillRect(0,0,8,8);return g.getImageData(0,0,8,8).data[3]},
  gl:()=>{const v=document.querySelector('#view'),g=Object.assign(document.createElement('canvas'),{width:64,height:36}).getContext('2d');g.drawImage(v,0,0,64,36);return [...g.getImageData(0,0,64,36).data.slice(0,8)].join()},
  url:()=>document.querySelector('#view').toDataURL('image/jpeg',.6).length})) console.log(n, await run(f).catch((e)=>String(e.message).slice(0,300)));
}
` + s.slice(b);
fs.writeFileSync(new URL('./probe-run.mjs', import.meta.url), s);
