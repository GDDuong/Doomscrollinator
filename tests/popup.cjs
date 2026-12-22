const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const dir=process.argv[2]||"extension";
const read=f=>fs.readFileSync(dir+'/'+f,'utf8');
async function fixture(tab,stored={}){
 const nodes={},html=read('popup.html');
 for(const id of ['settings','totalAds','totalTime','enabled','skipAds','adNote','youtube','tiktok','instagram','facebook','status','quip']){
   assert.ok(html.includes('id="'+id+'"'));
   nodes[id]={id,addEventListener:(k,f)=>nodes[k]=f};
 }
 for(let plays=1;plays<=3;plays++){
  assert.ok(html.includes('name="plays" value="'+plays+'"'));
  nodes['input[value="'+plays+'"]']={name:'plays',value:String(plays)};
 }
 nodes.footer={classList:{toggle:(key,flag)=>nodes.ready=flag}};
 const chrome={runtime:{openOptionsPage:async()=>nodes.opened=true},storage:{onChanged:{addListener:f=>nodes.changed=f},local:{get:async defaults=>({...defaults,...stored}),set:async opts=>Object.assign(stored,opts)}},
   tabs:{query:async()=>[{id:1}],sendMessage:async()=>{if(!tab)throw Error('No receiver');return tab}}};
 const document={getElementById:id=>nodes[id],querySelector:id=>nodes[id],addEventListener:(key,fn)=>nodes[key]=fn};
 const ctx=vm.createContext({chrome,document,setInterval:fn=>{nodes.refresh=fn}});
 for (const [,f] of html.matchAll(/<script defer src="([^"]+)"/g))new vm.Script(read(f),{filename:f}).runInContext(ctx);
 await new Promise(setImmediate);
 return nodes;
}
(async()=>{
 const store={};let p=await fixture({platform:"youtube",supported:true,count:1},store);
 await p.click();assert.ok(p.opened);assert.equal(p.totalAds.textContent,'0');
 p.changed({skipStats:{newValue:{youtube:{ads:7,ms:40000},tiktok:{ads:5,ms:30000}}}},'local');
 assert.equal(p.totalAds.textContent,'12');assert.equal(p.totalTime.textContent,'1m 10s');
 assert.ok(p.enabled.checked&&p.tiktok.checked&&p.youtube.checked&&p.ready);
 assert.match(p.status.textContent,/YouTube Shorts active.*1 scroll this session/);
 assert.equal(p.skipAds.checked,true);assert.equal(p.adNote.hidden,false);
 p.skipAds.checked=false;await p.change({target:p.skipAds});assert.equal(p.adNote.hidden,true);
 const disabled=await fixture(null,store);assert.equal(disabled.skipAds.checked,false);assert.equal(disabled.adNote.hidden,true);
 p.skipAds.checked=true;await p.change({target:p.skipAds});assert.equal(p.adNote.hidden,false);
 assert.match(read('popup.html'),/Unlike an ad blocker.*four feeds.*regular YouTube/);
 p.youtube.checked=false;await p.change({target:p.youtube});assert.equal(store.youtube,false);assert.equal(p.ready,false);
 const opt=p['input[value="3"]'];await p.change({target:opt});assert.equal(store.plays,3);
 p=await fixture({platform:"tiktok",supported:true,count:2},store);
 assert.ok(p.ready&&p['input[value="3"]'].checked&&!p.youtube.checked&&p.tiktok.checked);
 for(const platform of ['instagram','facebook']){
    const q=await fixture({platform,supported:true,count:0},store);
    assert.ok(q.ready&&q[platform].checked);
    assert.match(q.status.textContent,/Reels active/);
    q[platform].checked=false;await q.change({target:q[platform]});
    assert.ok(!q.ready&&!store[platform]);
 }
 const localOff=await fixture({platform:'youtube',supported:true,count:0},{ads_youtube:false});
 assert.match(localOff.adNote.textContent,/off for YouTube Shorts/);
 const warning=await fixture({platform:"tiktok",supported:true,stalled:true},store);
 assert.match(warning.status.textContent,/Couldn’t advance/);
 p.enabled.checked=false;await p.change({target:p.enabled});assert.equal(store.enabled,false);assert.match(p.status.textContent,/is off/);
 p=await fixture(null);assert.equal(p.ready,false);assert.match(p.status.textContent,/Open Shorts/);
 const tt={platform:'tiktok',supported:true,detail:'Play 1/2',count:4};
 const live=await fixture(tt,{});assert.match(live.status.textContent,/Play 1\/2/);tt.detail="Play 2/2";await live.refresh();assert.match(live.status.textContent,/Play 2\/2/);
 console.log('Popup simulation passed: defaults, status, toggles, saved plays, reopen, inactive tabs.');
})().catch(e=>{console.error(e);process.exitCode=1});
