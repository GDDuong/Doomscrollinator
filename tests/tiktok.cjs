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
    if(sel.includes('xgwrapper-') && this.card?.videoId) return {id:'xgwrapper-0-'+this.card.videoId};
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
const tt = async (name,fn,opts) => {
  const s=await setup('tiktok',opts);
  try{await fn(s);passed++;console.log('PASS '+name)}catch(e){failed++;console.log('FAIL '+name+' '+e.message.slice(0,130))}
};
let failed=0;
function once(s){s.tick(220);assert.deepEqual(s.actions,['next'])}
function none(s){s.tick(220);assert.deepEqual(s.actions,[])}
function buffered(s){
  s.sample(9.86);s.video.paused=true;s.sample(0);s.tick(850);s.video.paused=false;s.fire("playing");
}
await tt('paused timeupdate before seeking',s=>{buffered(s);once(s)});
await tt('muted delayed restart',s=>{s.sample(9.88);s.video.paused=true;s.video.currentTime=0;s.fire("seeking");s.tick(810);s.video.paused=false;s.fire("playing");once(s)});
await tt('late callback at both ends of loop',s=>{s.sample(9.34);s.tick(1310);s.sample(.65);once(s)});
await tt('real ended during transient duration metadata loss',s=>{s.sample(9.7);s.video.duration=NaN;s.video.paused=true;s.video.ended=true;s.fire("ended");once(s)});
await tt('new media source same clip ID',s=>{s.card.videoId='90123456';s.sample(9.9);s.video.currentSrc='otherBlob';s.fire('emptied');s.fire('loadedmetadata');s.sample(.03);once(s)});
await tt('same player reused for a different ID',s=>{s.card.videoId='90123456';s.sample(9.86);s.card.videoId='90123457';s.sample(.07);none(s)});
await tt('changing ID cancels a queued click',s=>{s.card.videoId='90123456';s.wrap();s.card.videoId='90123457';none(s)});
await tt('TikTok feed next control in a video URL',s=>{s.location.pathname='/@user/video/744444';s.wrap();once(s)});
await tt('disabled while ending then available',s=>{s.button.disabled=true;s.end();s.tick();s.button.disabled=false;s.tick(500);assert.deepEqual(s.actions,['next'])});
await tt('paused preloaded card larger than main player',s=>{const bigger=new Video();bigger.paused=true;bigger.card=new Element();bigger.card.index=10;bigger.getBoundingClientRect=()=>({top:2,left:20,right:700,bottom:740,width:680,height:738});s.ui.videos.push(bigger);s.wrap();once(s)});
await tt('focus on a volume slider does not disable scrolling',s=>{s.document.activeElement={closest:()=>({type:'range',tagName:'INPUT'})};s.wrap();once(s)});
await tt('2 plays with a buffering reset',s=>{buffered(s);none(s);s.tick(9000);buffered(s);once(s)},{plays:2});
await tt('manual scrub while near the end',s=>{s.sample(9.8);s.fire('pointerdown',null,{isTrusted:true});s.sample(.1);none(s)});
await tt('user pause instead of a restart',s=>{s.sample(9.9);s.video.paused=true;s.sample(0);s.tick(1000);none(s)});
await tt('ordinary rewind stays put',s=>{s.sample(5);s.sample(0);none(s)});
await tt('do not count a scrub when resuming',s=>{s.sample(9.9);s.video.paused=true;s.sample(0);s.fire('pointerdown',null,{isTrusted:true});s.tick(1000);s.video.paused=false;s.fire("playing");none(s)});
await tt('manual navigation cancels any late retry',s=>{s.button.disabled=true;s.end();s.tick();s.fire("wheel",null,{isTrusted:true});s.button.disabled=false;s.tick(1100);none(s)});
await tt('typing in a comment',s=>{s.document.activeElement={closest:()=>({tagName:"TEXTAREA"})};s.wrap();none(s)});
await tt('same element reused for a different card',s=>{s.sample(9.8);s.card.index='11';s.sample(0);none(s)});
await tt('changed URL before native replay',s=>{s.sample(9.8);s.location.pathname='/following';s.sample(0);none(s)});
await tt('native loop disabled only near the end and restored',s=>{
 s.video.loop=true;s.sample(2);assert.ok(s.video.loop);s.sample(9.4);assert.equal(s.video.loop,false);s.end();once(s);assert.equal(s.video.loop,true);
});
await tt('wait until last pass to release loop',s=>{
 s.video.loop=true;s.sample(9.7);assert.ok(s.video.loop);s.wrap();none(s);s.sample(9.9);assert.equal(s.video.loop,false);s.end();once(s);assert.ok(s.video.loop);
},{plays:2});
await tt('switching tabs restores loop',s=>{s.video.loop=true;s.sample(9.5);s.document.hidden=true;s.fire("visibilitychange");assert.equal(s.video.loop,true);none(s)});
await tt('turning off restores loop',async s=>{s.video.loop=true;s.sample(9.5);await s.change({enabled:false});assert.equal(s.video.loop,true);none(s)});
await tt('native loop untouched when disabled',s=>{s.video.loop=true;s.sample(9.5);assert.equal(s.video.loop,true);none(s)},{tiktok:false});
await tt('loop flag never added to ordinary video',s=>{s.video.loop=false;s.sample(9.88);s.end();once(s);assert.equal(s.video.loop,false)});
await tt('late duplicate ended signal does not double scroll',s=>{s.wrap();s.fire("ended");once(s);s.video.currentSrc='def';s.tick(1000);assert.deepEqual(s.actions,['next'])});
await tt('faded next button works without moving mouse',s=>{s.button.checkVisibility=cfg=>!cfg.opacityProperty;s.wrap();once(s)});
await tt('TikTok button wrapper resolves inner button',s=>{const b=new Element();b.click=()=>s.actions.push("inner");s.button.querySelector=()=>b;s.wrap();s.tick();assert.deepEqual(s.actions,['inner'])});
await tt('next item nested in feed, no keyboard events',s=>{
 s.ui.button=false;s.video.card=null;const card=new Element();card.nextElementSibling={matches:()=>true,getBoundingClientRect:()=>({top:810}),scrollIntoView:()=>s.actions.push("site-card")};
 const old=s.video.closest.bind(s.video);s.video.closest=sel=>sel==='[data-e2e="feed-video"]'?card:old(sel);
 s.wrap();s.tick();assert.deepEqual(s.actions,['site-card']);
});
await tt('no viable next item stops without firing synthetic events',s=>{s.ui.button=false;s.wrap();none(s);assert.ok(s.status().stalled)});
await tt('UI status includes current playback pass',s=>{s.sample(2);assert.match(s.status().detail,/Play 1\/2/);s.wrap();assert.match(s.status().detail,/Play 2\/2/)},{plays:2});
const input = (s,type,key) => s.fire(type,s.video,{isTrusted:true,key});
function fastForward(s,keyboard=false){
  s.sample(2);
  if(keyboard) input(s,"keydown","ArrowRight");
  else input(s,"pointerdown");
  s.video.seeking=true;s.video.currentTime=9.88;s.fire('seeking');
  s.video.seeking=false;s.fire('seeked');
  if(!keyboard) input(s,"pointerup");
}
await tt('For You fast-forward then immediate loop',s=>{fastForward(s);s.tick(120);s.sample(.01);once(s)});
await tt('Following keyboard seek then buffered rewind',s=>{s.location.pathname='/following';fastForward(s,true);s.video.paused=true;s.sample(0);s.tick(850);s.video.paused=false;s.fire('playing');once(s)});
await tt('fast-forward arms native end even before the next poll',s=>{s.video.loop=true;fastForward(s);assert.equal(s.video.loop,false);s.end();once(s);assert.ok(s.video.loop)});
await tt('pointer release after ended keeps queued navigation',s=>{s.sample(2);input(s,'pointerdown');s.end();input(s,'pointerup');once(s)});
await tt('ordinary click near end followed by restart',s=>{s.sample(9.85);input(s,'pointerdown');input(s,'pointerup');s.sample(.01);once(s)});
await tt('seek after pointer release, then immediate restart',s=>{s.sample(2);input(s,'pointerdown');input(s,'pointerup');s.video.currentTime=9.98;s.fire('seeked');s.sample(.01);once(s)});
await tt('rewind during a long drag does not count',s=>{s.sample(9.9);input(s,'pointerdown');s.tick(900);s.sample(.02);input(s,'pointerup');none(s);s.wrap();once(s)});
await tt('manual rewind committed on release stays on clip',s=>{s.sample(9.88);input(s,'pointerdown');s.video.currentTime=0;input(s,'pointerup');s.fire('seeked');none(s)});
await tt('keyboard rewind to the start stays on clip',s=>{s.sample(9.88);input(s,'keydown','Home');s.sample(0);none(s)});
await tt('seek and pause, then resume to end',s=>{fastForward(s);s.video.paused=true;s.fire('timeupdate');none(s);s.video.paused=false;s.fire('playing');s.sample(.01);once(s)});
await tt('fast-forward preserves the selected replay count',s=>{fastForward(s);s.sample(0);none(s);s.wrap();once(s)},{plays:2});
await tt('a click while the end timer runs keeps the next action',s=>{s.end();input(s,'pointerdown');input(s,'pointerup');once(s)});
await tt('keyboard rewind can still cancel a queued end',s=>{s.end();input(s,'keydown','Home');s.video.ended=s.video.paused=false;s.video.currentTime=0;s.fire('seeking');none(s)});
await tt('manual navigation does not suppress a new short clip',s=>{input(s,'wheel');s.wrap();once(s)});
console.log(passed+' passed; '+failed+' failed');if(failed)process.exitCode=1

})().catch(e=>{console.error(e);process.exitCode=1});