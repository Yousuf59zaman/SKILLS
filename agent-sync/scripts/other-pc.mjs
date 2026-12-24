// Prepare a reviewed other-PC handoff for a single SKILLS main publication.
// This module never fetches, installs, commits, pushes, or executes content from the note.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const guide = 'OTHER-PC.md';
const base = 'refs/remotes/origin/main';
const official = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)Yousuf59zaman\/SKILLS(?:\.git)?\/?$/i;
const section = '## Additional steps\n';
const quote = s => String.fromCharCode(96) + s + String.fromCharCode(96);
const clean = s => s.replaceAll('\r\n','\n');
function git(dir,...args) {
  return execFileSync('git',['-C',dir,...args],{
    encoding:'utf8',windowsHide:true,timeout:20000,maxBuffer:16*1024*1024,stdio:['ignore','pipe','ignore']
  });
}
function lines(output) { return output.split('\0').filter(Boolean); }

export function isSkillsMain(dir,requestedRepo='') {
  if (git(dir,'branch','--show-current').trim()!=='main') return false;
  const known=official.test(git(dir,'remote','get-url','origin').trim());
  if (!known && requestedRepo.toLowerCase()==='yousuf59zaman/skills')
    throw Error('Confirm the SKILLS main origin before publishing.');
  return known;
}

function render(dir,head) {
  if (!isSkillsMain(dir) || git(dir,'rev-parse','--show-prefix').trim() ||
      !official.test(git(dir,'remote','get-url','--push','origin').trim()))
    throw Error('Use the official SKILLS checkout on main.');
  const parent=git(dir,'rev-parse',base).trim();
  git(dir,'merge-base','--is-ancestor',parent,'HEAD');
  const diff=['diff','--no-ext-diff','--no-textconv','--no-renames','--no-abbrev','-z',
    ...(head ? [parent,'HEAD'] : ['--cached',parent]),'--','.',':(exclude)'+guide];
  const raw=git(dir,'diff','--raw',...diff.slice(1));
  if (!raw) throw Error('No outgoing changes besides the handoff. Skip the push.');
  const files=lines(git(dir,'diff','--name-only',...diff.slice(1)));
  const inventory = ref => new Set(lines(ref ? git(dir,'ls-tree','-rz','--name-only',ref) : git(dir,'ls-files','-z')));
  const tree=inventory(head?'HEAD':null), old=inventory(parent);
  const skills=new Set(), removed=new Set(), manual=new Set();
  let browser=false, repoDocs=false;
  for (const file of files) {
    const [name]=file.split('/');
    if (/^(?:\.system|codex-execution-policy)$/i.test(name)) throw Error('Excluded skill or system path is in the outgoing diff.');
    const marker=name+'/SKILL.md';
    if (tree.has(marker) || old.has(marker)) {
      if (!/^[a-z0-9][a-z0-9_-]*$/i.test(name)) throw Error('Review a nonstandard skill path.');
      (tree.has(marker)?skills:removed).add(name);
    } else if (/^tools\/(?:personal-chrome|codex-muse-launcher)\//.test(file)) {
      browser=true;
    } else if (/^(?:AGENTS\.md|CLAUDE\.md|GEMINI\.md|README\.md|\.github\/copilot-instructions\.md|\.gitignore|\.gitattributes)$/.test(file)) {
      repoDocs=true;
    } else {
      manual.add(/^[a-z0-9._-]+$/i.test(name)?name:'other files');
    }
  }
  const hash=createHash('sha256').update(parent).update('\0').update(raw).digest('hex');
  const list=set=>[...set].sort().map(quote).join(', ');
  const body=['# Apply this SKILLS update on another PC','',
    '<!-- skills-payload '+hash+' -->','',
    'After an owner-requested agent pull, read [AGENTS.md](AGENTS.md) and the [apply procedure](agent-sync/references/other-pc.md). Use the freshly pulled revision and respect any narrower request.',
    '','## What to apply',''];
  if (skills.size) {
    body.push('- Update only these skills in eligible installed clients using the scoped backup and comparison procedure. '+list(skills)+'.');
    if (skills.has('agent-sync')) body.push('- Refresh the standard Agent Sync copies first. Keep customized clients intact and use the reviewed checkout for publishing and installation. Update the managed pull and push reminder through the after-pull preview, apply and verification sequence.');
    if (skills.has('project-workflow')) body.push('- Preview '+quote('node ./agent-sync/scripts/agent-sync.mjs skills --install-workflow')+' and inspect the targets before applying. Verify the workflow blocks after the update.');
  }
  if (removed.size) body.push('- Check removals or renames without deleting any local copy. '+list(removed)+'.');
  if (repoDocs) body.push('- Repository instructions and metadata take effect from the refreshed checkout. Keep local personal instructions intact.');
  if (browser) body.push('- Follow the [personal Chrome guide](tools/personal-chrome/README.md) for the compatible launcher and plugin updates. Pairing stays on the destination PC.');
  if (manual.size) body.push('- Use the specific instructions below for '+list(manual)+'.');
  if (!skills.size && !removed.size && !browser && !manual.size)
    body.push('- No additional local setup is required for this revision.');
  body.push('','## Verify and recover','',
    'Compare each installed target with the reviewed source and repeat the preview. Report unchanged, applied, missing and blocked targets. Reload affected clients only as needed. If a change fails, restore only its private backup after checking for subsequent edits. Never transfer credentials or machine bindings.','');
  return {body:body.join('\n'), extraRequired:!!(manual.size || removed.size)};
}

