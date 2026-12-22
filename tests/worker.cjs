const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const dir=process.argv[2]||"extension";
const read=f=>fs.readFileSync(dir+'/'+f,'utf8');
const manifest=JSON.parse(read('manifest.json'));
const run=ctx=>file=>vm.runInContext(read(file),ctx,{filename:file});
let db={plays:2},listener,changes=[],site='youtube';
const extension='chrome-extension://test/';
const chrome={storage:{local:{
 get:async d=>structuredClone({...d,...db}),
 set:async patch=>{Object.assign(db,structuredClone(patch));changes.forEach(f=>f(Object.fromEntries(Object.entries(patch).map(([k,v])=>[k,{newValue:v}])),'local'))},
 remove:async k=>{delete db[k];changes.forEach(f=>f({[k]:{}},'local'))}
},onChanged:{addListener:f=>changes.push(f)}},runtime:{id:'test',getURL:f=>extension+f,onMessage:{addListener:fn=>listener=fn},
 sendMessage:m=>invoke(m,{id:'test',url:extension+'options.html'})}};
function worker(){
 const ctx=vm.createContext({chrome,URL,importScripts:(...files)=>files.forEach(run(ctx))});run(ctx)(manifest.background.service_worker)
}
const invoke=(m,s)=>new Promise(resolve=>{if(!listener(m,s,resolve))resolve({ok:false})});
const send=(site,ms,over={})=>invoke({type:'confirmed-skip',site,ms},{url:'https://www.'+site+'.com/',frameId:0,tab:{id:2},id:'test',...over});
const flush=()=>new Promise(setImmediate);
(async()=>{
 worker();
 const batch=await Promise.all(Array.from({length:100},(_,i)=>send(i%2?'youtube':'facebook',2000)));
 assert.ok(batch.every(r=>r.ok));assert.equal(db.skipStats.youtube.ads,50);assert.equal(db.skipStats.facebook.ms,100000);
 worker();await send('instagram',null);await send('tiktok',500);
 assert.equal(db.skipStats.instagram.unknown,1);assert.equal(db.skipStats.instagram.ms,0);assert.equal(db.skipStats.youtube.ads,50);
 for(const r of [await send('youtube',-1),await send('youtube',1,{url:'https://other.com/'}),await send('youtube',1,{frameId:2}),await send('unknown',10),await invoke({type:'reset-stats'},{id:'test',url:'https://www.youtube.com/'})])assert.equal(r.ok,false);
 db.saveStats=false;assert.equal((await send('youtube',3000)).ok,false);assert.equal(db.skipStats.youtube.ads,50);db.saveStats=true;
 console.log('PASS 100 concurrent updates, restart, unknown durations, disabled stats, validation');
 const html=read(manifest.options_ui.page),nodes={},ev={};
 for(const [,id]of html.matchAll(/\bid="([^"]+)"/g)){
   assert.ok(!nodes[id],'duplicate '+id);
   nodes[id]={id,setAttribute:(key,value)=>nodes[id][key]=value,addEventListener:(k,f)=>ev[id+k]=f,showModal:()=>{}};
 }
 const radio={};for(let i=1;i<=3;i++)radio['input[value="'+i+'"]']={value:String(i),name:'plays'};
 const document={getElementById:id=>nodes[id],querySelector:s=>radio[s],addEventListener:(k,f)=>ev[k]=f};
 const location={hash:""};const ctx=vm.createContext({chrome,document,location,window:{addEventListener:(k,f)=>ev[k]=f}});for(const [,f]of html.matchAll(/<script defer src="([^"]+)"/g))run(ctx)(f);
 await flush();assert.equal(nodes.totalAds.textContent,'102');assert.equal(nodes.totalTime.textContent,'3m 20s');assert.equal(nodes.missing.hidden,false);assert.ok(radio['input[value="2"]'].checked);
 await send('facebook',60000);assert.equal(nodes.facebookAds.textContent,'51');assert.equal(nodes.totalTime.textContent,'4m 20s');
 for(const page of ['platforms','playback','ads','stats','unknown']){
   location.hash='#'+page;ev.hashchange();
   for(const key of ['platforms','playback','ads','stats']){
     const selected=key===(page==='unknown'?'platforms':page);
     assert.equal(nodes[key].hidden,!selected);
     assert.equal(nodes['nav-'+key]['aria-current'],selected?'page':'false');
   }
 }
 assert.equal(nodes.ads_tiktok.checked,true);
 ev.change({target:{id:'ads_tiktok',checked:false}});await flush();
 assert.equal((await send('tiktok',4000)).ok,false);
 assert.equal(nodes.ads_youtube.checked,true);
 ev.change({target:{id:'plays_facebook',value:'3'}});await flush();
 assert.equal(db.plays_facebook,3);assert.equal(db.plays,2);
 ev.change({target:{id:'tiktok',checked:false}});await flush();
 assert.ok(nodes.ads_tiktok.disabled);assert.equal(db.ads_tiktok,false);
 ev.change({target:{id:'skipAds' ,checked:false}});await flush();assert.equal(nodes.adNote.hidden,true);
 assert.ok(nodes.ads_youtube.disabled);
 ev.clearclick();ev.confirmclose();await flush();assert.ok(db.skipStats);
 ev.restoreclick();nodes.confirm.returnValue='yes';ev.confirmclose();await flush();
 assert.equal(db.ads_tiktok,true);assert.equal(db.plays_facebook,0);assert.equal(db.plays,1);assert.equal(db.skipAds,true);assert.equal(db.skipStats.youtube.ads,50);
 ev.clearclick();nodes.confirm.returnValue='yes';ev.confirmclose();await flush();assert.equal(nodes.totalAds.textContent,'0');assert.equal(db.skipStats,undefined);assert.equal(db.plays,1);
 console.log('PASS options load, live totals, changing preferences, cancel reset, restore settings, confirmed stats reset');
})().catch(e=>{console.error(e);process.exitCode=1});
