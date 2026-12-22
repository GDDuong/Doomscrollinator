const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");
const folder=process.argv[2] || "extension";
const read=name=>fs.readFileSync(folder+"/"+name,"utf8");
const manifest=JSON.parse(read('manifest.json'));
assert.equal(manifest.manifest_version,3);
assert.deepEqual(manifest.permissions,["storage"]);
for (const [n,file] of Object.entries(manifest.icons)){
  const bin=fs.readFileSync(folder+"/"+file);
  assert.equal(bin.readUInt32BE(16),+n);
  assert.equal(bin.readUInt32BE(20),+n);
}
const html=read(manifest.action.default_popup);
for(const [,file] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) assert.ok(fs.existsSync(folder+'/'+file),file);
const scripts=manifest.content_scripts[0].js.map(f=>new vm.Script(read(f),{filename:f}));
class Element{
  isConnected=true;top=10;
  contains(el){return el.card===this}
  matches(sel){return false}
  querySelectorAll(sel){return (this.tags||[]).filter(el=>sel.split(",").map(t=>t.trim()).includes(el.selector))}
  closest(sel){
    if (sel==='.ad-showing, .ad-interrupting'&&this.ad)return this;
    if (sel.includes('ytd-comments')&&this.comment)return this;
    if (sel.startsWith('button,'))return this.buttonAncestor;
    if (sel==='[aria-hidden="true"]'&&this.ariaHidden)return this;
    if (sel==='article[data-scroll-index]')return this.card?.index!=null?this.card:null;
    return sel.includes("article")||sel.startsWith("ytd-reel")?this.card:null
  }
  checkVisibility(){return !this.hidden}
  getBoundingClientRect(){return {left:80,right:440,width:360,height:640,top:this.top,bottom:this.top+640}}
  getAttribute(name){if(name==="aria-label")return this.aria;return name==="data-scroll-index"?this.index:null}
}
class Video extends Element{
  currentTime=0;duration=10;currentSrc='abc';paused=false;ended=false;playbackRate=1;replays=0;
  play(){this.paused=this.ended=false;this.replays++;return Promise.resolve()}
}
async function setup(platform,custom={}){
  const yt=platform==='youtube';
  let now=5000, events={},timers=new Map(), seq=0;
  const video=new Video(),button=new Element(),card=new Element();
  video.card=card;
  const settings={...custom};
  const actions=[];
  const location={hostname:'www.'+platform+'.com',pathname:{youtube:'/shorts/abc',tiktok:'/foryou',instagram:'/reels/',facebook:'/reel/123'}[platform]};
  const ui={records:[],button:true, videos:[video],active:video,
    expected:{youtube:'#navigation-button-down button',tiktok:'[data-e2e="feed-navigation-next"]',instagram:'[aria-label="Down chevron" i]',facebook:'[aria-label="Next reel" i]'}[platform]};
  if(platform==='tiktok') card.index='8';
  if(platform==='instagram') {ui.icon=new Element(); ui.icon.buttonAncestor=button;}
  video.dispatchEvent=e=>actions.push(e.type+e.key);
  button.click=()=>actions.push('next');
  const on=(event,cb)=>events[event]=cb;
  const document={
    addEventListener:on,body:{dispatchEvent:e=>actions.push(e.type+e.key)},
    querySelector:s=>s.includes('is-active')?ui.active:null,
    querySelectorAll:s=>s==='video'?ui.videos:s==='article'?[card]:ui.button&&s.split(",").map(x=>x.trim()).includes(ui.expected)?[ui.icon||button]:[]
  };
  const chrome={runtime:{id:'test',sendMessage:async m=>ui.records.push(structuredClone(m)),onMessage:{addListener:f=>on('message',f)}},storage:{
    local:{get:async defaults=>({...defaults,...settings})},onChanged:{addListener:f=>on('storage',f)}}};
  const ctx=vm.createContext({document,chrome,location,HTMLVideoElement:Video,window:{addEventListener:on},
    setInterval:fn=>{ui.poll=fn;return 17},clearInterval:()=>{ui.poll=null},getComputedStyle:el=>el.style, innerWidth:1050,innerHeight:800,performance:{now:()=>now},
    KeyboardEvent:class {constructor(type,d){Object.assign(this,d,{type})}},
    setTimeout(fn,d){timers.set(++seq,{fn,at:now+d});return seq},clearTimeout:id=>timers.delete(id)});
  scripts.forEach(s=>s.runInContext(ctx));
  await new Promise(setImmediate);
  const fire=(type,target=video,extra={})=>events[type]({type,target,...extra});
  const sample=t=>{video.currentTime=t;fire("timeupdate")};
  const wrap=()=>{sample(9.78);video.currentTime=0;fire("seeking");fire("seeked");sample(.12)};
  const end=()=>{sample(9.9);video.ended=video.paused=true;sample(10);fire('ended')};
  function tick(ms=200){now+=ms;for(const [id,t] of timers)if(t.at<=now){timers.delete(id);t.fn()}}
  const change=async patch=>{Object.assign(settings,patch);events.storage(patch,'local');await new Promise(setImmediate)};
  const status=()=>{let status;events.message({type:'doom-status'},null,s=>status=s);return status};
  return {video,button,card,ui,document,location,actions,fire,sample,wrap,end,tick,change,status};
}
let passed=0;
async function test(desc,callback){await callback();console.log('PASS', desc);passed++}
(async()=>{
for(const site of ['youtube','tiktok','instagram','facebook']){
 const check=(name,f,opts)=>test(site+' '+name,async()=>f(await setup(site,opts)));
 const rawAd = {youtube:'.ytp-ad-badge', tiktok:'[data-e2e="ad-tag"]', instagram:'a[href^="https://www.facebook.com/ads/"]', facebook:'a[href^="/ads/about/"]'}[site];
 function badge(s,selector=rawAd,word='') {
   const m=new Element();m.selector=selector;m.textContent=word;m.card=s.card;
   s.card.tags=[m];return m;
 }
 function play(s){s.fire('playing');s.ui.poll?.();s.tick(200)}
 function next(s){s.video.currentSrc='another';s.card.tags=[];s.tick(180)}
 await check('site ad switch preserves playback',s=>{
  badge(s);play(s);assert.deepEqual(s.actions,[]);s.end();s.tick();assert.deepEqual(s.actions,['next']);
 },{['ads_'+site]:false});
 await check('site override takes priority over default plays',s=>{
  s.wrap();s.tick();assert.deepEqual(s.actions,[]);s.wrap();s.tick();assert.deepEqual(s.actions,['next']);
 },{plays:1,['plays_'+site]:2});
 await check('site switch cancels pending skip',async s=>{
  badge(s);s.fire('playing');await s.change({['ads_'+site]:false});s.tick();assert.deepEqual(s.actions,[]);
 });
 await check('confirmed skip tracks time and speed once',s=>{
  s.video.duration=30;s.video.currentTime=2.5;s.video.playbackRate=2;badge(s);play(s);
  assert.equal(s.ui.records.length,0);next(s);s.tick(1000);s.tick(1200);
  assert.deepEqual(s.ui.records,[{type:'confirmed-skip',site,ms:13750}]);
 });
 await check('replaced player counts once',s=>{
  badge(s);play(s);s.video.isConnected=false;const other=new Video();s.ui.active=other;s.ui.videos=[other];s.tick(200);s.tick(1000);
  assert.equal(s.ui.records.length,1);
 });
 await check('skip has unknown duration',s=>{s.video.duration=NaN;badge(s);play(s);next(s);assert.equal(s.ui.records[0].ms,null)});
 await check('infinite stream avoids fabricated time',s=>{s.video.duration=Infinity;badge(s);play(s);next(s);assert.equal(s.ui.records[0].ms,null)});
 await check('manual scroll after attempt cancels tracking',s=>{badge(s);play(s);s.fire('wheel',null,{isTrusted:true});next(s);assert.equal(s.ui.records.length,0)});
 await check('failed click gets no credit',s=>{badge(s);play(s);for(let i=0;i<30;i++)s.tick(175);assert.equal(s.ui.records.length,0)});
 await check('same ad reparented is not a skip',s=>{badge(s);play(s);s.video.card=new Element();s.tick(200);assert.equal(s.ui.records.length,0)});
 await check('unloaded source is not a skip',s=>{badge(s);play(s);s.video.currentSrc='';s.tick(200);assert.equal(s.ui.records.length,0)});
 await check('regular clips excluded',s=>{s.wrap();s.tick();next(s);assert.equal(s.ui.records.length,0)});
 await check('same clip moved slightly',s=>{badge(s);play(s);s.video.top=100;s.tick(300);assert.equal(s.ui.records.length,0)});
 await check('a paused new clip is not success',s=>{badge(s);play(s);s.video.paused=true;next(s);assert.equal(s.ui.records.length,0)});
 await check('tracking disabled but ad still skipped',s=>{badge(s);play(s);next(s);assert.deepEqual(s.actions,['next']);assert.equal(s.ui.records.length,0)},{saveStats:false});
 await check('no credit for an expired ad',s=>{s.video.currentTime=9.95;badge(s);play(s);next(s);assert.equal(s.ui.records.length,0)});
 if(site!=='youtube')await check('retry uses updated duration',s=>{badge(s);play(s);s.video.currentTime=2.25;s.card.nextElementSibling={matches:()=>true,getBoundingClientRect:()=>({top:700}),scrollIntoView:()=>s.actions.push('scroll')};s.tick(950);next(s);s.tick(1050);assert.deepEqual(s.ui.records,[{type:'confirmed-skip',site,ms:7750}])});
 await check('ad badge skips early with 3 plays set',s=>{badge(s);play(s);assert.deepEqual(s.actions,['next']);assert.equal(s.video.replays,0)},{plays:3});
 await check('late ad marker',s=>{play(s);assert.deepEqual(s.actions,[]);badge(s);s.tick(300);s.ui.poll();s.tick();assert.deepEqual(s.actions,['next'])});
 await check('disabled ad skipper leaves ordinary playback intact',s=>{badge(s);play(s);assert.deepEqual(s.actions,[]);s.end();s.tick();assert.deepEqual(s.actions,['next'])},{skipAds:false});
 await check('disabling during confirmation',async s=>{badge(s);s.fire('playing');await s.change({skipAds:false});s.tick();assert.deepEqual(s.actions,[])});
 await check('master toggle suppresses ads',s=>{badge(s);play(s);assert.deepEqual(s.actions,[])},{enabled:false});
 await check('site toggle suppresses ads',s=>{badge(s);play(s);assert.deepEqual(s.actions,[])},{[site]:false});
 await check('hidden tab ignores ad',s=>{s.document.hidden=true;badge(s);play(s);assert.deepEqual(s.actions,[])});
 await check('hidden ad marker ignored',s=>{badge(s).hidden=true;play(s);assert.deepEqual(s.actions,[])});
 await check('off-screen preloaded ad ignored',s=>{s.video.top=880;badge(s);play(s);assert.deepEqual(s.actions,[])});
 await check('neighbor ad ignored',s=>{badge(s).card=new Element();play(s);assert.deepEqual(s.actions,[])});
 await check('pause ad before scroll',s=>{badge(s);s.fire('playing');s.video.paused=true;s.tick();assert.deepEqual(s.actions,[])});
 await check('ad removed before callback',s=>{badge(s);s.fire('playing');s.card.tags=[];s.tick();assert.deepEqual(s.actions,[])});
 await check('manual navigation cancels ad skip',s=>{badge(s);s.fire('playing');s.fire('wheel',null,{isTrusted:true});s.tick();assert.deepEqual(s.actions,[])});
 await check('ad source swapped before callback',s=>{badge(s);s.fire('playing');s.video.currentSrc='normal';s.tick();assert.deepEqual(s.actions,[])});
 await check('ordinary pages ignore ad UI',s=>{badge(s);s.location.pathname=site==='youtube'?'/watch':site==='tiktok'?'/search':'/';play(s);assert.deepEqual(s.actions,[])});
 await check('Vietnamese ad label',s=>{badge(s,'[aria-label]').aria='Quảng cáo';play(s);assert.deepEqual(s.actions,['next'])});
 await check('English sponsored label',s=>{badge(s,'[aria-label]').aria='Sponsored';play(s);assert.deepEqual(s.actions,['next'])});
 await check('caption containing Ad',s=>{badge(s,'[aria-label]','Not an ad, just sponsored by my cat.');play(s);assert.deepEqual(s.actions,[])});
 await check('comment label excluded',s=>{const b=badge(s,'[aria-label]','Ad');b.comment=true;play(s);assert.deepEqual(s.actions,[])});
 await check('switch works mid-clip',async s=>{badge(s);play(s);await s.change({skipAds:true});s.ui.poll();s.tick();assert.deepEqual(s.actions,['next'])},{skipAds:false});
 if(site==='youtube'){
   await check('active Shorts player ad',s=>{s.video.ad=true;play(s);assert.deepEqual(s.actions,['next']);s.tick(1200);play(s);assert.deepEqual(s.actions,['next'])});
   await check('player ad during normal YouTube stays untouched',s=>{s.video.ad=true;for(const path of ['/watch','/','/live/abc','/feed/subscriptions','/embed/abc','/shortstuff']){s.location.pathname=path;play(s);assert.deepEqual(s.actions,[])}});
   await check('Shorts transition to watch cancels confirmation',s=>{s.video.ad=true;s.fire('playing');s.location.pathname='/watch';s.tick();assert.deepEqual(s.actions,[])});
 } else {
   await check('no retry once ad label disappears',s=>{badge(s);play(s);s.card.tags=[];s.tick(950);assert.deepEqual(s.actions,['next'])});
 }
 if(site==='instagram'||site==='facebook'){
   await check('standalone Ad label',s=>{badge(s,'span','Ad');play(s);assert.deepEqual(s.actions,['next'])});
   await check('standalone Vietnamese sponsor',s=>{badge(s,'span','Được tài trợ');play(s);assert.deepEqual(s.actions,['next'])});
 }
 await check('finish once, duplicate ended ignored',s=>{s.end();s.fire('ended');s.tick();assert.deepEqual(s.actions,['next']);s.video.isConnected=false;s.tick(950);assert.equal(s.status().count,1)});
 await check('native loop, no early advance',s=>{s.sample(9.99);s.tick();assert.equal(s.actions.length,0);s.wrap();s.tick();assert.deepEqual(s.actions,['next'])});
 await check('third loop advances',s=>{s.wrap();s.tick(10000);s.wrap();s.tick(10000);assert.equal(s.actions.length,0);s.wrap();s.tick();assert.equal(s.actions.length,1)},{plays:3});
 await check('replay non-looping media',s=>{s.end();s.tick();assert.equal(s.video.replays,1);assert.equal(s.actions.length,0);s.sample(.01);s.end();s.tick();assert.equal(s.actions.length,1)},{plays:2});
 await check('pause, rewind, user scrubbing',s=>{s.sample(9.98);s.video.paused=true;s.sample(0);s.video.paused=false;s.sample(4);s.sample(0);s.fire("pointerdown",null,{isTrusted:true});s.wrap();s.tick();assert.equal(s.actions.length,0)});
 await check('wheel cancels delayed action',s=>{s.wrap();s.fire("wheel",null,{isTrusted:true});s.tick();assert.equal(s.actions.length,0)});
 await check('no actions while hidden or editing',s=>{s.document.hidden=true;s.end();s.tick();s.document.hidden=false;s.document.activeElement={closest:()=>true};s.end();s.tick();assert.equal(s.actions.length,0)});
 await check('switching tabs cancels pending action',s=>{s.end();s.fire('visibilitychange');s.tick();assert.equal(s.actions.length,0)});
 await check('offscreen video ignored',s=>{s.video.top=799;s.wrap();s.end();s.tick();assert.equal(s.actions.length,0)});
 await check('source swap cancels pending',s=>{s.end();s.video.currentSrc='different';s.tick();assert.equal(s.actions.length,0)});
 await check('platform toggle and live settings',async s=>{s.wrap();s.tick();assert.equal(s.actions.length,0);await s.change({[site]:true});s.wrap();s.tick();assert.equal(s.actions.length,1)},{[site]:false});
 await check('global disable cancels pending action',async s=>{s.wrap();await s.change({enabled:false});s.tick();s.wrap();s.tick();assert.equal(s.actions.length,0)});
 await check('explicitly disabled next button',s=>{s.button.disabled=true;s.end();s.tick();assert.equal(s.actions.length,0)});
 await check('fallback to adjacent item',s=>{s.ui.button=false;s.card.nextElementSibling={matches:()=>true,getBoundingClientRect:()=>({top:670}),scrollIntoView:()=>s.actions.push('scroll')};s.end();s.tick();assert.deepEqual(s.actions,['scroll'])});
 await check('no events sent when navigation unavailable',s=>{s.ui.button=false;s.end();s.tick();assert.deepEqual(s.actions,[]);assert.ok(s.status().stalled)});
 await check('single-page navigation without reload',s=>{const path=s.location.pathname;s.location.pathname=site==='youtube'?'/watch':'/@creator';s.wrap();s.tick();assert.equal(s.actions.length,0);s.location.pathname=path;s.wrap();s.tick();assert.equal(s.actions.length,1)});
 await check('native navigation wins',s=>{s.end();s.location.pathname=site==='youtube'?'/shorts/xyz':'/@new/video/42';s.tick();assert.equal(s.actions.length,0)});
 if(site!=='youtube'){
  await check('do not count a rejected click, try the next card once',s=>{
    s.card.nextElementSibling={matches:()=>true,getBoundingClientRect:()=>({top:670}),scrollIntoView:()=>{s.actions.push('scroll');s.video.top=-690}};
    s.wrap();s.tick();assert.equal(s.status().count,0);s.tick(950);s.tick(950);s.tick(950);
    assert.deepEqual(s.actions,['next','scroll']);assert.equal(s.status().count,1);
  });
  await check('manual action cancels fallback',s=>{s.wrap();s.tick();s.fire('pointerdown',null,{isTrusted:true});s.tick(1000);assert.deepEqual(s.actions,['next'])});
  await check('no double advance after video reuse',s=>{s.wrap();s.tick();s.video.currentSrc='new';s.tick(1000);assert.equal(s.status().count,1);assert.deepEqual(s.actions,['next'])});
  await check('no double advance after feed begins sliding',s=>{s.wrap();s.tick();s.video.top=-50;s.tick(1000);assert.deepEqual(s.actions,['next'])});
  await check('vertical snap container',s=>{s.ui.button=false;s.video.parentElement={style:{overflowY:'auto',scrollSnapType:'y mandatory'},clientHeight:745,scrollHeight:2450,scrollTop:0,scrollTo:arg=>s.actions.push(arg.top)};s.wrap();s.tick();assert.deepEqual(s.actions,[745])});
  await check('next stacked clip with no articles',s=>{s.ui.button=false;s.video.card=null;let next=new Video();next.top=735;next.scrollIntoView=()=>s.actions.push('reel');s.ui.videos.push(next);s.wrap();s.tick();assert.deepEqual(s.actions,['reel'])});
  await check('monitor catches suppressed ended event',s=>{s.sample(9.85);s.video.currentTime=10;s.video.paused=true;s.video.ended=true;s.ui.poll();s.tick();assert.deepEqual(s.actions,['next'])});
  await check('briefly paused player reset',s=>{s.sample(9.83);s.video.paused=true;s.video.currentTime=0;s.fire('seeking');s.tick(120);s.video.paused=false;s.fire('playing');s.tick();assert.deepEqual(s.actions,['next'])});
  await check('pause during a user seek never fires',s=>{s.sample(9.83);s.fire("pointerdown",null,{isTrusted:true});s.video.paused=true;s.video.currentTime=0;s.fire('seeking');s.tick(120);s.video.paused=false;s.fire('playing');s.tick();assert.deepEqual(s.actions,[])});
  await check('monitor catches suppressed media events',s=>{s.video.currentTime=9.9;s.ui.poll();s.video.currentTime=.02;s.ui.poll();s.tick();assert.deepEqual(s.actions,['next'])});
  await check('show feedback for unresponsive controls',s=>{s.wrap();s.tick();s.tick(1000);s.tick(1000);assert.equal(s.status().count,0);assert.equal(s.status().stalled,true)});
  await check('localized controls',s=>{s.ui.expected='[aria-label="Video tiếp theo" i]';s.wrap();s.tick();assert.deepEqual(s.actions,['next'])});
 }
 if(site==='tiktok'){
  await check('Following with aria-hidden media',s=>{s.location.pathname='/following';s.video.ariaHidden=true;s.wrap();s.tick();assert.deepEqual(s.actions,['next'])});
  await check('single video arrow',s=>{s.location.pathname='/@creator/video/12345';s.ui.expected='[data-e2e="arrow-right"]';s.wrap();s.tick();assert.deepEqual(s.actions,['next'])});
  await check('recycled card index suppresses repeat',s=>{s.wrap();s.tick();s.card.index='9';s.tick(1000);assert.deepEqual(s.actions,['next']);assert.equal(s.status().count,1)});
  await check('root feed',s=>{s.location.pathname='/';s.wrap();s.tick();assert.deepEqual(s.actions,['next'])});
 }
 if(site==='instagram'||site==='facebook'){
  await check('home and posts ignored',s=>{for(const path of ['/','/p/abc','/stories/user/111','/profile/reels/','/reels/audio/123/','/watch/','/messages/']){s.location.pathname=path;assert.equal(s.status().supported,false,path)}});
  await check('singular and plural routes',s=>{for(const path of ['/reels/','/reels/12345/','/reel/4567']){s.location.pathname=path;assert.equal(s.status().supported,true,path)}});
 }
 await check('live stream ignored',s=>{s.video.duration=Infinity;s.end();s.tick();assert.equal(s.actions.length,0)});
}
console.log(passed,'event simulations passed; manifest, script, popup resource and icon checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