function currentNote(dir,ref) {
  const list=ref ? git(dir,'ls-tree','-z',ref,'--',guide) : git(dir,'ls-files','-s','-z','--',guide);
  if (!list) return '';
  if (!/^100644 /.test(list) || lines(list).length!==1) throw Error('Expected one regular OTHER-PC.md file.');
  return clean(git(dir,'show',ref+':'+guide));
}

export function checkOtherPc(dir,head=false) {
  const {body,extraRequired}=render(dir,head);
  const note=currentNote(dir,head?'HEAD':'');
  if (/(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|github_pat_|gh[pousr]_[a-zA-Z0-9_]{24,}|(?:access_token|client_secret|password|browserFingerprint)\s*["']?\s*[:=]\s*["']?[^\s]{8,})/i.test(note))
    throw Error('Remove private values from the handoff and review the staged files.');
  if (!note.startsWith(body)) throw Error('Missing or stale OTHER-PC.md. Re-run prepare for the current outgoing diff.');
  const rest=note.slice(body.length).trimStart();
  if ((extraRequired || rest) && (!rest.startsWith(section) || !rest.slice(section.length).trim()))
    throw Error('Add specific local instructions under "## Additional steps", review and stage OTHER-PC.md.');
  return true;
}

export function prepareOtherPc(dir) {
  const {body,extraRequired}=render(dir,false);
  const dest=path.join(dir,guide);
  const st=fs.lstatSync(dest,{throwIfNoEntry:false});
  if (st && (!st.isFile() || st.isSymbolicLink() || st.nlink!==1)) throw Error('Unsafe OTHER-PC.md target.');
  const indexed=currentNote(dir,'');
  if ((st ? clean(fs.readFileSync(dest,'utf8')) : '')!==indexed)
    throw Error('Preserve the unstaged handoff edits before preparing a new note.');
  if (indexed.startsWith(body)) return checkOtherPc(dir);
  const previous=currentNote(dir,'HEAD');
  if (indexed!==previous && !(indexed.startsWith('# Apply this SKILLS update on another PC\n\n<!-- skills-payload ') && !indexed.includes(section)))
    throw Error('Review the existing staged note before regenerating it.');
  if (st && !indexed) throw Error('Untracked handoff file exists.');
  const draft=body+(extraRequired?'\n'+section:'');
  fs.writeFileSync(dest,draft,{flag:st?'w':'wx'});
  git(dir,'add','--',guide);
  return checkOtherPc(dir);
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const [mode,...extra]=process.argv.slice(2);
    if (extra.length || !['prepare','check','check-head'].includes(mode))
      throw Error('Use prepare, check or check-head from the SKILLS main checkout.');
    if (mode==='prepare') prepareOtherPc(process.cwd());
    else checkOtherPc(process.cwd(),mode==='check-head');
    console.log('OTHER-PC.md matches the outgoing SKILLS main update.');
  } catch (error) {
    console.error(error.status ? 'Check the main branch, fetched origin/main and Git index.' : error.message);
    process.exitCode=1;
  }
}
