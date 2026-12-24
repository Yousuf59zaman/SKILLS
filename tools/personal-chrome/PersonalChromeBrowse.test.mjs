// Pure fixtures. No extension calls, real tabs or network access.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createGuard, selectPersonal } from './PersonalChromeBrowse.mjs';

const owner = 'test-personal';
const other = 'test-muse';
const fingerprint = id => createHash('sha256').update(id).digest('hex');
const paired = {id:owner, name:'Fixture', connected:true, driver:'cdp-extension', transport:'extension'};
const shared = {...paired, id:other, name:'Muse Browser'};
const state = (...browsers) => ({extension:{connected:true, protocolCompatible:true, browsers}});
const fresh = () => createGuard(owner, () => owner);
const response = fields => ({structuredContent:fields});
function open(g, tab) {
  const call = g.prepare('navigate', {url:'about:blank'});
  const out = g.finish(call, response({tab,browser:owner}));
  assert.ok(!out.isError);
}

test('the paired extension wins regardless of preferred browser or order', () => {
  for (const s of [state(shared,paired), state(paired,shared), state(paired)]) {
    assert.equal(selectPersonal(s,fingerprint(owner)),owner);
  }
});
test('reject missing, disconnected, renamed-to-Muse, incompatible or ambiguous connections', () => {
  for (const s of [null,state(),state(shared),state(paired,paired),state(paired,{...shared,name:owner}),
      state({...paired,connected:false}),state({...paired,name:shared.name}),state({...paired,driver:'other'}),
      state({...paired,transport:'other'}),state({...paired,id:'new-pairing'})]) {
    assert.throws(() => selectPersonal(s,fingerprint(owner)), /unavailable/);
  }
  for (const flag of ['connected','protocolCompatible']) {
    const s = state(paired); s.extension[flag] = false;
    assert.throws(() => selectPersonal(s,fingerprint(owner)), /unavailable/);
  }
});
test('new tabs are pinned and grouped per worker, even with conflicting input', () => {
  const g = fresh();
  const first = g.prepare('navigate',{browser:other,group:'foreign'});
  const second = g.prepare('tabs',{action:'new'});
  assert.equal(first.args.browser,owner);
  assert.equal(second.args.browser,owner);
  assert.equal(first.args.group,second.args.group);
  assert.notEqual(first.args.group,fresh().prepare('navigate').args.group);
  assert.notEqual(first.args.group,'foreign');
});
test('a failed or unverified new tab never becomes owned', () => {
  const g = fresh(), call = g.prepare('tabs',{action:'new'});
  for (const r of [response({tab:5,browser:other}), response({tab:5}), response({tab:5,browser:owner,existed:true}),
      {isError:true,...response({tab:5,browser:owner})}]) {
    assert.ok(g.finish(call,r).isError);
    assert.throws(() => g.prepare('click',{tab:5}));
  }
});
test('tabs are scoped to the worker, including confirmed popups and closure', () => {
  const g = fresh(); open(g,5);
  const click = g.prepare('click',{tab:'5',browser:other});
  assert.equal(click.args.tab,5);
  assert.equal(click.args.browser,undefined);
  g.finish(click,response({newTabs:[{tab:6,browser:owner},{tab:7,browser:other}]}));
  assert.equal(g.prepare('snapshot',{tab:6}).args.tab,6);
  assert.throws(() => g.prepare('snapshot',{tab:7}));
  assert.throws(() => fresh().prepare('snapshot',{tab:5}));
  assert.deepEqual(g.prepare('tabs').local.structuredContent.tabs,[{tab:5},{tab:6}]);
  g.finish(g.prepare('tabs',{action:'close',tab:5}),response({closed:[5]}));
  assert.throws(() => g.prepare('click',{tab:5}));
  assert.deepEqual(g.prepare('status').local.structuredContent.tabs,[{tab:6}]);
});
test('reject foreign tabs, aliases, group commands, page supplied ids and raw execution', () => {
  const g = fresh(); open(g,1);
  for (const [name,input] of [['tabs',{action:'new',id:'external'}],['tabs',{action:'new',windowOf:1}],
      ['tabs',{action:'close',group:'all'}],['tabs',{action:'close',tabs:[1,2]}],
      ['navigate',{action:'back'}],['snapshot',{tab:true}],['click',{tab:'1e0'}],
      ['execute',{tab:1}],['settings',{tab:1}]]) assert.throws(() => g.prepare(name,input));
  g.finish(g.prepare('eval',{tab:1}),response({newTabs:[2]}));
  assert.throws(() => g.prepare('snapshot',{tab:2}));
});
test('stop when the pairing changes during a task', () => {
  let current = owner;
  const g = createGuard(owner,() => current); open(g,4); current = other;
  assert.throws(() => g.prepare('click',{tab:4}), /unavailable/);
  assert.throws(() => g.prepare('navigate'), /unavailable/);
});
