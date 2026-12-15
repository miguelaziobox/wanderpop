import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const paths=['START_HERE','CITY_PLAYBOOK','PROJECT_CACHE','PROJECT_COMPLETE_SPECIFICATION']
  .map(name=>fileURLToPath(new URL('../docs/'+name+'.md',import.meta.url)));
const read=p=>readFileSync(p,'utf8').trimEnd();
const marker='## Latest checkpoint';
const tag=/<!-- task ([a-z0-9-]+) -->/g;
const latest=s=>[...s.matchAll(tag)].at(-1)?.[1];
function check(){
  const files=paths.map(read),id=latest(files[0]);
  assert(id && files.every(s=>latest(s)===id),'Checkpoint mismatch');
  assert(files[0].length<=4500,'Shorten startup cache');
  for(const s of files)assert.equal([...s.matchAll(tag)].filter(m=>m[1]===id).length,1);
  console.log(id,'synchronized across four documents.',files[0].length,'startup characters');
}
const arg=process.argv[2];
if(arg!=='--check'){
  assert(arg&&!paths.includes(resolve(arg)),'Supply a JSON record');
  const r=JSON.parse(read(arg).replace(/^\uFEFF/,''));
  for(const key of 'id date city status task changes files commands result next'.split(' ')){
    const v=r[key];
    assert(typeof v==='string'&&v.trim()&&v.length<=700&&!/[\r\n]|<!--/.test(v),'Invalid '+key);
  }
  assert(/^[a-z0-9-]{3,80}$/.test(r.id)&&['done','partial'].includes(r.status));
  assert(/^\d{4}-\d\d-\d\d$/.test(r.date)&&new Date(r.date).toISOString().startsWith(r.date));
  const files=paths.map(read);
  assert.equal(files[0].split(marker).length,2);
  const stamp='<!-- task '+r.id+' -->';
  const title=r.date+' · '+r.city+' · '+r.status+' · '+r.task;
  const summary=title+'\n\n'+r.changes+'\n\n**Checks** '+r.result+'\n\n**Next** '+r.next;
  const entries=[summary,'### '+title+'\n\n'+r.changes+'\n\n- Files — '+r.files+'\n- Commands — '+r.commands+'\n- Outcome — '+r.result+'\n- Next — '+r.next,
    '- '+title+' — '+r.changes+' — '+r.result,'### '+summary+'\n\n**Files** '+r.files].map(s=>stamp+'\n'+s);
  const out=files.map((s,i)=>{
    if(s.includes(stamp)){
      assert(latest(s)===r.id&&s.endsWith(entries[i]),'ID already used with different content or superseded');
      return s;
    }
    if(!i)return s.split(marker)[0]+marker+'\n'+entries[i];
    if(i===2)s=s.replace(/Last updated: [^\n]+/,'Last updated: '+r.date+'.');
    if(i===3)s=s.replace(/^\*\*Updated .*$/m,'**Updated '+r.date+'**');
    return s+'\n\n'+entries[i];
  });
  assert(out[0].length<=4500,'Shorten startup cache');
  for(const [i,p] of paths.entries())if(files[i]!==out[i]){
    const tmp=p+'.'+process.pid+'.tmp';
    writeFileSync(tmp,out[i]+'\n',{flag:'wx'});
    renameSync(tmp,p);
  }
}
check();
