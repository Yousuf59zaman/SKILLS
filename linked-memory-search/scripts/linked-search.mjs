// Local, private discovery. No directory crawling, no requests to external services.
// The rebuildable database stores hashes, source positions and link metadata only.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
const LIMITS = { searchableFileBytes: 2 * 1024 * 1024, graphNodes: 60, graphEdges: 120 };

export function redactSensitiveOutput(value) {
  return String(value ?? '')
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/gi, '[private key redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, '[secret redacted]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi, 'Bearer [redacted]')
    .replace(/\b(?:access|refresh|identity|id)[_-]?token\s*[:=]\s*\S+/gi, '[token redacted]')
    .replace(/\b(?:password|passwd|api[_ -]?key|client[_ -]?secret)\s*[:=]\s*\S+/gi, '[credential redacted]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email redacted]');
}

const digest = s => createHash('sha256').update(s).digest('hex').slice(0,24);
const norm = s => String(s).normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d\ufeff]/g, '');
const protectedName = /(?:^|[-_. ])(?:auth|credential[s]?|token[s]?|secret[s]?|cookie[s]?|session[s]?|bank|banking|financial|passport|nid|password[s]?|login|private-key|tax|otp)(?:$|[-_. ])/i;
export const isProtectedTopic = s => protectedName.test(s.replace(/\.md$/i,''));
const aliasGroups = {
  codexence:['codexsoft','কোডেক্সেন্স','কোডেক্সসফট','কোডেক্সেনস'],
  openclaw:['open claw','ওপেনক্ল','ওপেনক্লো','ওপেনক্লও'], opencode:['open code','ওপেনকোড'],
  messenger:['মেসেঞ্জার','ম্যাসেঞ্জার'], facebook:['fb','ফেসবুক'],
  secondbrain:['second brain','সেকেন্ড ব্রেইন','সেকেন্ড ব্রেন'], telegram:['টেলিগ্রাম'],
  chatbot:['chat bot','চ্যাটবট','চ্যাটবটের'], upwork:['আপওয়ার্ক','আপওয়ার্ক'],
  voice:['ভয়েস','ভয়েস'], audio:['অডিও'], mimo:['মিমো'], paseo:['পাসেও','পাসিও'],
  staging:['স্টেজিং','স্টেজিংয়ে'],production:['প্রোডাকশন','প্রডাকশন'],
  vercel:['ভার্সেল','ভারসেল'], deploy:['deployment','deployed','deploying','ডিপ্লয়','ডিপ্লয়মেন্ট'],
  database:['db','ডাটাবেস','ডেটাবেস'], postgres:['postgresql','পোস্টগ্রেস'], neon:['নিয়ন','নিয়ন'],
  project:['প্রজেক্ট','প্রজেক্টের','projects'], workflow:['ওয়ার্কফ্লো','ওয়ার্কফ্লো'],
  memory:['মেমোরি','মেমরি','memories'], unified:['universal','ইউনিফাইড'],
  lead:['leads','লিড','লিডস'], website:['ওয়েবসাইট','ওয়েবসাইট'], price:['prices','pricing','দাম','প্রাইস'],
  package:['packages','প্যাকেজ','প্যাকেজের','প্যাকেজগুলো'], cloudflare:['ক্লাউডফ্লেয়ার','ক্লাউডফ্লেয়ার'], github:['গিটহাব'],
  portfolio:['পোর্টফোলিও'], skill:['skills','স্কিল'], status:['স্ট্যাটাস','অবস্থা'],
  frontend:['front end','ফ্রন্টএন্ড'], backend:['back end','ব্যাকএন্ড'],
  backup:['backups','ব্যাকআপ'], career:['ক্যারিয়ার'], travel:['ঘোরাঘুরি','ghuraghuri','ভ্রমণ'],
  meme:['memes','মিম'], kobita:['কবিতা'], food:['খাবার'], gift:['গিফট','উপহার'], job:['jobs','চাকরি']
};
const alias = new Map(), phrases = new Map();
for(const [key,variants] of Object.entries(aliasGroups)) for(const item of variants) {
  (item.includes(' ')?phrases:alias).set(norm(item),key);
}
const ignore = new Set('a an and are as at by for from how i in is it my of on or the to what where which with amr amar ami ki kiya kothay koi dao bolo koro ta er e te ache ase এর এ আর আমার আমি কি কী কোথায় কোথায় কোন আছে বলো দাও করো টা'.split(' ').map(norm));
const concepts = new Set('codexence messenger secondbrain telegram chatbot upwork opencode openclaw paseo mimo cloudflare vercel neon github facebook linkedin prisma unified'.split(' '));
function tokens(s) {
  const list = norm(s).replace(/\bc\+\+/g,'cplusplus').replace(/\bc#/g,'csharp').match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) || [];
  const out=[];
  for(let i=0;i<list.length;i++){
    const part=list[i], pair=phrases.get(part+' '+list[i+1]);
    const triple=phrases.get(part+' '+list[i+1]+' '+list[i+2]);
    if(triple){out.push(triple);i+=2;continue;}
    if(pair) { out.push(pair);i++;continue; }
    if(part.length>90 || ignore.has(part)) continue;
    const stem=part.replace(/^([\p{Script=Bengali}]{4,})(?:এর|টা|গুলো|ে|র)$/u,'$1');
    out.push(alias.get(part) || alias.get(stem) || part);
  }
  return out;
}
const unique = x=>[...new Set(x)];
const pointer = s=>digest(norm(s).replaceAll('\\','/').split('/').at(-1).replace(/\.md$/i,'').trim());
export function topicNames(dir, mirror) {
  if(!plain(dir,true))return [];
  return fs.readdirSync(dir,{withFileTypes:true}).filter(d=>d.isFile() && !d.name.startsWith('.') &&
    d.name.endsWith('.md') && norm(d.name)!==norm(path.basename(mirror)) && !isProtectedTopic(d.name)).map(d=>d.name);
}
function plain(file, directory=false){
  try { const st=fs.lstatSync(file);return directory?st.isDirectory():st.isFile() && st.nlink===1; }
  catch(e){if(['ENOENT','EPERM','EACCES','ENOTDIR'].includes(e.code))return false;throw e;}
}
function within(root,rel) {
  let file=root;
  for(const dir of rel.split('/').slice(0,-1))if(!plain(file=path.join(file,dir),true))return false;
  return true;
}
const sharedFiles=['PROJECT-INDEX','KNOWLEDGE-SEARCH','PROJECT-DELIVERY-STANDARD','AGENT-OPERATIONS',
  'AUTO-DISCOVERY','LEAD-AUTOMATION','PERSONAL-CHROME-ROUTING','SKILLS-PORTABILITY','SOURCE-OF-TRUTH'];
const curated=['INDEX.md','business/BRIEF.md','website/BRIEF.md','chatbot/OPS.md','professional/BRIEF.md'];
function snapshot(paths,store,prev) {
  const docs=new Map();
  function add(file,label,group,importance=0) {
    const stat=fs.lstatSync(file,{throwIfNoEntry:false});
    if(!stat?.isFile()||stat.nlink!==1||!stat.size)return;
    const last=prev?.pathsByName?.get(file);
    if(last && last.mtime===stat.mtimeMs && last.ino===stat.ino && last.ctime===stat.ctimeMs && last.size===stat.size) {
      docs.set(last.id,last);return;
    }
    const id=digest(group+'|'+file);
    docs.set(id,{file,id,label,group,importance,mtime:stat.mtimeMs,ino:stat.ino,size:stat.size,ctime:stat.ctimeMs,stamp:[stat.size,stat.mtimeMs,stat.ctimeMs,stat.ino].join('|')});
  }
  if(plain(paths.workspace,true)) {
    add(paths.memoryFile,'MEMORY.md','core',1);
    for(const n of topicNames(paths.memoryDir,paths.mirrorFile)){
      const report=n.startsWith('daily_report_'), dated=/^20\d\d-\d\d-\d\d/.test(n);
      add(path.join(paths.memoryDir,n),n,report?'reports':'notes', report?-4:dated?-2:1);
    }
    for(const name of curated){
      const rel='context/codexsoft/'+name;
      if(within(paths.workspace,rel))add(path.join(paths.workspace,rel),'OpenClaw/'+rel,'context',name==='INDEX.md'?0:3);
    }
  }
  if(paths.cxRoot&&plain(paths.cxRoot,true)&&plain(path.join(paths.cxRoot,'Shared'),true)) {
    for(const name of paths.project ? [...sharedFiles, paths.project+'-STATUS'] : sharedFiles) {
      const rel='Shared/'+name+'.md';
      add(path.join(paths.cxRoot,rel),'CODEXENCE/'+rel,'project',name.endsWith('STATUS')?6:3);
    }
  }
  const revision=JSON.stringify([store.getRevision(),store.db.prepare('PRAGMA data_version').get(),store.db.prepare('SELECT total_changes() AS n').get()]);
  if(prev.currentRevision===revision&&prev.docs){
    for(const d of prev.docs.values())if(d.entry)docs.set(d.id,d);
    return docs;
  }
  prev.nextRevision=revision;
  for(const entry of store.listEntries()) {
    if (isProtectedTopic(entry.category) || isProtectedTopic(entry.title)) continue;
    const id=digest('entry|'+entry.id), label='Unified Shared Store';
    docs.set(id,{id,entry,label,stamp:digest(JSON.stringify(entry)),group:'shared',importance:2,mtime:Date.parse(entry.updatedAt)||0});
  }
  return docs;
}
function safeBody(doc,redact){
  if(doc.entry)return redact(doc.entry.title+'\n'+doc.entry.content);
  if(!plain(doc.file))return '';
  const fd=fs.openSync(doc.file,'r');
  try {
    const st=fs.fstatSync(fd);
    if(!st.isFile()||st.nlink!==1||[st.size,st.mtimeMs,st.ctimeMs,st.ino].join('|')!==doc.stamp)return '';
    const data=Buffer.alloc(Math.min(LIMITS.searchableFileBytes,st.size));
    const body=data.subarray(0,fs.readSync(fd,data)).toString('utf8');
    // Older dated records are archived, not live evidence.
    let current=doc.label.endsWith('/codexsoft/INDEX.md')?body.split(/^## Historical dated index entries/m)[0]:body;
    if(doc.label.endsWith('/professional/BRIEF.md')){
      current=current.replace(/^## Canonical experience statement[\s\S]*?(?=^## |(?![\s\S]))/m,s=>s.replace(/[^\n]/g,' '));
    }
    return redact(current.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/gi,'[redacted]'))
      .replace(/^(?:.*\b(?:password|access[_ -]?token|authorization|api[_ -]?key|private key|bot[_ -]?token|client[_ -]?secret|[a-z_]*database_url)\b.*)$/gim,'[restricted line]')
      .replace(/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/\S+/gi,'[connection redacted]')
      .replace(/\b(?:gh[pousr]_|github_pat_|xox[bpars]-|AIza|eyJ)[\w.-]{15,}/g,'[token redacted]')
      .replace(/\b\d{9,}\b/g,'[number redacted]');
  } finally { fs.closeSync(fd); }
}
function label(doc){
  if(doc.label.endsWith('/business/BRIEF.md'))return 'CODEXENCE Business Brief';
  return doc.entry?doc.entry.category+' '+doc.entry.title:doc.label.split('/').slice(-2).join(' ').replace(/\.md$/i,'');
}
function parts(doc,body) {
  const lines=body.split('\n'),chunks=[];
  let heading=-1,start=0,len=0;
  function emit(end){
    if(len)chunks.push({start,end,heading,text:lines.slice(start,end).join('\n'),title:heading<0?'':lines[heading]});
    start=end;len=0;
  }
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(/^#{1,5}\s/.test(line)){emit(i);heading=i;}
    if(len && (len+line.length>900||i-start>=9))emit(i);
    len+=line.trim().length;
  }
  emit(lines.length);
  if(!chunks.length)chunks.push({start:0,end:1,heading:-1,title:'',text:''});
  return chunks;
}
function collectLinks(text){
  const links=new Set();
  for(const match of text.matchAll(/\[\[([^\]#|\n]{1,180})(?:[|#][^\]]*)?\]\]|\]\(([^()\n]{1,220}\.md)(?:#[^)]*)?\)|(?:^|[\s(`/\\])([\p{L}\p{N}_.-]{1,144}\.md)\b/gimu)) {
    let ref=match[1]||match[2]||match[3];
    if(/:\/\//.test(ref))continue;
    try{ref=decodeURIComponent(ref)}catch{continue}
    links.add(pointer(ref));
    if(links.size>=250)break;
  }
  return [...links];
}
// Rerank the selected passage of a maintained log using its section dates.
// Keep exact historical searches intact, even if a newer section has the same tags.
function preferCurrent(doc,lines,terms,hit) {
  if(!/(?:-STATUS|\/OPS|business\/BRIEF)\.md$/i.test(doc.label) ||
      terms.some(t=>/^20\d\d$|historical|previous|history|পুরোনো/.test(t)))return hit;
  const title=new Set(tokens(label(doc)));
  const focus=terms.filter(t=>!title.has(t)&&!['latest','current','update','progress','status','work','kaj','chilo'].includes(t));
  const status=doc.label.endsWith('-STATUS.md');
  let best=-Infinity,choice=hit;
  for(let i=0;i<lines.length;i++){
    if(!/^##\s/.test(lines[i]))continue;
    let last=i+1;
    while(last<lines.length&&!/^##\s/.test(lines[last]))last++;
    const heading=lines[i],section=lines.slice(i,last).join(' ');
    const words=new Set(tokens(section));
    const count=focus.filter(t=>words.has(t)).length;
    const date=Number((heading.match(/20\d\d-\d\d-\d\d/)?.[0]||'').replaceAll('-',''));
    const archived=/\bhistorical\b|superseded|obsolete/i.test(heading);
    const value=count*12+(date?5+date/1e8:0)+(status?i/lines.length:0)
      +(/\blatest\b|current precedence/i.test(heading)?8:0)-(archived?12:0);
    if(value>best){best=value;choice={first:i,last,heading:i};}
    i=last-1;
  }
  const old=new Set(tokens(lines.slice(hit.first,hit.last).join(' ')));
  return best>=12*focus.filter(t=>old.has(t)).length?choice:hit;
}
const lookupSql=`WITH matches AS MATERIALIZED (SELECT p.doc,p.first,p.last,p.heading,bm25(hits, 4.5, 2.0, 1.0) AS relevance
  FROM hits JOIN positions p ON p.id=hits.rowid
  WHERE hits MATCH ? AND (?='all' OR p.kind=? OR (?='notes' AND p.kind!='reports')))
  SELECT doc,first,last,heading,min(relevance) AS relevance FROM matches GROUP BY doc
  ORDER BY relevance LIMIT ?`;
function openCache(filename) {
  if(filename!==':memory:') {
    for(const suffix of ['', '-wal', '-shm', '-journal']) {
      const f=filename+suffix;
      if(fs.lstatSync(f,{throwIfNoEntry:false}) && !plain(f)) throw new Error('Unsafe cache target');
    }
  }
  const db=new DatabaseSync(filename);
  db.exec(`PRAGMA busy_timeout=12000; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS files(k TEXT PRIMARY KEY, stamp TEXT, refs TEXT, tags TEXT);
    CREATE TABLE IF NOT EXISTS positions(id INTEGER PRIMARY KEY,doc TEXT,first INTEGER,last INTEGER,heading INTEGER,kind TEXT);
    CREATE INDEX IF NOT EXISTS doc_positions ON positions(doc);
    CREATE VIRTUAL TABLE IF NOT EXISTS hits USING fts5(title,section,body,content='',contentless_delete=1);`);
  return db;
}
export class LinkedSearch {
  constructor(paths,store,redact) {
    this.paths=paths;this.store=store;this.redact=redact;
    const ns=digest(JSON.stringify([paths.workspace,paths.databaseFile,paths.cxRoot||'',paths.project||""]));
    this.filename=paths.root ? path.join(paths.root,'recall-v1-'+ns+'.sqlite') : ':memory:';
  }
  close(){this.db?.close();this.db=null;this.docs=null;this.pathsByName=null;}
  // Invalidate only the affected content when selection rules change.
  versioned(d) {return d?'3:'+d.stamp:undefined;}
  update(docs) {
    const db=this.db, rows=db.prepare('SELECT * FROM files').all();
    const stale=rows.filter(row=>this.versioned(docs.get(row.k))!==row.stamp);
    const seen=new Map(rows.map(x=>[x.k,x.stamp]));
    const todo=[...docs.values()].filter(d=>seen.get(d.id)!==this.versioned(d));
    this.lastChanged=todo.length;this.lastRemoved=stale.filter(r=>!docs.has(r.k)).length;
    if(!stale.length&&!todo.length)return rows;
    db.exec('BEGIN IMMEDIATE');
    try {
      const drop=db.prepare('DELETE FROM hits WHERE rowid IN (SELECT id FROM positions WHERE doc=?)');
      const clean=db.prepare('DELETE FROM positions WHERE doc=?');
      const forget=db.prepare('DELETE FROM files WHERE k=?');
      const pos=db.prepare('INSERT INTO positions(doc,first,last,heading,kind) VALUES(?,?,?,?,?)');
      const put=db.prepare('INSERT INTO hits(rowid,title,section,body) VALUES(?,?,?,?)');
      const save=db.prepare('INSERT INTO files VALUES(?,?,?,?)');
      const hashed=new Map();
      function encode(list){
        return list.map(t=>{
          if(!hashed.has(t))hashed.set(t,digest(t));
          return hashed.get(t);
        }).join(' ');
      }
      // Recheck transaction state after waiting for another client.
      const current=new Map(db.prepare('SELECT k,stamp FROM files').all().map(r=>[r.k,r.stamp]));
      for(const [id,stamp] of current)if(this.versioned(docs.get(id))!==stamp){
        drop.run(id);clean.run(id);forget.run(id);
      }
      for(const doc of docs.values()){
        if(current.get(doc.id)===this.versioned(doc))continue;
        const body=safeBody(doc,this.redact);
        if(!body)continue;
        const title=tokens(label(doc)), name=encode(title);
        const tags=new Set(title.filter(t=>concepts.has(t)));
        for(const c of parts(doc,body)){
          const words=tokens(c.text);
          for(const t of words)if(concepts.has(t))tags.add(t);
          const id=pos.run(doc.id,c.start,c.end,c.heading,doc.group).lastInsertRowid;
          put.run(id,name,encode(tokens(c.title)),encode(words));
        }
        save.run(doc.id,this.versioned(doc),JSON.stringify(collectLinks(body)),JSON.stringify([...tags]));
      }
      db.exec('COMMIT');
    } catch(e){ db.exec('ROLLBACK');throw e; }
    return db.prepare('SELECT * FROM files').all();
  }
  refresh() {
    if(!this.db){
      try {this.db=openCache(this.filename);}
      catch {this.db=openCache(':memory:'); this.temporary=true;}
    }
    const docs=snapshot(this.paths,this.store,this);
    const version=this.db.prepare('PRAGMA data_version').get().data_version;
    if(this.version===version && docs.size===this.docs?.size && [...docs].every(([id,d])=>this.docs.get(id)===d)){
      this.lastChanged=this.lastRemoved=0;
      return this.docs;
    }
    const rows=this.update(docs);
    this.currentRevision=this.nextRevision;
    this.version=rows.length===docs.size?version:null;
    this.pathsByName=new Map([...docs.values()].filter(x=>x.file).map(x=>[x.file,x]));
    const byName=new Map();
    for(const d of docs.values()){
      d.links=new Map();d.tags=[];d.refs=[];
      if(!d.entry) {
        const key=pointer(d.label);
        byName.set(key,byName.has(key)?null:d);
      }
    }
    for(const row of rows){
      const d=docs.get(row.k);if(!d||this.versioned(d)!==row.stamp)continue;
      d.tags=JSON.parse(row.tags);
      for(const ref of JSON.parse(row.refs)){
        const to=byName.get(ref);
        if(to && to!==d){
          d.links.set(to.id,'REFERENCES');
          if(!to.links.has(d.id))to.links.set(d.id,'REFERENCED_BY');
        }
      }
    }
    this.docs=docs;
    return docs;
  }

  find(query,limit,category='all') {
    const docs=this.refresh();
    const terms=unique(tokens(query)).slice(0,24);
    if(!terms.length)return [];
    const sql=this.db.prepare(lookupSql);
    const hashes=terms.map(digest);
    const options=new Map();
    for(const op of terms.length===1?[' AND ']:[' AND ',' OR ']){
      const rows=sql.all(hashes.join(op),category,category,category,Math.max(64,limit*10));
      for(const r of rows){
        const d=docs.get(r.doc);
        if(!d)continue;
        const name=tokens(label(d));
        const titleMatches=terms.filter(t=>name.includes(t)).length;
        const businessQuery=terms.includes('codexence')&&terms.some(t=>['price','package'].includes(t));
        const priority=businessQuery&&d.label.endsWith('/business/BRIEF.md')?14:0;
        const bonus=priority+d.importance+titleMatches*4+(d.label.endsWith('/OPS.md')?6:0)+(d.label.startsWith("profile-")&&terms.includes("profile")?8:0)+(op===' AND '?20:0);
        const score=bonus-r.relevance;
        if(!options.has(d.id)||options.get(d.id).score<score)options.set(d.id,{d,r,score});
      }
      if(options.size)break;
    }
    const ranked=[...options.values()].sort((a,b)=>b.score-a.score||b.d.mtime-a.d.mtime);
    const results=[],seen=new Set();
    for(const {d,r,score} of ranked){
      const body=safeBody(d,this.redact);if(!body)continue;
      const lines=body.split('\n');
      Object.assign(r,preferCurrent(d,lines,terms,r));
      const title=label(d), heading=r.heading<0?'':(lines[r.heading]||'').replace(/^#+\s*/,'').trim();
      const phrases=new Set(tokens(title+' '+heading));
      let bestLine='',bestRank=-1,line=0;
      for(let i=r.first;i<r.last;i++){
        const text=(lines[i]||'').trim();if(!text||text==='[restricted line]')continue;
        if(i===r.heading && lines.slice(i+1,r.last).some(x=>x.trim() && !/^#|^\[restricted line\]/.test(x.trim())))continue;
        const words=new Set(tokens(text));
        const rank=terms.filter(t=>words.has(t)).length*5+(i!==r.heading?1:0)+(/^(?:[-*] )?(?:next|pending|outcome|result|current|remaining)\b/i.test(text)?1:0)+(text.length>30?0.5:0);
        if(rank>bestRank){bestLine=text;bestRank=rank;line=i+1;}
      }
      const section=d.entry?d.entry.category:heading||title;
      if(!bestLine || (!terms.some(t=>phrases.has(t)) && bestRank<5))continue;
      if(bestLine.length>720){
        const lower=norm(bestLine);
        const hits=terms.map(t=>lower.indexOf(t)).filter(i=>i>=0);
        const at=hits.length?Math.max(0,Math.min(...hits)-160):0;
        bestLine=(at?'…':'')+bestLine.slice(at,at+720)+'…';
      }
      const content=d.entry?d.entry.title+': '+bestLine:bestLine;
      const key=norm(content).replace(/\s+/g,' ');
      if(seen.has(key))continue;seen.add(key);
      const matched=new Set(tokens(title+' '+heading+' '+bestLine));
      results.push({d,section:section.slice(0,135),line,content:content.slice(0,900),
        score:score+terms.filter(t=>matched.has(t)).length*7});
      if(results.length>=Math.max(8,limit*2))break;
    }
    return results.sort((a,b)=>b.score-a.score||b.d.mtime-a.d.mtime).slice(0,limit);
  }
  nearby(doc,query,limit=3){
    const keys=unique(tokens(query)).filter(t=>doc.tags.includes(t));
    const related=[];
    for(const d of this.docs.values()){
      if(d===doc||d.entry||d.group==='reports'||d.group==='core'||/^20\d\d-/.test(d.label))continue;
      const direct=doc.links.get(d.id);
      const common=keys.filter(t=>d.tags.includes(t));
      if(!direct&&!common.length)continue;
      const matches=common.filter(t=>tokens(label(d)).includes(t)).length;
      const rank=(direct?25:0)+matches*8+Math.min(3,common.length)*3+d.importance;
      related.push({d,relation:direct||'SHARED_TOPIC',reason:direct?'':common.join(', '),rank});
    }
    return related.sort((a,b)=>b.rank-a.rank||b.d.mtime-a.d.mtime).slice(0,limit);
  }
  search(query,limit,category) {
    const hits=this.find(query,limit,category);
    if(!hits.length)return 'No matching shared-memory records were found.';
    return this.redact(hits.map(({d,section,line,content},i)=>{
      const links=category==='reports'?[]:this.nearby(d,query,2);
      const where=d.entry?'':' | Line: '+line;
      const out=[`[Match ${i+1}] Source: ${d.label} | Section: ${section}${where}`,`Content: ${content}`];
      for(const l of links)out.push((l.reason?'Related via '+l.reason:l.relation)+' → '+l.d.label);
      return out.join('\n');
    }).join('\n\n')).slice(0,22000);
  }
  network(query,base) {
    const hits=this.find(query,10);
    const nodes=new Map(),edges=[],matched=new Map();
    const node=d=>({
      id:(d.group==='notes'||d.group==='reports')?'topic:'+d.label.replace(/\.md$/i,'').toLowerCase():'source:'+d.id,
      type:d.entry?'Shared_Memory':d.group==='notes'?'Topic_Document':'Source_Document',
      label:d.entry?d.entry.category+' / '+d.entry.title.slice(0,95):d.label,attributes:{collection:d.group}
    });
    const include=n=>{if(!nodes.has(n.id))nodes.set(n.id,n);return n;};
    const link=(source,target,relation,details='')=>{
      if(source!==target && !edges.some(e=>e.source===source&&e.target===target&&e.relation===relation))
        edges.push({source,target,relation,details});
    };
    const known=base.nodes.filter(n=>!['Topic_Document','Shared_Memory_Category'].includes(n.type));
    const terms=unique(tokens(query));
    for(const n of known){
      const text=tokens(n.label+' '+(n.attributes.aliases||[]).join(' '));
      if(terms.length&&terms.every(t=>text.includes(t)))matched.set(n.id,include(n));
    }
    for(const {d} of hits){
      const n=include(node(d));matched.set(n.id,n);
      for(const rel of this.nearby(d,query,3)){
        const m=include(node(rel.d));
        if(rel.relation==='REFERENCED_BY')link(m.id,n.id,'REFERENCES');
        else link(n.id,m.id,rel.relation,rel.reason);
      }
    }
    // Only traverse direct neighbors of the original seeds. A hub must not
    // drag every personal topic into a query for the search engine itself.
    const fixed=new Map(known.map(n=>[n.id,n]));
    for(const e of base.edges){
      if(!matched.has(e.source)&&!matched.has(e.target))continue;
      if(!fixed.has(e.source)||!fixed.has(e.target))continue;
      include(fixed.get(e.source));include(fixed.get(e.target));link(e.source,e.target,e.relation);
    }
    const selected=[...nodes.values()].slice(0,LIMITS.graphNodes);
    const ids=new Set(selected.map(n=>n.id));
    return {query,matched_entities:[...matched.values()].slice(0,12),
      connected_network:{nodes:selected,edges:edges.filter(e=>ids.has(e.source)&&ids.has(e.target)).slice(0,LIMITS.graphEdges)},
      graph_generated_at:new Date().toISOString()};
  }
}
