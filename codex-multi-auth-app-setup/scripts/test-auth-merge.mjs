import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const modern=fs.readFileSync(path.join(here,'apply-setup.mjs'),'utf8');
const legacy=fs.readFileSync(path.join(here,'apply-refresh-guard.mjs'),'utf8');
function literal(source,name){const start=source.indexOf('const '+name+' = `');assert.ok(start>=0);const end=source.indexOf('\n`;',start);assert.ok(end>start);const box={};vm.runInNewContext(source.slice(start,end+3)+'\nglobalThis.value='+name+';',box);return box.value;}
const capture=literal(modern,'CAPTURE_HELPER');
const helpers=['COMMON_HELPERS','MODULAR_PERSIST_HELPERS','MODULAR_AUTOSYNC_HELPERS'];
function fixture(code,entry,extraBox={}){
 const snap={accountId:'synthetic-account',email:'fixture@example.invalid',refreshToken:'dummy-new-refresh',accessToken:'dummy-new-access',expiresAt:123456};
 const storage={accounts:[{accountId:'synthetic-account',email:'fixture@example.invalid',refreshToken:'dummy-old-refresh',accessToken:'dummy-old-access',expiresAt:1}],activeIndex:0};
 const state={accounts:[snap],activeAccountId:snap.accountId};let saves=0;
 const match=(accounts,candidate)=>{let found=accounts.map((a,i)=>({a,i})).filter(({a})=>(candidate.accountId&&a.accountId===candidate.accountId)||(candidate.email&&a.email===candidate.email)||(candidate.refreshToken&&a.refreshToken===candidate.refreshToken));return found.length===1?found[0].i:undefined;};
 const box={structuredClone,loadCodexCliState:async()=>state,findMatchingAccountIndex:match,sanitizeEmail:v=>typeof v==='string'?v.trim().toLowerCase():undefined,extractAccountId:()=>undefined,applyTokenAccountIdentity:(a,id)=>{if(id&&a.accountIdSource!=='org'&&a.accountId!==id){a.accountId=id;return true;}return false;},saveAccounts:async()=>{saves++;},saveAccountsWithRetry:async()=>{saves++;},withAccountStorageTransaction:async cb=>cb(storage,async()=>{saves++;}),...extraBox};
 const runnable=code.replace('export async function','async function').replace(/\$\{CAPTURE_HELPER_VERSION\}/g,'CMA_CAPTURE_BACK_V2');
 vm.runInNewContext(runnable+'\nglobalThis.execute='+entry+';',box);
 return {snap,state,storage,run:box.execute,saves:()=>saves};
}
test('modern capture updates rotated credentials on matched existing account',async()=>{const f=fixture(capture,'captureCodexCliAuthIntoStorage');assert.equal(await f.run(f.storage),true);assert.equal(f.storage.accounts[0].refreshToken,f.snap.refreshToken);assert.equal(f.storage.accounts[0].accessToken,f.snap.accessToken);assert.equal(f.storage.accounts[0].expiresAt,f.snap.expiresAt);});
test('modern capture is idempotent',async()=>{const f=fixture(capture,'captureCodexCliAuthIntoStorage');await f.run(f.storage);assert.equal(await f.run(f.storage),false);});
test('modern capture never creates unmatched accounts',async()=>{const f=fixture(capture,'captureCodexCliAuthIntoStorage');f.storage.accounts[0].accountId='other';f.storage.accounts[0].email='other@example.invalid';assert.equal(await f.run(f.storage),false);assert.equal(f.storage.accounts.length,1);});
test('modern empty snapshot cannot erase a stored refresh token',async()=>{const f=fixture(capture,'captureCodexCliAuthIntoStorage');f.snap.refreshToken='';await f.run(f.storage);assert.equal(f.storage.accounts[0].refreshToken,'dummy-old-refresh');});
test('modern organization identity is preserved',async()=>{const f=fixture(capture,'captureCodexCliAuthIntoStorage');f.storage.accounts[0].accountId='org-fixture';f.storage.accounts[0].accountIdSource='org';await f.run(f.storage);assert.equal(f.storage.accounts[0].accountId,'org-fixture');});
test('modern missing snapshot does not mutate storage',async()=>{const f=fixture(capture,'captureCodexCliAuthIntoStorage');f.state.accounts=[];const before=JSON.stringify(f.storage);assert.equal(await f.run(f.storage),false);assert.equal(JSON.stringify(f.storage),before);});
for(const name of helpers){
 test(name+' captures complete auth snapshot',async()=>{const f=fixture(literal(legacy,name),'importCurrentCodexAuthIntoStorage');const r=await f.run(f.storage,{persist:true});assert.equal(r.changed,true);assert.equal(f.storage.accounts[0].refreshToken,f.snap.refreshToken);assert.equal(f.storage.accounts[0].accessToken,f.snap.accessToken);if(name!=='MODULAR_PERSIST_HELPERS')assert.equal(f.saves(),1);});
 test(name+' refuses incomplete auth snapshot',async()=>{const f=fixture(literal(legacy,name),'importCurrentCodexAuthIntoStorage');f.snap.accessToken='';const before=JSON.stringify(f.storage);assert.equal((await f.run(f.storage)).changed,false);assert.equal(JSON.stringify(f.storage),before);});
 test(name+' does not create or overwrite unmatched account',async()=>{const f=fixture(literal(legacy,name),'importCurrentCodexAuthIntoStorage');f.storage.accounts[0].accountId='other';f.storage.accounts[0].email='other@example.invalid';const before=JSON.stringify(f.storage);assert.equal((await f.run(f.storage)).changed,false);assert.equal(JSON.stringify(f.storage),before);});
}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cma-merge-fixture-'));
function packageFixture(version){const p=path.join(tmp,version);fs.mkdirSync(path.join(p,'dist','lib'),{recursive:true});fs.writeFileSync(path.join(p,'package.json'),JSON.stringify({version,type:'module'}));fs.writeFileSync(path.join(p,'dist','lib','codex-manager.js'),'// synthetic unpatched source\n');return p;}
const home=path.join(tmp,'synthetic-home');fs.mkdirSync(home);fs.writeFileSync(path.join(home,'auth.json'),'SYNTHETIC SENTINEL ONLY');
function runGuard(pkg,args=[]){return spawnSync(process.execPath,[path.join(here,'apply-refresh-guard.mjs'),'--package-root',pkg,'--codex-home',home,...args],{encoding:'utf8',env:{...process.env,CODEX_HOME:home,CODEX_CLI_AUTH_PATH:path.join(home,'auth.json'),CODEX_CLI_ACCOUNTS_PATH:path.join(home,'accounts.json')},timeout:10000});}
test('legacy default invocation is read-only',()=>{const pkg=packageFixture('2.3.0'),before=fs.readFileSync(path.join(pkg,'dist/lib/codex-manager.js'),'utf8');const r=runGuard(pkg);assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/changedFiles=0/);assert.equal(fs.readFileSync(path.join(pkg,'dist/lib/codex-manager.js'),'utf8'),before);assert.deepEqual(fs.readdirSync(home),['auth.json']);});
test('legacy guard refuses newer 2.19.1 even with apply',()=>{const r=runGuard(packageFixture('2.19.1'),['--apply']);assert.equal(r.status,1);assert.match(r.stderr,/Legacy guard refuses/);assert.deepEqual(fs.readdirSync(home),['auth.json']);});
test('legacy guard refuses unknown major versions',()=>{const r=runGuard(packageFixture('3.0.0'),['--apply']);assert.equal(r.status,1);assert.match(r.stderr,/Legacy guard refuses/);});
test('legacy copied-auth verifier requires explicit auth-read authorization',()=>{const r=runGuard(packageFixture('2.2.0'),['--verify-temp']);assert.equal(r.status,1);assert.match(r.stderr,/requires authorized/);assert.deepEqual(fs.readdirSync(home),['auth.json']);});
test('conflicting apply/check flags fail before changes',()=>{const r=runGuard(packageFixture('2.3.1'),['--apply','--check-only']);assert.equal(r.status,1);assert.match(r.stderr,/not both/);});
test('all three legacy integration points remain present',()=>{for(const marker of ['monolithic switch pre-import','monolithic app startup import','monolithic drift-sync import','modular persist pre-import','modular app startup import','modular menu drift-sync import'])assert.ok(legacy.includes(marker));});
test('modern switch and same-account capture branches remain present',()=>{assert.ok(modern.includes('storage.activeIndex !== targetIndex'));assert.ok(modern.includes('storage.activeIndex === targetIndex'));assert.ok(modern.includes('SHARED-CANONICAL-REVISION'));assert.ok(modern.includes('refusing to downgrade'));});
test('modern script directory uses safe file URL conversion',()=>assert.ok(modern.includes('path.dirname(fileURLToPath(import.meta.url))')));
test('modern v2 covers all 4 modular entrypoints and ECODEXSWITCHREFRESH guard',()=>{
 for(const marker of ['CMA_CAPTURE_BACK_V2','CMA_ACTIVE_SYNC_CAPTURE_V2','CMA_LOGIN_MENU_CAPTURE_V2','CMA_BEST_CMD_CAPTURE_V2','ECODEXSWITCHREFRESH','compareSemver','queryLatestNpmVersion']){
  assert.ok(modern.includes(marker),'missing marker: '+marker);
 }
});
test('modern capture direct auth.json read beats stale loadCodexCliState',async()=>{
 const syntheticRt='rt-from-auth-json';
 const syntheticAt='at-from-auth-json';
 const authPayload=JSON.stringify({auth_mode:'chatgpt',tokens:{refresh_token:syntheticRt,access_token:syntheticAt,account_id:'synthetic-account'},email:'fixture@example.invalid'});
 const f=fixture(capture,'captureCodexCliAuthIntoStorage',{
  getCodexCliAuthPath:()=>'/synthetic/auth.json',
  readFile:async()=>authPayload,
  extractAccountEmail:()=>'fixture@example.invalid',
  decodeJWT:()=>({exp:9999999}),
 });
 assert.equal(await f.run(f.storage),true);
 assert.equal(f.storage.accounts[0].refreshToken,syntheticRt);
 assert.equal(f.storage.accounts[0].accessToken,syntheticAt);
 assert.equal(f.storage.accounts[0].expiresAt,9999999000);
});
test('modern capture matches org account uniquely via codexCliAccountIdFor without mutating org id',async()=>{
 const f=fixture(capture,'captureCodexCliAuthIntoStorage',{
  codexCliAccountIdFor:(acc)=>acc.accountId==='org-123'?'ws-mapped-uuid':acc.accountId,
 });
 f.storage.accounts[0].accountId='org-123';
 f.storage.accounts[0].accountIdSource='org';
 f.storage.accounts[0].email=undefined;
 f.snap.accountId='ws-mapped-uuid';
 f.snap.email=undefined;
 f.state.activeAccountId='ws-mapped-uuid';
 assert.equal(await f.run(f.storage),true);
 assert.equal(f.storage.accounts[0].refreshToken,'dummy-new-refresh');
 assert.equal(f.storage.accounts[0].accountId,'org-123');
});
test('modern capture refuses conflicting --apply and --check flags',()=>{
 const r=spawnSync(process.execPath,[path.join(here,'apply-setup.mjs'),'--apply','--check'],{encoding:'utf8',timeout:10000});
 assert.equal(r.status,1);
 assert.match(r.stderr,/not both/);
});
test('apply-setup includes orphaned runtime-proxy detection and unbind/disable remediation',()=>{
 for(const marker of ['inspectAndCleanRuntimeProxy','codex-multi-auth-runtime-proxy','unbind-app','--keep-runtime-proxy']){
  assert.ok(modern.includes(marker),'missing proxy remediation marker: '+marker);
 }
});
test('codex-app.ps1 rev 16+ works in standalone mode without Backend-Control.ps1 and stays fail-closed in shared mode',()=>{
 const ps1=path.join(here,'codex-app.ps1');
 const ps1Text=fs.readFileSync(ps1,'utf8');
 const revMatch=/SHARED-CANONICAL-REVISION=(\d+)/.exec(ps1Text);
 assert.ok(revMatch&&Number(revMatch[1])>=16,'expected SHARED-CANONICAL-REVISION >= 16');
 if(process.platform!=='win32') return;
 const psBin='powershell.exe';
 const bridgeAbsent=path.join(tmp,'no-bridge-standalone');
 const bridgeShared=path.join(tmp,'shared-no-ctl');
 fs.mkdirSync(bridgeShared,{recursive:true});
 fs.writeFileSync(path.join(bridgeShared,'routing-enabled.json'),'{}');
 const harness=`
$ErrorActionPreference='Stop'
. ${JSON.stringify(ps1)}
function New-FakeSeams {
  $script:log = [System.Collections.ArrayList]::new()
  return @{
    ListProcesses = { @() }
    GetProcessById = { param($id) $null }
    StopProc = { param($id) [void]$script:log.Add("stop:$id") }
    SleepMs = { param($ms) }
    SleepSec = { param($s) }
    GetAppx = { param($n) [pscustomobject]@{ PackageFamilyName = 'OpenAI.Codex_synthetic' } }
    StartProc = { param($p) [void]$script:log.Add("start:$p") }
    RunMultiAuthSwitch = { param($idx) [void]$script:log.Add("switch:$idx"); return 0 }
  }
}
$m1='Local\\CmaTestStandalone1_'+[Guid]::NewGuid().ToString('N')
$s1=New-FakeSeams
Invoke-CodexApp -Target $null -TargetAccount 0 -Account 0 -WaitSeconds -1 -MutexName $m1 -BridgeDirOverride ${JSON.stringify(bridgeAbsent)} -Seams $s1
if (-not ($script:log -contains 'start:shell:AppsFolder\\OpenAI.Codex_synthetic!App')) { throw 'standalone restart did not launch app' }

$m2='Local\\CmaTestStandalone2_'+[Guid]::NewGuid().ToString('N')
$s2=New-FakeSeams
Invoke-CodexApp -Target 'switch' -TargetAccount 2 -Account 0 -WaitSeconds -1 -MutexName $m2 -BridgeDirOverride ${JSON.stringify(bridgeAbsent)} -Seams $s2
if (-not ($script:log -contains 'switch:2')) { throw 'standalone switch did not call RunMultiAuthSwitch 2' }
if (-not ($script:log -contains 'start:shell:AppsFolder\\OpenAI.Codex_synthetic!App')) { throw 'standalone switch did not relaunch app' }

$m3='Local\\CmaTestStandalone3_'+[Guid]::NewGuid().ToString('N')
$s3=New-FakeSeams
Invoke-CodexApp -Target $null -TargetAccount 0 -Account 0 -StopOnly -WaitSeconds -1 -MutexName $m3 -BridgeDirOverride ${JSON.stringify(bridgeAbsent)} -Seams $s3
if ($script:log -contains 'start:shell:AppsFolder\\OpenAI.Codex_synthetic!App') { throw 'standalone StopOnly unexpectedly launched app' }

$m4='Local\\CmaTestSharedFence_'+[Guid]::NewGuid().ToString('N')
$s4=New-FakeSeams
$sharedThrew=''
try {
  Invoke-CodexApp -Target $null -TargetAccount 0 -Account 0 -WaitSeconds -1 -MutexName $m4 -BridgeDirOverride ${JSON.stringify(bridgeShared)} -Seams $s4
} catch {
  $sharedThrew = $_.Exception.Message
}
if ($sharedThrew -notmatch 'cannot be verified settled') { throw "shared mode did not fail closed on missing Backend-Control.ps1: $sharedThrew" }
Write-Output 'CODEX_APP_STANDALONE_AND_SHARED_TESTS_OK'
`;
 const r=spawnSync(psBin,['-NoProfile','-ExecutionPolicy','Bypass','-Command',harness],{encoding:'utf8',timeout:20000});
 assert.equal(r.status,0,`PowerShell codex-app harness failed:\nstdout: ${r.stdout}\nstderr: ${r.stderr}`);
 assert.match(r.stdout,/CODEX_APP_STANDALONE_AND_SHARED_TESTS_OK/);
});
test.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
