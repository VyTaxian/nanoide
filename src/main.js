import {invoke} from '@tauri-apps/api/core';
import {EditorView,basicSetup} from 'codemirror';
import {EditorState} from '@codemirror/state';
import {javascript} from '@codemirror/lang-javascript';
import {python} from '@codemirror/lang-python';
import {oneDark} from '@codemirror/theme-one-dark';
const $=i=>document.getElementById(i);
const win=navigator.platform.startsWith('Win');
let root='.',cur=null,tabs={};
const runner={js:'node',py:win?'python':'python3',sh:'bash',rb:'ruby',lua:'lua'};
const lang=p=>/\.(js|ts|jsx|json)$/.test(p)?[javascript()]:/\.py$/.test(p)?[python()]:[];
const upd=()=>{const s=view.state,d=s.doc,h=s.selection.main.head,l=d.lineAt(h),t=d.toString().trim();
$('pos').textContent=`Ln ${l.number}, Col ${h-l.from+1}`;
$('fs').textContent=`${d.lines} lines · ${t?t.split(/\s+/).length:0} words · ${d.length} chars`};
const mk=(p,t)=>EditorState.create({doc:t,extensions:[basicSetup,oneDark,...lang(p),EditorView.updateListener.of(u=>{if(u.docChanged||u.selectionSet)upd()})]});
const view=new EditorView({parent:$('ed')});
const base=p=>p.split(/[\\/]/).pop();
function drawTabs(){$('tabs').innerHTML='';Object.keys(tabs).forEach(p=>{const s=document.createElement('span');s.textContent=base(p);if(p===cur)s.className='on';s.onclick=()=>openFile(p);$('tabs').append(s)})}
async function openFile(p){try{if(!tabs[p])tabs[p]=mk(p,await invoke('read_file',{path:p}));if(cur)tabs[cur]=view.state;cur=p;view.setState(tabs[p]);drawTabs();upd()}catch(e){log(String(e))}}
async function save(){if(!cur)return;await invoke('write_file',{path:cur,content:view.state.doc.toString()});tabs[cur]=view.state;log('Saved '+cur);stats()}
function log(t){$('out').textContent+=t+'\n';$('out').scrollTop=1e9}
const keyNames=()=>JSON.parse(localStorage.getItem('keys')||'[]');
async function sh(cmd){log('user@nanoide:~$ '+cmd);log(await invoke('run',{cmd,cwd:root,keys:keyNames()}));git()}
async function runFile(){if(!cur)return;await save();const r=runner[cur.split('.').pop()];r?sh(`${r} "${cur}"`):log('No runner for this file type')}
async function tree(path,el){const items=await invoke('list_dir',{path});el.innerHTML='';for(const [n,d] of items){const row=document.createElement('div');row.textContent=(d?'📁 ':'📄 ')+n;const full=path+'/'+n;const kids=document.createElement('div');kids.style.paddingLeft='12px';let open=false;row.onclick=async e=>{e.stopPropagation();if(d){open=!open;open?await tree(full,kids):kids.innerHTML=''}else openFile(full)};el.append(row,kids)}}
async function git(){const b=(await invoke('run',{cmd:'git rev-parse --abbrev-ref HEAD',cwd:root,keys:[]})).trim();$('br').textContent='⑂ '+(b.startsWith('fatal')||b.includes('not recognized')?'no repo':b);$('gst').textContent=await invoke('run',{cmd:'git status --short',cwd:root,keys:[]})}
async function stats(){const s=await invoke('code_stats',{path:root});const code=s.lines-s.blank,mx=Math.max(1,...s.by.map(x=>x[2]));
$('proj').textContent=`${s.files} files · ${s.lines} lines`;
$('code').textContent=`PROJECT\n Files:    ${s.files}\n Lines:    ${s.lines}\n Code:     ${code}\n Blank:    ${s.blank}\n Size:     ${(s.bytes/1024).toFixed(1)} KB\n\nBY LANGUAGE (.ext)\n`+s.by.slice(0,12).map(([e,f,l])=>` ${e.padEnd(6)} ${String(l).padStart(6)} ln ${String(f).padStart(3)} f ${'█'.repeat(Math.max(1,Math.round(l/mx*12)))}`).join('\n')}
function drawKeys(){$('klist').innerHTML='';keyNames().forEach(n=>{const d=document.createElement('div');d.innerHTML=`<b>${n}</b>`;const x=document.createElement('span');x.textContent='✕';x.onclick=async()=>{try{await invoke('delete_key',{name:n})}catch(e){}localStorage.setItem('keys',JSON.stringify(keyNames().filter(k=>k!==n)));drawKeys()};d.append(x);$('klist').append(d)})}
$('kadd').onclick=async()=>{const n=$('kname').value.trim(),v=$('kval').value;if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(n)||!v){log('Key name must be a valid env var name and value must not be empty');return}
try{await invoke('set_key',{name:n,value:v});const ks=keyNames();if(!ks.includes(n))ks.push(n);localStorage.setItem('keys',JSON.stringify(ks));$('kname').value=$('kval').value='';drawKeys()}catch(e){log('Key error: '+e)}};
$('path').addEventListener('keydown',async e=>{if(e.key==='Enter'){root=$('path').value||'.';await tree(root,$('tree'));git();stats()}});
$('commit').onclick=()=>{const m=$('msg').value.replace(/"/g,'\\"')||'update';sh(`git add -A && git commit -m "${m}"`)};
$('refresh').onclick=git;$('rstats').onclick=stats;$('run').onclick=runFile;$('save').onclick=save;
$('cmd').addEventListener('keydown',e=>{if(e.key==='Enter'){const c=$('cmd').value;$('cmd').value='';if(c)sh(c)}});
addEventListener('keydown',e=>{if(e.key==='F5'){e.preventDefault();runFile()}if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();save()}});
document.querySelectorAll('#act b').forEach(b=>b.onclick=()=>{document.querySelectorAll('#act b').forEach(x=>x.classList.toggle('on',x===b));['files','git','sys','keys'].forEach(i=>$(i).classList.toggle('hid',i!==b.dataset.p))});
$('ps')&&($('ps').textContent='user@nanoide:~$');drawKeys();upd();tree(root,$('tree')).catch(()=>{});git();stats();
