
{
/* ---------- config ---------- */
const COINS=['BTC','ETH','SOL'];
const COST_STRATEGY=75424;
const TREASURY=[
 {n:'Strategy (MSTR)',btc:852500,cost:75424,route:'No margin call: debt is unsecured. Sells coins to fund preferred dividends; sold ~7,000 BTC in Q2–Q3 2026.',watch:'Monday 8-K filings; ~$4.5B cash reserve running down'},
 {n:'Metaplanet',btc:44000,cost:null,route:'Board approved staged sales of up to ~15% (~6,600 BTC) on Dec 4.',watch:'Company disclosures; stopped publishing wallet addresses Dec 1'},
 {n:'Trump Media (DJT)',btc:null,cost:null,route:'Bitcoin-backed loan from Blockchain.com; margin call met with $25M on Dec 4. Trigger not disclosed.',watch:'A second margin-call headline'},
 {n:'Galaxy Digital',btc:21084,cost:62133,route:'Says it can repay $445M of notes due this month without refinancing.',watch:'Lending-book losses'},
 {n:'Mt. Gox estate',btc:34387,cost:null,route:'Creditor repayments; deadline moved to Oct 31, 2027.',watch:'Moves from its holding addresses'}
];
const LABELS={
 '34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo':{l:'Binance cold wallet',t:'exchange'},
 'bc1qgdjqv0av3q56jvd82tkdjpy7gdp9ut8tlqmgrpmv24sq90ecnvqqjwvw97':{l:'Bitfinex cold wallet',t:'exchange'},
 'bc1ql49ydapnjafl5t2cp9zqpjwe6pdgmxy98859v2':{l:'Robinhood',t:'exchange'},
 'bc1qm34lsc65zpw79lxes69zkqmk6ee3ewf0j77s3h':{l:'Binance hot wallet',t:'exchange'},
 '1JbezDVd9VsK9o1Ga9UqLydeuEvhKLAPs6':{l:'Mt. Gox hot wallet',t:'estate'},
 '3M219KR5vEneNb47ewrPfWyb5jQ2DjxRP6':{l:'Binance cold wallet 2 (attributed)',t:'exchange'},
 '3MgEAFWu1HKSnZ5ZsC8qf61ZW18xrP5pgd':{l:'OKX cold wallet',t:'exchange'},
 '3FM9vDYsN2iuMPKWjAcqgyahdwdrUxhbJ3':{l:'OKX wallet (single source)',t:'exchange'},
 'bc1q0ymzksy046tv4z88ts5nmu7s574umnwmdev3rt':{l:'Kraken (attributed, unconfirmed)',t:'exchange'},
 'bc1qchctnvmdva5z9vrpxkkxck64v7nmzdtyxsrq64':{l:'BitMEX cold wallet',t:'exchange'},
 'bc1qjasf9z3h7w3jspkhtgatgpyvvzgpa2wwd2lr0eh5tx44reyn2k7sfc27a4':{l:'Tether BTC reserve',t:'issuer'},
 'bc1qazcm763858nkj2dj986etajv6wquslv8uxwczt':{l:'US government (seized Bitfinex-hack coins)',t:'government'},
 'bc1qa5wkgaew2dkv56kfvj49j0av5nml45x9ek9hz6':{l:'US government (seized Silk Road coins)',t:'government'},
 'bc1qd4ysezhmypwty5dnw7c8nqy5h5nxg0xqsvaefd0qn5kq32vwnwqqgv4rzr':{l:'Unattributed (possibly Bitfinex)',t:'other'},
 'bc1q8yj0herd4r4yxszw3nkfvt53433thk0f5qst4g':{l:'Unidentified whale',t:'other'},
 '1FeexV6bAHb8ybZjqQMjJrcCrHGW9sb6uF':{l:'Dormant since 2011 (linked to Mt. Gox theft)',t:'dormant'}
};
const EXCH_RE=/binance|coinbase|bitfinex|kraken|okx|okex|robinhood|bybit|gemini|bitstamp|htx|huobi|kucoin|crypto\.com|upbit|bithumb|exchange/i;
const MP='https://mempool.space/api',MPX=['https://mempool.space/api','https://mempool.emzy.de/api'],ESP=['https://mempool.space/api','https://blockstream.info/api'];
/* try each mirror in turn: mempool.space rate-limits busy pages */
const MIRROR_BAD={};/* a mirror that times out is tried last for the next 10 minutes */
async function jm(path){const list=[...(path.startsWith('/v1/')?MPX:ESP)].sort((x,y)=>(MIRROR_BAD[x]||0)-(MIRROR_BAD[y]||0));let err;
 for(const b of list){if(MIRROR_BAD[b]&&Date.now()-MIRROR_BAD[b]>6e5)delete MIRROR_BAD[b];try{return await j(b+path,{signal:AbortSignal.timeout(7000)})}catch(e){err=e;MIRROR_BAD[b]=Date.now()}}throw err}

/* ---------- helpers ---------- */
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const clamp=x=>Math.max(0,Math.min(100,x));
const fmt=(x,d=0)=>x==null||isNaN(x)?'–':Number(x).toLocaleString(undefined,{maximumFractionDigits:d,minimumFractionDigits:d});
const usd=x=>{if(x==null||isNaN(x))return'–';const a=Math.abs(x),s=x<0?'−':'';return s+'$'+(a>=1e9?fmt(a/1e9,2)+'B':a>=1e6?fmt(a/1e6,1)+'M':a>=1e3?fmt(a/1e3,0)+'K':fmt(a,0))};
const sgn=(x,d=2)=>{if(x==null||isNaN(x))return'–';const r=+(+x).toFixed(d);return(r>0?'+':r<0?'−':'')+fmt(Math.abs(x),d)};
const ago=t=>{if(!t)return'–';const s=Date.now()/1000-t;return s<90?'just now':s<3600?Math.round(s/60)+' min ago':s<172800?Math.round(s/3600)+' h ago':Math.round(s/86400)+' days ago'};
const clock=ms=>new Date(ms).toLocaleTimeString([], {hour:'numeric',minute:'2-digit',second:'2-digit'});
const short=a=>a.slice(0,8)+'…'+a.slice(-6);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function j(url,opt){const r=await fetch(url,{signal:AbortSignal.timeout?AbortSignal.timeout(20000):undefined,...(opt||{})});if(!r.ok)throw new Error(r.status);return r.json()}
/* throttled mempool queue, ~2 requests a second, backs off on 429 */
let qTail=Promise.resolve();
function mp(path){const p=qTail.then(async()=>{for(let i=0;i<3;i++){let r;try{r=await fetch(MP+path,{signal:AbortSignal.timeout(15000)})}catch(e){break}if(r.status===429){await sleep(3000*(i+1));continue}if(!r.ok)break;await sleep(450);return r.json()}return j('https://blockstream.info/api'+path)});qTail=p.catch(()=>{});return p}

const S={coin:(c=>['BTC','ETH','SOL'].includes(c)?c:'BTC')(store.get('bspw.coin','BTC')),price:null,perp:null,min:null,fng:null,errs:new Set(),liqs:store.get('bspw.liqs',[]).sort((a,b)=>b.t-a.t),feeds:{},books:{},rich:[],ledger:[],exflow:{},labels:Object.assign({},LABELS,store.get('bspw.labels',{}))};
const labelOf=a=>S.labels[a]||null;
const typeOf=a=>{const l=labelOf(a);return l?(l.t||(EXCH_RE.test(l.l)?'exchange':'other')):'unknown'};

/* ---------- websocket helper with reconnect ---------- */
function sock(name,group,url,{open,msg,ping,pingMs=20000}){
 let ws,pt,tries=0;
 const set=st=>{S.feeds[name]={g:group,st};renderFeeds()};
 const go=()=>{set('wait');try{ws=new WebSocket(url)}catch(e){set('bad');return}
  ws.onopen=()=>{tries=0;set('ok');open&&open(ws);if(ping)pt=setInterval(()=>{try{ws.send(ping)}catch(e){}},pingMs)};
  ws.onmessage=e=>{let d=e.data;if(typeof d==='string'&&(d==='pong'||d[0]!=='{'&&d[0]!=='['))return;try{d=JSON.parse(d)}catch(x){return}try{msg(d,ws)}catch(x){}};
  ws.onclose=()=>{clearInterval(pt);set('bad');tries++;setTimeout(go,Math.min(60000,2000*tries))};
  ws.onerror=()=>{try{ws.close()}catch(e){}}};
 go();return{send:o=>{try{ws&&ws.readyState===1&&ws.send(JSON.stringify(o))}catch(e){}}};
}
function renderFeeds(){for(const[g,el]of[['liq','liqfeeds'],['book','bookfeeds'],['whale','whalefeeds'],['dex','dexfeeds'],['deriv','derivfeeds']])$(el).innerHTML=Object.entries(S.feeds).filter(([,f])=>f.g===g).map(([n,f])=>`<span class="pill ${f.st}">${esc(n)}</span>`).join('')}

/* ---------- liquidations ---------- */
function addLiq(ex,coin,side,qty,px,t){if(!COINS.includes(coin)||!(qty>0)||!(px>0))return;
 const e={t:+t||Date.now(),ex,coin,side,qty,px,usd:qty*px};if(!S.liqs.length||e.t>=S.liqs[0].t)S.liqs.unshift(e);else{let i=0;while(i<S.liqs.length&&S.liqs[i].t>e.t)i++;S.liqs.splice(i,0,e)}if(S.liqs.length>3000)S.liqs.length=3000;dirtyLiq=true}
const perpCoin=s=>{s=String(s).toUpperCase();return s.startsWith('BTC')||s.includes('XBT')?'BTC':s.startsWith('ETH')||s.includes('_ETH')?'ETH':s.startsWith('SOL')||s.includes('_SOL')?'SOL':null};
sock('Binance','liq','wss://fstream.binance.com/ws/!forceOrder@arr',{msg:d=>{const o=d.o;if(!o)return;addLiq('Binance',perpCoin(o.s),o.S==='SELL'?'long':'short',+o.z||+o.q,+o.ap||+o.p,o.T)}});
sock('Bybit','liq','wss://stream.bybit.com/v5/public/linear',{ping:'{"op":"ping"}',open:ws=>ws.send(JSON.stringify({op:'subscribe',args:['allLiquidation.BTCUSDT','allLiquidation.ETHUSDT','allLiquidation.SOLUSDT']})),
 msg:d=>{if(!String(d.topic||'').startsWith('allLiquidation'))return;for(const x of d.data||[])addLiq('Bybit',perpCoin(x.s),x.S==='Buy'?'long':'short',+x.v,+x.p,x.T)}});
const OKX_CT={'BTC-USDT-SWAP':0.01,'ETH-USDT-SWAP':0.1,'SOL-USDT-SWAP':1};
sock('OKX','liq','wss://ws.okx.com:8443/ws/v5/public',{ping:'ping',pingMs:25000,open:ws=>ws.send(JSON.stringify({op:'subscribe',args:[{channel:'liquidation-orders',instType:'SWAP'}]})),
 msg:d=>{for(const x of d.data||[]){const ct=OKX_CT[x.instId];if(!ct)continue;for(const k of x.details||[]){const long=k.posSide==='long'||(k.posSide!=='short'&&k.side==='sell');addLiq('OKX',perpCoin(x.instId),long?'long':'short',+k.sz*ct,+k.bkPx,+k.ts)}}}});
/* REST backfill: OKX's public liquidation list works from every region, so the tape and totals don't depend on sockets alone */
async function pollOkxLiq(){let added=0;const seen=new Set(S.liqs.filter(x=>x.ex==='OKX').map(x=>x.t+'|'+x.px+'|'+x.qty));
 await Promise.all(COINS.map(async c=>{const id=c+'-USDT-SWAP';try{const d=await j(`https://www.okx.com/api/v5/public/liquidation-orders?instType=SWAP&uly=${c}-USDT&state=filled&limit=100`);const ct=OKX_CT[id];if(!ct)return;
  for(const g of d.data||[])for(const k of g.details||[]){const t=+k.ts||+k.time,qty=+k.sz*ct,px=+k.bkPx,key=t+'|'+px+'|'+qty;if(seen.has(key)||Date.now()-t>864e5)continue;seen.add(key);const long=k.posSide==='long'||(k.posSide!=='short'&&k.side==='sell');addLiq('OKX',c,long?'long':'short',qty,px,t);added++}}catch(e){}}));
 S.liqs.sort((a,b)=>b.t-a.t);dirtyLiq=true;renderLiq()}
setTimeout(pollOkxLiq,1500);setInterval(pollOkxLiq,30000);
sock('Kraken Futures','liq','wss://futures.kraken.com/ws/v1',{ping:'{"event":"ping"}',pingMs:50000,open:ws=>ws.send(JSON.stringify({event:'subscribe',feed:'trade',product_ids:['PF_XBTUSD','PF_ETHUSD','PF_SOLUSD']})),
 msg:d=>{if(d.feed==='trade'&&d.type==='liquidation')addLiq('Kraken',perpCoin(d.product_id),d.side==='sell'?'long':'short',+d.qty,+d.price,d.time)}});

let dirtyLiq=true;
{const pop=$('scorepop'),lk=$('hdrscorelink');const close=()=>{pop.hidden=true;lk.setAttribute('aria-expanded','false')};
 lk.addEventListener('click',e=>{e.preventDefault();const o=pop.hidden;pop.hidden=!o;lk.setAttribute('aria-expanded',String(o))});
 pop.addEventListener('click',e=>{if(e.target.closest('[data-closepop]'))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden)close()});
 document.addEventListener('click',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!lk.contains(e.target))close()});}
function liqStats(coin,ms){const since=Date.now()-ms;let L=0,Sh=0,n=0,max=null;for(const x of S.liqs){if(x.t<since||x.coin!==coin)continue;n++;x.side==='long'?L+=x.usd:Sh+=x.usd;if(!max||x.usd>max.usd)max=x}return{L,Sh,n,max}}
function renderLiq(){
 if(!dirtyLiq)return;dirtyLiq=false;store.set('bspw.liqs',S.liqs.slice(0,1500));
 const c=S.coin,h=liqStats(c,36e5),m5=liqStats(c,3e5),d=liqStats(c,864e5);
 const casc=m5.L>(c==='BTC'?5e6:2e6);
 $('liqkpis').innerHTML=[
  ['Longs liquidated, 1h',`<span class="s">${usd(h.L)}</span>`],['Shorts liquidated, 1h',`<span class="b">${usd(h.Sh)}</span>`],
  ['Longs, last 5 min',`<span class="${casc?'s':''}">${usd(m5.L)}</span>${casc?'<span> · cascade</span>':''}`],
  ['Longs / shorts, 24h seen',`${usd(d.L)} / ${usd(d.Sh)}`],['Largest, 1h',h.max?`${usd(h.max.usd)} <span>${esc(h.max.ex)} ${h.max.side}</span>`:'–'],
  ['Last one seen',(()=>{const x=S.liqs.find(z=>z.coin===c);if(!x)return'–';const m=Math.round((Date.now()-x.t)/6e4);return m<1?'just now':m<60?m+' min ago':Math.round(m/60)+' h ago'})()]
 ].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
 const rows=S.liqs.filter(x=>x.coin===c).slice(0,80);
 $('liqtape').innerHTML=rows.length?rows.map(x=>`<tr><td>${clock(x.t)}</td><td>${esc(x.ex)}</td><td>${x.coin}</td><td class="${x.side==='long'?'s':'b'}">${x.side==='long'?'Long (forced sell)':'Short (forced buy)'}</td><td class="num">${fmt(x.qty,3)}</td><td class="num">${fmt(x.px,x.px<100?2:0)}</td><td class="num"><b>${usd(x.usd)}</b></td></tr>`).join(''):'<tr><td colspan="7" class="mute">Waiting for liquidations. Quiet markets can go minutes without one.</td></tr>';
}

/* ---------- order books ---------- */
const book=(ex,c)=>{S.books[ex]=S.books[ex]||{};return S.books[ex][c]=S.books[ex][c]||{b:new Map,a:new Map,t:0,cap:0}};
sock('Kraken','book','wss://ws.kraken.com/v2',{ping:'{"method":"ping"}',pingMs:30000,open:ws=>ws.send(JSON.stringify({method:'subscribe',params:{channel:'book',symbol:['BTC/USD','ETH/USD','SOL/USD'],depth:500}})),
 msg:d=>{if(d.channel!=='book')return;for(const x of d.data||[]){const bk=book('Kraken',x.symbol.split('/')[0]);bk.cap=500;if(d.type==='snapshot'){bk.b.clear();bk.a.clear()}
  for(const l of x.bids||[])l.qty>0?bk.b.set(+l.price,+l.qty):bk.b.delete(+l.price);for(const l of x.asks||[])l.qty>0?bk.a.set(+l.price,+l.qty):bk.a.delete(+l.price);bk.t=Date.now()}}});
const cb=sock('Coinbase','book','wss://advanced-trade-ws.coinbase.com',{open:ws=>{ws.send(JSON.stringify({type:'subscribe',channel:'heartbeats'}));ws.send(JSON.stringify({type:'subscribe',product_ids:[S.coin+'-USD'],channel:'level2'}))},
 msg:d=>{if(d.channel!=='l2_data')return;for(const e of d.events||[]){const bk=book('Coinbase',e.product_id.split('-')[0]);if(e.type==='snapshot'){bk.b.clear();bk.a.clear()}
  for(const u of e.updates||[]){const m=u.side==='bid'?bk.b:bk.a,p=+u.price_level,q=+u.new_quantity;q>0?m.set(p,q):m.delete(p)}bk.t=Date.now()}}});
sock('Bitstamp','book','wss://ws.bitstamp.net',{open:ws=>COINS.forEach(c=>ws.send(JSON.stringify({event:'bts:subscribe',data:{channel:'order_book_'+c.toLowerCase()+'usd'}}))),
 msg:(d,ws)=>{if(d.event==='bts:request_reconnect'){ws.close();return}if(d.event!=='data'||!d.data||!d.data.bids)return;const bk=book('Bitstamp',d.channel.replace('order_book_','').replace('usd','').toUpperCase());bk.cap=100;
  bk.b=new Map(d.data.bids.map(([p,q])=>[+p,+q]));bk.a=new Map(d.data.asks.map(([p,q])=>[+p,+q]));bk.t=Date.now()}});

function bookView(bk){
 let bids=[...bk.b].sort((x,y)=>y[0]-x[0]),asks=[...bk.a].sort((x,y)=>x[0]-y[0]);
 if(bk.cap){bids=bids.slice(0,bk.cap);asks=asks.slice(0,bk.cap)}
 if(!bids.length||!asks.length||bids[0][0]>=asks[0][0])return null;
 const mid=(bids[0][0]+asks[0][0])/2;
 const depth=(side,p)=>side.reduce((s,[px,q])=>Math.abs(px-mid)/mid<=p?s+px*q:s,0);
 const cov=Math.min(Math.abs(bids[bids.length-1][0]-mid),Math.abs(asks[asks.length-1][0]-mid))/mid*100;
 return{mid,bids,asks,b1:depth(bids,.01),a1:depth(asks,.01),b2:depth(bids,.02),a2:depth(asks,.02),b5:depth(bids,.05),a5:depth(asks,.05),cov,spread:(asks[0][0]-bids[0][0])/mid*1e4}
}
function renderBooks(){
 const c=S.coin,views=[];
 for(const ex of ['Coinbase','Kraken','Bitstamp']){const bk=S.books[ex]&&S.books[ex][c];if(bk&&Date.now()-bk.t<60000){const v=bookView(bk);if(v)views.push({ex,...v})}}
 if(!views.length){$('bookkpis').innerHTML='<div class="kpi"><b>–</b><span>Waiting for books</span></div>';$('booktbl').innerHTML='';$('walls').innerHTML='';$('depth').innerHTML='';return}
 const sum=k=>views.reduce((s,v)=>s+v[k],0);const mid=views.reduce((s,v)=>s+v.mid,0)/views.length;S.mids=S.mids||{};S.mids[c]=mid;
 const imb=(sum('b2')-sum('a2'))/(sum('b2')+sum('a2'))*100;S.imb=S.imb||{};S.imb[c]=imb;
 $('bookkpis').innerHTML=[['Mid price',`$${fmt(mid,mid<100?2:0)}`],['Bids within 1% / 2%',`${usd(sum('b1'))} / ${usd(sum('b2'))}`],['Asks within 1% / 2%',`${usd(sum('a1'))} / ${usd(sum('a2'))}`],
  ['Imbalance at 2%',`<span class="${imb<0?'s':'b'}">${sgn(imb,0)}%</span>`]].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}${k.startsWith('Imb')?(imb<0?' · sellers heavier':' · buyers heavier'):''}</span></div>`).join('');
 $('booktbl').innerHTML=views.map(v=>`<tr><td>${v.ex}</td><td class="num">${fmt(v.mid,v.mid<100?2:0)}</td><td class="num b">${usd(v.b2)}</td><td class="num s">${usd(v.a2)}</td><td class="num">±${fmt(v.cov,1)}%</td></tr>`).join('');
 const walls=[];for(const v of views){for(const[p,q]of v.bids)if((mid-p)/mid<=.05)walls.push({s:'Bid',ex:v.ex,p,q,u:p*q});for(const[p,q]of v.asks)if((p-mid)/mid<=.05)walls.push({s:'Ask',ex:v.ex,p,q,u:p*q})}
 walls.sort((x,y)=>y.u-x.u);
 $('walls').innerHTML=walls.slice(0,8).map(w=>`<tr><td class="${w.s==='Bid'?'b':'s'}">${w.s}</td><td>${w.ex}</td><td class="num">${fmt(w.p,w.p<100?2:0)}</td><td class="num">${fmt(w.q,2)}</td><td class="num">${usd(w.u)}</td></tr>`).join('');
 drawDepth(views,mid);
}
const dsvg=$('depth');
function drawDepth(views,mid){
 const W=dsvg.clientWidth,H=dsvg.clientHeight;if(!W||!H)return;const N=60,B=[],A=[];
 for(let i=0;i<=N;i++){const p=i/N*.05;let b=0,a=0;for(const v of views){for(const[px,q]of v.bids)if((mid-px)/mid<=p)b+=px*q;for(const[px,q]of v.asks)if((px-mid)/mid<=p)a+=px*q}B.push(b);A.push(a)}
 const mx=Math.max(B[N],A[N])||1,x=i=>W/2+(i/N)*(W/2-10),xb=i=>W/2-(i/N)*(W/2-10),y=v=>H-24-v/mx*(H-40);
 const path=(f,arr)=>`M${W/2},${H-24} `+arr.map((v,i)=>`L${f(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')+` L${f(N)},${H-24}Z`;
 const small=W<520;
 dsvg.innerHTML=`<path d="${path(xb,B)}" fill="var(--buy)" opacity=".35"/><path d="${path(x,A)}" fill="var(--sell)" opacity=".35"/><line x1="${W/2}" x2="${W/2}" y1="10" y2="${H-24}" stroke="currentColor" opacity=".3"/>
 <text x="${W/2}" y="${H-6}" text-anchor="middle" font-size="12" fill="currentColor">mid</text><text x="12" y="${H-6}" font-size="12" fill="currentColor">−5%</text><text x="${W-12}" y="${H-6}" text-anchor="end" font-size="12" fill="currentColor">+5%</text>
 ${small?'':`<text x="12" y="20" font-size="12" fill="currentColor">${usd(B[N])} bids</text><text x="${W-12}" y="20" text-anchor="end" font-size="12" fill="currentColor">${usd(A[N])} asks</text>`}`;
}
const depthObs=new ResizeObserver(()=>renderBooks());depthObs.observe(dsvg);

/* ---------- coin switch ---------- */
$('coinbtns').innerHTML=COINS.map(c=>`<button data-coin="${c}" aria-pressed="${c===S.coin}">${c}</button>`).join('');
$('coinbtns').addEventListener('click',e=>{const b=e.target.closest('[data-coin]');if(!b||b.dataset.coin===S.coin)return;
 cb.send({type:'unsubscribe',product_ids:[S.coin+'-USD'],channel:'level2'});S.coin=b.dataset.coin;cb.send({type:'subscribe',product_ids:[S.coin+'-USD'],channel:'level2'});
 for(const x of document.querySelectorAll('[data-coin]'))x.setAttribute('aria-pressed',x.dataset.coin===S.coin);store.set('bspw.coin',S.coin);dirtyLiq=true;renderLiq();renderBooks();
 if(S.coin!=='BTC'&&!CC[S.coin])loadCoinChart(S.coin);renderChart();renderOverview();coinNote()});
function coinNote(){const n=$('coinnote');if(n)n.textContent=S.coin==='BTC'?'':`${S.coin} now drives the price, chart, fibs, liquidations and order books. The sell-pressure score, on-chain, funding and sentiment stay Bitcoin-wide.`;
 for(const e of document.querySelectorAll('[data-coinlab]'))e.textContent=S.coin}

/* ---------- on-chain: shared wallet tracker ----------
   The database watches the wallets (supabase/onchain.sql) and every visitor reads the same result in one call.
   The browser only listens for brand-new pending moves on the mempool.space websocket. */
const OC_TYPES={exchange:'Exchanges',whale:'Whales',gov:'Governments & funds'};
S.ledFilt=store.get('bspw.ledfilt','all');S.exOpen=new Set();
async function loadOnchain(){
 try{const d=await j(`${SUPA_URL}/rest/v1/rpc/onchain_state`,{method:'POST',headers:{apikey:SUPA_KEY,'Content-Type':'application/json'},body:'{}'});
  S.oc=d;S.wmap={};const mine=store.get('bspw.labels',{});
  for(const w of d.wallets){S.wmap[w.a]=w;if(w.l&&!(mine[w.a]&&!mine[w.a].auto))S.labels[w.a]={l:w.l,t:w.k}}
  S.rich=d.wallets.map(w=>({a:w.a,bal:w.bal==null?null:+w.bal,net7:w.u?+w.net7:null,last:w.last,dt:w.u,top:w.top}));
  S.exflow={};for(const w of d.wallets)if(w.k==='exchange'&&w.u&&w.in24!=null)S.exflow[w.a]={in1:+w.in24,out1:+w.out24,n1:w.in24-w.out24,n7:+w.net7,int1:+w.rot24,int7:+w.rot7,oldest:w.from,full:w.full};
  const local=S.ledger.filter(e=>e.local&&!d.ledger.some(x=>x.tx===e.tx&&x.a===e.a)&&e.t>Date.now()-36e5);
  S.ledger=[...local,...d.ledger.map(e=>({t:e.t*1000,a:e.a,d:+e.d,tx:e.tx,int:e.int,p:e.p,st:e.p?'Pending':e.int?'To own wallet':'Confirmed'}))].sort((x,y)=>y.t-x.t);
  S.lastScan=d.updated?Date.parse(d.updated):null;S.ocHist=d.hist||[];
  S.feeds['Shared wallet tracker']={g:'whale',st:S.lastScan&&Date.now()-S.lastScan<30*6e4?'ok':'wait'};
 }catch(e){S.feeds['Shared wallet tracker']={g:'whale',st:'bad'}}
 renderFeeds();renderRich();renderLedger();renderExchanges();renderOnchain();trackAll();
}
function addLedger(e){if(S.ledger.some(x=>x.tx===e.tx&&x.a===e.a))return;S.ledger.unshift(e);renderLedger();renderRich();renderOnchain()}
function netOf(tx,a){const spent=tx.vin.reduce((x,v)=>x+(v.prevout&&v.prevout.scriptpubkey_address===a?v.prevout.value:0),0);const got=tx.vout.reduce((x,v)=>x+(v.scriptpubkey_address===a?v.value:0),0);return(got-spent)/1e8}
const entOf=a=>{const w=S.wmap&&S.wmap[a];if(w&&w.e)return w.e;const l=labelOf(a);return l?l.l.replace(/ \(.*\)$/,'').replace(/ (cold|hot) wallet.*$/i,'').replace(/ wallet.*$/i,''):null};
const grpOf=a=>{const t=typeOf(a);return t==='exchange'?'exchange':['government','issuer','estate'].includes(t)?'gov':'whale'};
function whaleOut24(){const since=Date.now()-864e5;return S.ledger.filter(e=>e.t>=since&&e.d<0&&!e.int&&!e.p&&typeOf(e.a)!=='exchange').reduce((s,e)=>s-e.d,0)}
let richT=null;function renderRichSoon(){if(!richT)richT=setTimeout(()=>{richT=null;renderRich()},400)}
function renderRich(){
 const rows=[...S.rich].sort((x,y)=>(y.bal||0)-(x.bal||0));
 $('rich').innerHTML=rows.length?rows.map((r,i)=>{const l=labelOf(r.a),t=typeOf(r.a);
  return`<tr><td class="num">${i+1}</td><td>${l?`<b>${esc(l.l)}</b>${['exchange','government','issuer','dormant','estate'].includes(t)?` <span class="pill">${t}</span>`:''}<br>`:''}<a href="https://mempool.space/address/${esc(r.a)}" target="_blank" rel="noopener"><code title="${esc(r.a)}">${esc(short(r.a))}</code></a></td><td class="num">${fmt(r.bal,0)}</td><td class="num ${r.net7<0?'s':r.net7>0?'b':''}">${r.net7==null?'…':sgn(r.net7,0)}</td><td>${r.last?ago(r.last):r.dt?'not recently':'…'}</td><td><button data-lab="${esc(r.a)}" style="min-height:36px;font-size:14px">Label</button></td></tr>`}).join(''):'<tr><td colspan="6" class="mute">Loading the tracked wallets…</td></tr>';
 const tot=rows.reduce((s,r)=>s+(r.bal||0),0),exTot=rows.filter(r=>typeOf(r.a)==='exchange').reduce((s,r)=>s+(r.bal||0),0);
 S.whaleOut=whaleOut24();
 $('whalekpis').innerHTML=[['BTC in tracked wallets',fmt(tot,0)],['Of which exchanges',fmt(exTot,0)],['Wallets watched',rows.length],['Last checked',S.lastScan?ago(S.lastScan/1000):'–']].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
 chip('rich',`${rows.length} wallets`);
}
function ledLine(e){const ent=entOf(e.a),t=typeOf(e.a),who=`<b>${esc(ent||'Unidentified wallet')}</b>`,amt=fmt(Math.abs(e.d),Math.abs(e.d)<10?2:0)+' BTC';
 if(e.int)return`${who} moved ${amt} to its own new wallet`;
 if(t==='exchange')return e.d>0?`${who} took in ${amt}`:`${who} paid out ${amt}`;
 return e.d>0?`${who} received ${amt}`:`${who} sent ${amt}`}
function renderLedger(){
 const f=S.ledFilt,list=S.ledger.filter(e=>!(e.int&&e.d>0)&&(f==='all'||grpOf(e.a)===f)).slice(0,S.ledMore?150:20),more=S.ledger.filter(e=>!(e.int&&e.d>0)&&(f==='all'||grpOf(e.a)===f)).length,px=S.price||0;
 $('ledfilt').innerHTML=[['all','All'],...Object.entries(OC_TYPES)].map(([k,l])=>`<button data-led="${k}" aria-pressed="${k===f}">${l}</button>`).join('');
 $('ledger').innerHTML=list.length?list.map(e=>`<div class="mv ${e.int?'own':e.d>0?(typeOf(e.a)==='exchange'?'in':'up'):'out'}"><span class="when">${e.p?'<span class="pill wait">pending</span>':ago(e.t/1000)}</span><span class="what">${ledLine(e)}</span><span class="usd num">${px?usd(Math.abs(e.d)*px):''}</span>${e.tx?`<a class="tx" href="https://mempool.space/tx/${esc(e.tx)}" target="_blank" rel="noopener" aria-label="View transaction">view</a>`:'<span></span>'}</div>`).join('')+(S.ledMore?(more>20?`<button style="margin-top:10px" data-ledmore>Show fewer</button>`:''):more>list.length?`<button style="margin-top:10px" data-ledmore>Show older moves (${more-list.length})</button>`:'')
  :`<p class="mute">${S.oc?'No moves of 0.5 BTC or more in this group yet.':'Loading the shared move history…'}</p>`;
 const n=S.ledger.filter(e=>e.t>Date.now()-864e5&&!e.int).length;chip('whale',`${n} move${n===1?'':'s'} 24h`)}
$('ledger').addEventListener('click',e=>{if(e.target.closest('[data-ledmore]')){S.ledMore=!S.ledMore;renderLedger()}});
$('ledfilt').addEventListener('click',e=>{const b=e.target.closest('[data-led]');if(!b)return;S.ledFilt=b.dataset.led;store.set('bspw.ledfilt',S.ledFilt);renderLedger()});
function renderExchanges(){
 const ws=S.rich.filter(r=>typeOf(r.a)==='exchange'),g={};
 for(const r of ws){const e=entOf(r.a)||'Other',f=S.exflow[r.a],x=g[e]||(g[e]={e,bal:0,in1:0,out1:0,n7:0,int7:0,n:0,seen:0,ws:[]});x.bal+=r.bal||0;x.n++;x.ws.push(r);if(f){x.seen++;x.in1+=f.in1;x.out1+=f.out1;x.n7+=f.n7;x.int7+=f.int7||0}}
 const ents=Object.values(g).sort((a,b)=>b.bal-a.bal);let tin=0,tout=0,t7=0,tb=0,ti=0;
 const cls=v=>v>0?'s':v<0?'b':'';
 $('extbl').innerHTML=ents.map(x=>{tb+=x.bal;tin+=x.in1;tout+=x.out1;t7+=x.n7;ti+=x.int7;const open=S.exOpen.has(x.e),ok=x.seen>0;
  return`<tr class="ent"><td><button class="exp" data-ex="${esc(x.e)}" aria-expanded="${open}">${open?'▾':'▸'} <b>${esc(x.e)}</b> <span class="mute">${x.n} wallet${x.n>1?'s':''}</span></button></td><td class="num">${fmt(x.bal,0)}</td><td class="num">${ok?fmt(x.in1,1):'…'}</td><td class="num">${ok?fmt(x.out1,1):'…'}</td><td class="num ${cls(x.in1-x.out1)}">${ok?sgn(x.in1-x.out1,1):'…'}</td><td class="num ${cls(x.n7)}">${ok?sgn(x.n7,0):'…'}</td><td class="num">${ok?fmt(x.int7,0):'…'}</td></tr>`
   +(open?x.ws.sort((a,b)=>(b.bal||0)-(a.bal||0)).map(r=>{const f=S.exflow[r.a];return`<tr class="sub"><td><a href="https://mempool.space/address/${esc(r.a)}" target="_blank" rel="noopener">${esc(labelOf(r.a).l)}</a> <code>${esc(short(r.a))}</code>${f&&!f.full&&f.oldest?` <span class="mute">· covers ${ago(f.oldest).replace(' ago','')}</span>`:''}</td><td class="num">${fmt(r.bal,0)}</td><td class="num">${f?fmt(f.in1,1):'…'}</td><td class="num">${f?fmt(f.out1,1):'…'}</td><td class="num ${f?cls(f.n1):''}">${f?sgn(f.n1,1):'…'}</td><td class="num ${f?cls(f.n7):''}">${f?sgn(f.n7,0):'…'}</td><td class="num">${f?fmt(f.int7||0,0):'…'}</td></tr>`}).join(''):'')}).join('')||'<tr><td colspan="7" class="mute">Loading exchange wallets…</td></tr>';
 const have=Object.keys(S.exflow).length>0;S.exNet=have?tin-tout:null;S.exBal=tb;S.exT7=have?t7:null;S.exRot7=ti;
 $('exkpis').innerHTML=[['Into exchanges, 24h',have?`${fmt(tin,0)} BTC`:'…'],['Out of exchanges, 24h',have?`${fmt(tout,0)} BTC`:'…'],
  ['Net 24h',have?`<span class="${cls(tin-tout)}">${sgn(tin-tout,0)} BTC</span>`:'…'],['Net 7d',have?`<span class="${cls(t7)}">${sgn(t7,0)} BTC</span>`:'…'],['Moved to own new wallets, 7d',`${fmt(ti,0)} BTC`]].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}${k.startsWith('Net')?' · plus = more coins on exchanges':''}</span></div>`).join('');
 if(S.exNet!=null)chip('ex',`net ${sgn(S.exNet,0)} BTC 24h`);
}
$('extbl').addEventListener('click',e=>{const b=e.target.closest('[data-ex]');if(!b)return;const x=b.dataset.ex;S.exOpen.has(x)?S.exOpen.delete(x):S.exOpen.add(x);renderExchanges()});
function renderOnchain(){
 const m=S.min,wo=S.whaleOut||0,parts=[],c=S.cm;
 if(c&&c.net7!=null){parts.push(c.net7>0?`Across all exchanges, ${fmt(c.net7,0)} more bitcoin went in than came out over the last 7 days, so more coins are sitting where they can be sold quickly.`:`Across all exchanges, ${fmt(-c.net7,0)} more bitcoin came out than went in over the last 7 days, which usually means holders are taking coins off to keep.`);
  if(c.mvrv)parts.push(c.mvrv<1?`MVRV is ${fmt(c.mvrv,2)}: the price is below what the average holder paid ($${fmt(c.rp)}), which in past cycles happened near the lows.`:`MVRV is ${fmt(c.mvrv,2)}: the average holder is in profit (they paid about $${fmt(c.rp)}).`)}
 else if(S.exT7!=null)parts.push(S.exT7>500?`More bitcoin went into the tracked exchange wallets than came out this week (${sgn(S.exT7,0)} BTC). Coins on exchanges are easier to sell quickly, though big exchange wallets also shuffle coins with wallets we can't see, so treat this as a rough signal.`:S.exT7<-500?`Bitcoin has been leaving the tracked exchange wallets this week (${sgn(S.exT7,0)} BTC). Coins pulled off exchanges are usually being held, not sold, though exchanges also shuffle coins with wallets we can't see.`:`Tracked exchange wallets are roughly flat this week (${sgn(S.exT7,0)} BTC).`);
 if(S.oc)parts.push(wo>=1000?`Large non-exchange wallets sent out ${fmt(wo,0)} BTC in the last day.`:'No large whale sending in the last day.');
 if(m)parts.push(m.ribbon<1?`Miners are under strain: the hash ribbon is ${fmt(m.ribbon,3)} (below 1)${m.next!=null&&m.next<0?' and the next difficulty change is '+sgn(m.next,1)+'%':''}.`:`Miners look healthy (hash ribbon ${fmt(m.ribbon,3)}).`);
 $('oc-verdict').textContent=parts.join(' ')||'Loading…';
 const cls=v=>v>0?'s':v<0?'b':'',cday=c&&c.day?new Date(c.day).toLocaleDateString([],{month:'short',day:'numeric',timeZone:'UTC'}):'';
 $('ockpis').innerHTML=[...(c?[...(c.net1!=null?[['#oc-mkt',`All exchanges net, ${cday}`,`<span class="${cls(c.net1)}">${sgn(c.net1,0)} BTC</span>`]]:[]),['#oc-mkt','All exchanges net, 7 days',c.net7==null?'…':`<span class="${cls(c.net7)}">${sgn(c.net7,0)} BTC</span>`],['#oc-mkt','MVRV',c.mvrv?fmt(c.mvrv,2):'…']]:[]),['#oc-ex','Our 6-exchange sample, 24h',S.exNet==null?'…':`<span class="${cls(S.exNet)}">${sgn(S.exNet,0)} BTC</span>`],
  ['#oc-moves','Whales sent, 24h',S.oc?`${fmt(wo,0)} BTC`:'…'],['#oc-net','Hash ribbon',m?`<span class="${m.ribbon<1?'s':''}">${fmt(m.ribbon,3)}</span>`:'…']]
  .map(([h,k,v])=>`<a class="kpi" href="${h}"><b>${v}</b><span>${k} →</span></a>`).join('');
 const h=(S.ocHist||[]).filter(x=>x.ex!=null),svg=$('oc-spark'),W=svg.clientWidth,H=svg.clientHeight;
 if(W){if(h.length<3)svg.innerHTML=`<text x="0" y="${H/2}" fill="currentColor" font-size="14" opacity=".65">The exchange-balance trend fills in as the tracker runs (hourly points from Dec 6).</text>`;
  else{const v=h.map(x=>+x.ex),lo=Math.min(...v),hi=Math.max(...v),sp=hi-lo||1,X=i=>4+i*(W-8)/(h.length-1),Y=y=>H-18-(y-lo)/sp*(H-30);
   svg.innerHTML=`<polyline points="${v.map((y,i)=>X(i).toFixed(1)+','+Y(y).toFixed(1)).join(' ')}" fill="none" stroke="#FF8501" stroke-width="2.5"/><text x="4" y="${H-2}" fill="currentColor" font-size="12" opacity=".7">${new Date(h[0].t*1000).toLocaleDateString([],{month:'short',day:'numeric'})}</text><text x="${W-4}" y="${H-2}" text-anchor="end" fill="currentColor" font-size="12" opacity=".7">now · ${fmt(v[v.length-1],0)} BTC on tracked exchanges</text>`}}
 $('oc-note').innerHTML=`Checked by our server every few minutes from public block explorers${S.lastScan?`, last ${ago(S.lastScan/1000)}`:''}. Exchange flow, whale sends and miners feed the <a href="#overview">sell-pressure score</a> (20%, 15% and 10% of it).${S.cm?' All-exchange flows and MVRV: Coin Metrics, daily.':''}`;
 chip('oc',c&&c.net1!=null?`${sgn(c.net1,0)} BTC into all exchanges, ${cday}`:S.exNet==null?'loading':`sample: ${sgn(S.exNet,0)} BTC 24h`);
}
const ocObs=new ResizeObserver(()=>renderOnchain());ocObs.observe($('oc-spark'));
$('rich').addEventListener('click',e=>{const b=e.target.closest('[data-lab]');if(!b)return;const a=b.dataset.lab,cur=labelOf(a);
 const l=window.prompt('Your own label for '+a+' (only on this device; include the exchange name to count it as an exchange):',cur?cur.l:'');if(l==null)return;
 const mine=store.get('bspw.labels',{});if(l.trim()){mine[a]={l:l.trim(),t:EXCH_RE.test(l)?'exchange':'other'};S.labels[a]=mine[a]}else{delete mine[a];const w=S.wmap&&S.wmap[a];S.labels=Object.assign({},LABELS,mine);if(w&&w.l)S.labels[a]={l:w.l,t:w.k}}
 store.set('bspw.labels',mine);renderRich();renderLedger();renderExchanges()});
$('addForm').addEventListener('submit',async e=>{e.preventDefault();const a=$('addr').value.trim(),msg=$('addmsg');
 if(!/^(bc1|[13])[a-zA-HJ-NP-Z0-9]{20,90}$/.test(a)){$('addr').setCustomValidity('That doesn\'t look like a Bitcoin address');$('addr').reportValidity();return}
 $('addr').setCustomValidity('');
 if(typeof PM==='undefined'||!PM.sb||!PM.me){msg.innerHTML='<a href="#me">Log in</a> to add a wallet for everyone to watch (up to 5 each).';return}
 const {data,error}=await PM.sb.rpc('oc_watch',{p_addr:a});msg.textContent=error?(error.message||'Could not add it'):data==='added'?'Added. The tracker checks it within a few minutes.':'Already watched.';
 if(!error){$('addr').value='';setTimeout(loadOnchain,4000)}});
$('addr').addEventListener('input',()=>$('addr').setCustomValidity(''));

/* mempool websocket: new blocks refresh the shared data; tracked wallets report pending moves right away */
const mws=sock('mempool.space blocks','whale','wss://mempool.space/api/v1/ws',{open:ws=>{ws.send(JSON.stringify({action:'want',data:['blocks']}));if(S.rich.length)ws.send(JSON.stringify({'track-addresses':S.rich.map(r=>r.a).slice(0,100)}))},
 msg:d=>{if(d.block){S.height=d.block.height;setTimeout(loadOnchain,90000)}
  const m=d['multi-address-transactions'];if(m)for(const[a,v]of Object.entries(m))for(const tx of v.mempool||[]){const n=netOf(tx,a);if(Math.abs(n)>=0.5)addLedger({t:Date.now(),a,d:n,st:'Pending',p:true,tx:tx.txid,local:true})}}});
function trackAll(){mws.send({'track-addresses':S.rich.map(r=>r.a).slice(0,100)})}

/* ---------- whole market: Coin Metrics community data ----------
   Free data under CC BY-NC 4.0 (non-commercial, attribution). Set CM_ON=false before the site earns money
   (paid sponsor, shop) unless Coin Metrics grants a licence. */
const CM_ON=true;
async function loadCM(){if(!CM_ON)return;let rows=null;const c=store.get('bspw.cm',null);
 if(c&&Date.now()-c.t<3*36e5)rows=c.rows;else{try{const from=new Date(Date.now()-400*864e5).toISOString().slice(0,10);
  const d=await j(`https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=SplyExNtv,FlowInExNtv,FlowOutExNtv,CapMVRVCur,AdrActCnt,TxCnt,PriceUSD&frequency=1d&start_time=${from}&page_size=1000`);
  rows=d.data.map(x=>({t:Date.parse(x.time),sup:+x.SplyExNtv||null,fin:+x.FlowInExNtv||0,fout:+x.FlowOutExNtv||0,mvrv:+x.CapMVRVCur||null,act:+x.AdrActCnt||null,tx:+x.TxCnt||null,px:+x.PriceUSD||null}));
  store.set('bspw.cm',{t:Date.now(),rows});S.feeds['Coin Metrics (daily)']={g:'whale',st:'ok'}}
  catch(e){S.feeds['Coin Metrics (daily)']={g:'whale',st:'bad'};rows=c?c.rows:null}}
 if(!rows||!rows.length)return;
 const last=k=>{for(let i=rows.length-1;i>=0;i--)if(rows[i][k])return rows[i];return null};
 const L=last('sup'),sum=(k,n)=>rows.slice(-n).reduce((s,r)=>s+(r[k]||0),0),back=n=>rows[Math.max(0,rows.length-1-n)];
 const lf=rows.filter(r=>r.fin||r.fout),lastF=lf[lf.length-1],net1=lastF?lastF.fin-lastF.fout:null,net7=lf.slice(-7).reduce((s,r)=>s+r.fin-r.fout,0);
 const M=last('mvrv'),A=last('act'),actAvg=rows.slice(-30).reduce((s,r)=>s+(r.act||0),0)/Math.max(1,rows.slice(-30).filter(r=>r.act).length);
 S.cm={rows,sup:L&&L.sup,sup30:back(30).sup,net1,net7,day:lastF&&lastF.t,fin:lastF&&lastF.fin,fout:lastF&&lastF.fout,mvrv:M&&M.mvrv,rp:M&&M.px&&M.mvrv?M.px/M.mvrv:null,act:A&&A.act,actAvg};
 renderCM();renderOnchain();renderFeeds()}
function cmLine(svg,pts,o={}){const W=svg.clientWidth,H=svg.clientHeight;if(!W||pts.length<2){svg.innerHTML='';return}
 const v=pts.map(p=>p.v),lo=Math.min(...v,o.ref??Infinity),hi=Math.max(...v,o.ref??-Infinity),sp=hi-lo||1,X=i=>4+i*(W-8)/(pts.length-1),Y=y=>H-18-(y-lo)/sp*(H-30);
 svg.innerHTML=(o.ref!=null?`<line x1="0" x2="${W}" y1="${Y(o.ref)}" y2="${Y(o.ref)}" stroke="currentColor" stroke-dasharray="4 4" opacity=".35"/><text x="${W-4}" y="${Y(o.ref)-4}" text-anchor="end" fill="currentColor" font-size="11" opacity=".6">${o.refLab||o.ref}</text>`:'')
  +`<polyline points="${v.map((y,i)=>X(i).toFixed(1)+','+Y(y).toFixed(1)).join(' ')}" fill="none" stroke="#FF8501" stroke-width="2.2"/>`
  +`<text x="4" y="${H-2}" fill="currentColor" font-size="11" opacity=".7">${new Date(pts[0].t).toLocaleDateString([],{month:'short',year:'numeric',timeZone:'UTC'})}</text><text x="${W-4}" y="${H-2}" text-anchor="end" fill="currentColor" font-size="11" opacity=".7">${o.lab?o.lab(v[v.length-1]):fmt(v[v.length-1])}</text>`}
function cmBars(svg,pts){const W=svg.clientWidth,H=svg.clientHeight;if(!W||!pts.length){svg.innerHTML='';return}
 const m=Math.max(...pts.map(p=>Math.abs(p.v)))||1,bw=(W-8)/pts.length,mid=(H-16)/2;
 svg.innerHTML=`<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="currentColor" opacity=".25"/>`+pts.map((p,i)=>{const h=Math.abs(p.v)/m*(mid-4);return`<rect x="${(4+i*bw).toFixed(1)}" y="${(p.v>0?mid-h:mid).toFixed(1)}" width="${Math.max(1,bw-1.5).toFixed(1)}" height="${h.toFixed(1)}" fill="${p.v>0?'var(--sell)':'var(--buy)'}"><title>${new Date(p.t).toLocaleDateString([],{month:'short',day:'numeric',timeZone:'UTC'})}: ${sgn(p.v,0)} BTC</title></rect>`}).join('')
  +`<text x="4" y="${H-2}" fill="currentColor" font-size="11" opacity=".7">above the line: more coins went in · below: more came out</text>`}
function renderCM(){const c=S.cm,card=$('oc-mkt');if(!card)return;card.hidden=!CM_ON;if(!c)return;const cls=v=>v>0?'s':v<0?'b':'';
 const day=c.day?new Date(c.day).toLocaleDateString([],{month:'short',day:'numeric',timeZone:'UTC'}):'';
 $('cmkpis').innerHTML=[['Bitcoin on all exchanges',`${fmt(c.sup,0)} BTC`,c.sup30?`${sgn(c.sup-c.sup30,0)} in 30 days`:''],
  [`Net into exchanges, ${day}`,c.net1==null?'–':`<span class="${cls(c.net1)}">${sgn(c.net1,0)} BTC</span>`,`${fmt(c.fin,0)} in · ${fmt(c.fout,0)} out`],
  ['Net into exchanges, 7 days',`<span class="${cls(c.net7)}">${sgn(c.net7,0)} BTC</span>`,'plus = more coins on exchanges'],
  ['MVRV',c.mvrv?fmt(c.mvrv,2):'–',c.mvrv?(c.mvrv<1?'below 1: price under what holders paid':'price above what holders paid'):''],
  ['Realized price',c.rp?'$'+fmt(c.rp):'–','average price holders paid'],
  ['Active addresses',c.act?fmt(c.act):'–',c.actAvg?`${sgn((c.act/c.actAvg-1)*100,0)}% vs 30-day average`:'']].map(([k,v,n])=>`<div class="kpi"><b>${v}</b><span>${k}${n?' · '+n:''}</span></div>`).join('');
 const yr=c.rows.slice(-365);
 cmLine($('cm-sply'),yr.filter(r=>r.sup).map(r=>({t:r.t,v:r.sup})),{lab:v=>fmt(v,0)+' BTC'});
 cmLine($('cm-mvrv'),yr.filter(r=>r.mvrv).map(r=>({t:r.t,v:r.mvrv})),{ref:1,refLab:'1.0 = break-even',lab:v=>fmt(v,2)});
 cmBars($('cm-flow'),c.rows.filter(r=>r.fin||r.fout).slice(-90).map(r=>({t:r.t,v:r.fin-r.fout})));
 $('cm-note').innerHTML=`Daily figures for every exchange Coin Metrics tracks, updated once a day (latest: ${day}). Source: <a href="https://coinmetrics.io" target="_blank" rel="noopener">Coin Metrics</a> community data (CC BY-NC 4.0).`;
 chip('cm',c.net7==null?'–':`${sgn(c.net7,0)} BTC to exchanges 7d`)}
const cmObs=new ResizeObserver(()=>renderCM());for(const id of ['cm-sply','cm-mvrv','cm-flow'])cmObs.observe($(id));

/* ---------- slow data ---------- */
async function getPerp(){const[meta,ctx]=await j('https://api.hyperliquid.xyz/info',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'metaAndAssetCtxs'})});
 const i=meta.universe.findIndex(u=>u.name==='BTC'),c=ctx[i];return{fundYr:+c.funding*24*365*100,oiBtc:+c.openInterest}}
async function getMiners(){const d=await jm('/v1/mining/hashrate/3m'),h=d.hashrates.map(x=>x.avgHashrate),sma=n=>h.slice(-n).reduce((a,b)=>a+b,0)/Math.min(n,h.length);
 const adj=await jm('/v1/difficulty-adjustment').catch(()=>null);return{ribbon:sma(30)/sma(60),next:adj?adj.difficultyChange:null,adj,hr:d.currentHashrate||h[h.length-1]}}
async function slow(){
 $('refresh').disabled=true;$('refresh').textContent='Loading…';S.errs.clear();
 const t=async(n,f)=>{try{return await f()}catch(e){S.errs.add(n);return null}};
 const[p,f,pe,mi]=await Promise.all([t('price',async()=>{try{return(await jm('/v1/prices')).USD}catch(e){return+(await j('https://api.coinbase.com/v2/prices/BTC-USD/spot')).data.amount}}),t('Fear & Greed',async()=>{const d=(await j('https://api.alternative.me/fng/?limit=1')).data[0];return{v:+d.value,c:d.value_classification}}),t('Hyperliquid',getPerp),t('hashrate',getMiners)]);
 if(p)S.price=p;S.fng=f;if(pe){const prev=store.get('bspw.oi',null);if(prev&&prev.v)pe.oiCh=(pe.oiBtc-prev.v)/prev.v*100;store.set('bspw.oi',{v:pe.oiBtc,t:Date.now()});S.perp=pe}if(mi)S.min=mi;
 $('refresh').disabled=false;$('refresh').textContent='Refresh';renderScore();
}
$('refresh').addEventListener('click',()=>{slow();loadDeriv();loadPremium();loadSentiment();Promise.all([loadChart(),loadWeekly()]).then(renderTech);loadOnchain()});

/* ---------- score ---------- */
function renderScore(){
 const price=S.price||(S.mids&&S.mids.BTC),c=[];
 if(S.perp||S.fundAvg!=null){const fy=S.fundAvg!=null?S.fundAvg:S.perp.fundYr;let s=clamp((fy+10)/50*100);if(S.perp&&S.perp.oiCh>5)s=clamp(s+20);c.push({k:'Leverage',w:15,s,det:`Average funding ${fmt(fy,1)}%/yr across exchanges${S.perp?` · Hyperliquid open interest ${fmt(S.perp.oiBtc)} BTC${S.perp.oiCh!=null?` (${sgn(S.perp.oiCh,1)}% since last check)`:''}`:''}.`})}
 const liveLiq=Object.entries(S.feeds).some(([,f])=>f.g==='liq'&&f.st==='ok');
 if(liveLiq){const h=liqStats('BTC',36e5);c.push({k:'Liquidations',w:20,s:clamp(h.L/50e6*100),det:`${usd(h.L)} of BTC longs force-sold in the last hour (${usd(h.Sh)} shorts).`})}
 if(S.mids&&S.imb&&S.imb.BTC!=null){c.push({k:'Order books',w:10,s:clamp(50-S.imb.BTC*1.5),det:`BTC books ${sgn(S.imb.BTC,0)}% imbalance within 2% (negative = sellers heavier).`})}
 if(S.cm&&S.cm.net1!=null&&S.cm.sup){const n=S.cm.net1;c.push({k:'Exchange flow',w:20,s:clamp(n/S.cm.sup*100*40+20),det:`${sgn(n,0)} BTC net into all exchanges on the latest day (Coin Metrics); tracked big wallets ${sgn(S.exNet||0,0)} BTC in 24h.`})}
 else if(S.exBal){c.push({k:'Exchange flow',w:20,s:clamp((S.exNet||0)/S.exBal*100*40+20),det:`${sgn(S.exNet,0)} BTC net into labelled exchange wallets in 24h.`})}
 if(S.oc){c.push({k:'Whales',w:15,s:clamp((S.whaleOut||0)/20000*100),det:`${fmt(S.whaleOut||0,0)} BTC sent out by large non-exchange wallets in the last 24h.`})}
 if(S.sell24!=null){c.push({k:'Spot selling',w:10,s:clamp((S.sell24-45)/15*100),det:`Binance taker sells ${fmt(S.sell24,1)}% of 24h volume (50% = balanced) · ${S.spikes?S.spikes.filter(b=>b.t>=Date.now()-864e5).length:0} volume spikes in 24h.`})}
 if(S.min){let s=clamp((1-S.min.ribbon)/0.08*100);if(S.min.next!=null&&S.min.next<0)s=clamp(s+15);c.push({k:'Miners',w:10,s,det:`Hash ribbon ${fmt(S.min.ribbon,3)}${S.min.next!=null?` · next difficulty ${sgn(S.min.next,1)}%`:''}.`})}
 if(price){const u=(COST_STRATEGY-price)/COST_STRATEGY;c.push({k:'Treasuries',w:10,s:clamp(u/0.6*100),det:`Price ${fmt(Math.abs(u)*100)}% ${u>0?'below':'above'} Strategy's $75,424 cost.`})}
 const tw=c.reduce((a,x)=>a+x.w,0),score=tw?Math.round(c.reduce((a,x)=>a+x.s*x.w,0)/tw):null;
 S.comps=c;S.score=score;
 $('score').textContent=score==null?'–':score;
 $('verdict').textContent=score==null?'Waiting for data':score>=70?'Heavy: forced sellers are active':score>=45?'Elevated: selling pressure is building':score>=25?'Moderate: some stress, no flood':'Calm: little forced selling';
 $('comps').innerHTML=c.map(x=>`<div class="row"><b>${x.k}</b><div class="bar" role="img" aria-label="${x.k} ${Math.round(x.s)} of 100"><i style="width:${x.s}%"></i></div><span class="num">${Math.round(x.s)}</span><div class="detail mute">${x.det}</div></div>`).join('')
  +(S.fng?`<div class="mute">Fear &amp; Greed ${S.fng.v} (${esc(S.fng.c)}): mood only, not in the score.</div>`:'')
  +(S.errs.size?`<div class="mute" style="color:var(--sell)">Couldn't reach: ${[...S.errs].map(esc).join(', ')}.</div>`:'');
 $('stamp').textContent=price?`BTC $${fmt(price)}${S.height?' · block '+fmt(S.height):''}`:'';
 $('treas').innerHTML=TREASURY.map(t=>{const u=t.cost&&price?(t.cost-price)/t.cost*100:null;return`<tr><td><b>${esc(t.n)}</b></td><td class="num">${fmt(t.btc)}</td><td class="num">${t.cost?'$'+fmt(t.cost):'–'}</td><td class="num">${u==null?'–':u>0?fmt(u)+'%':'no'}</td><td>${esc(t.route)}</td><td>${esc(t.watch)}</td></tr>`}).join('');
 if(score!=null){const h=store.get('bspw.hist2',[]),e={t:Date.now(),s:score,p:price,l:liqStats('BTC',36e5).L,x:S.exNet};const last=h[h.length-1];if(last&&e.t-last.t<6e5)h[h.length-1]=e;else h.push(e);store.set('bspw.hist2',h.slice(-500))}
 renderHistory();
}
const ssvg=$('spark');
function renderHistory(){const h=store.get('bspw.hist2',[]);
 $('hist').innerHTML=h.slice(-12).reverse().map((e,i,a)=>{const p=a[i+1],ch=p?e.s-p.s:null;return`<tr><td>${new Date(e.t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</td><td class="num"><b>${e.s}</b></td><td class="num">${ch==null?'–':sgn(ch,0)}</td><td class="num">${e.p?'$'+fmt(e.p):'–'}</td><td class="num">${usd(e.l)}</td><td class="num">${e.x==null?'–':sgn(e.x,0)}</td></tr>`}).join('')||'<tr><td colspan="6" class="mute">First reading appears once data loads.</td></tr>';
 const W=ssvg.clientWidth,H=ssvg.clientHeight;if(!W)return;
 if(h.length<2){ssvg.innerHTML=`<text x="0" y="${H/2}" fill="currentColor" font-size="14" opacity=".6">The line appears after two readings.</text>`;return}
 const x=i=>8+i*(W-16)/(h.length-1),y=s=>H-8-s/100*(H-16);
 ssvg.innerHTML=`<line x1="0" x2="${W}" y1="${y(50)}" y2="${y(50)}" stroke="currentColor" opacity=".15"/><polyline points="${h.map((e,i)=>x(i).toFixed(1)+','+y(e.s).toFixed(1)).join(' ')}" fill="none" stroke="#FF8501" stroke-width="2.5"/>`}
const sparkObs=new ResizeObserver(renderHistory);sparkObs.observe(ssvg);


/* ---------- daily chart, MAs, fibs ---------- */
const C={d:[],range:240};
const sma=(a,n,i)=>i<n-1?null:a.slice(i-n+1,i+1).reduce((s,x)=>s+x.c,0)/n;
function buildDaily(o,rows){o.d=rows;o.d.forEach((x,i)=>{x.m50=sma(o.d,50,i);x.m100=sma(o.d,100,i);x.m200=sma(o.d,200,i)});
 let hi=0;o.d.forEach((x,i)=>{if(x.h>o.d[hi].h)hi=i});let lo=hi;for(let i=hi;i<o.d.length;i++)if(o.d[i].l<o.d[lo].l)lo=i;
 const H=o.d[hi].h,L=o.d[lo].l,R=H-L;o.hi={p:H,t:o.d[hi].t};o.lo={p:L,t:o.d[lo].t};
 o.fibs=[[1,'100% (cycle high)'],[.786,'78.6%'],[.618,'61.8%'],[.5,'50%'],[.382,'38.2%'],[.236,'23.6%'],[0,'0% (cycle low)'],[-.272,'−27.2% extension'],[-.618,'−61.8% extension']].map(([r,n])=>({r,n,p:L+R*r})).filter(f=>f.p>0);return o}
const kl=k=>k.map(x=>({t:x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4],v:+x[5],tb:+x[9]}));
const CC={};const cv=()=>S.coin==='BTC'?C:(CC[S.coin]&&CC[S.coin].d?CC[S.coin]:{d:[],fibs:[]});
async function loadCoinChart(c){if(c==='BTC')return;try{CC[c]=buildDaily({},kl(await j(`https://data-api.binance.vision/api/v3/klines?symbol=${c}USDT&interval=1d&limit=1000`)))}catch(e){S.errs.add(c+' daily candles')}if(c===S.coin)renderChart()}
async function loadChart(){
 let rows;try{rows=kl(await j('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=1000'))}
 catch(e){try{const k=await j('https://api.kraken.com/0/public/OHLC?pair=XBTUSD&interval=1440');const r=Object.values(k.result).find(Array.isArray);rows=r.map(x=>({t:x[0]*1000,o:+x[1],h:+x[2],l:+x[3],c:+x[4],v:+x[6]}))}catch(e2){S.errs.add('daily candles');return}}
 buildDaily(C,rows);if(S.coin!=='BTC')loadCoinChart(S.coin);
 renderChart();
}
/* live 24h tickers for the coin switch */
S.tick={};
async function loadTickers(){try{const k=await j('https://data-api.binance.vision/api/v3/ticker/24hr?symbols='+encodeURIComponent(JSON.stringify(COINS.map(c=>c+'USDT'))));
 for(const x of k)S.tick[x.symbol.replace('USDT','')]={p:+x.lastPrice,ch:+x.priceChangePercent,hi:+x.highPrice,lo:+x.lowPrice,vol:+x.quoteVolume}}catch(e){S.errs.add('24h tickers')}}
const coinPx=c=>c==='BTC'?curPx():(S.tick[c]&&S.tick[c].p)||(S.mids&&S.mids[c])||null;
function renderChart(){
 const G=cv();if(!G.d.length){$('chartkpis').innerHTML='<p class="mute">Loading '+S.coin+' candles…</p>';$('fibtbl').innerHTML='';csvg.innerHTML='';return}const last=G.d[G.d.length-1],px=last.c;
 const rel=(m,n)=>m?`<span class="${px>=m?'b':'s'}">${px>=m?'above':'below'} ${n}</span> $${fmt(m)} (${sgn((px/m-1)*100,1)}%)`:'–';
 const cross=last.m50&&last.m200?(last.m50>last.m200?'<span class="b">50 above 200 (golden-cross regime)</span>':'<span class="s">50 below 200 (death-cross regime)</span>'):'–';
 const above=G.fibs.filter(f=>f.p>px).sort((a,b)=>a.p-b.p)[0],below=G.fibs.filter(f=>f.p<=px).sort((a,b)=>b.p-a.p)[0];
 $('chartkpis').innerHTML=[['vs 50-day',rel(last.m50,'50d')],['vs 100-day',rel(last.m100,'100d')],['vs 200-day',rel(last.m200,'200d')],['Trend',cross],
  ['Next fib up / down',`${above?'$'+fmt(above.p):'–'} / ${below?'$'+fmt(below.p):'–'}`]].map(([k,v])=>`<div class="kpi"><b style="font-size:17px">${v}</b><span>${k}</span></div>`).join('');
 $('fibtbl').innerHTML=G.fibs.map(f=>`<tr><td>${f.n}</td><td class="num">$${fmt(f.p)}</td><td class="num ${f.p>px?'b':'s'}">${sgn((f.p/px-1)*100,1)}%</td></tr>`).join('');
 drawChart();chip('chart',`${S.coin} $${fmt(px,px<100?2:0)} · ${last.m50&&last.m200?(last.m50<last.m200?'death cross':'golden cross'):'–'}`);
 const near=G.fibs.slice().sort((a,b)=>Math.abs(a.p-px)-Math.abs(b.p-px))[0];chip('fib',near?`${S.coin} nearest ${near.n.split(' ')[0]} $${fmt(near.p,near.p<100?2:0)}`:'–');
}
const csvg=$('csvg');
function drawChart(){
 const W=csvg.clientWidth,H=csvg.clientHeight,G=cv();if(!W||!G.d.length)return;
 const d=G.d.slice(-C.range),pl=8,pr=W<520?44:64,pt=10,pb=22;
 let mn=Infinity,mx=-Infinity;for(const x of d){mn=Math.min(mn,x.l);mx=Math.max(mx,x.h)}
 const fibsIn=G.fibs.filter(f=>f.p>=mn*0.85&&f.p<=mx*1.1);for(const f of fibsIn){mn=Math.min(mn,f.p);mx=Math.max(mx,f.p)}
 const X=i=>pl+(i+.5)*(W-pl-pr)/d.length,Y=p=>pt+(mx-p)/(mx-mn)*(H-pt-pb),bw=Math.max(1,(W-pl-pr)/d.length*.7);
 let g='';
 for(const f of fibsIn)g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(f.p)}" y2="${Y(f.p)}" stroke="currentColor" opacity=".3" stroke-dasharray="4 4"/><text x="${W-pr+4}" y="${Y(f.p)+4}" font-size="11" fill="currentColor">${W<520?(f.p>=1000?fmt(f.p/1000,0)+'K':fmt(f.p,f.p<100?1:0)):f.n.split(' ')[0]+' '+fmt(f.p/1000,1)+'K'}</text>`;
 d.forEach((x,i)=>{const up=x.c>=x.o,col=up?'var(--buy)':'var(--sell)';g+=`<line x1="${X(i)}" x2="${X(i)}" y1="${Y(x.h)}" y2="${Y(x.l)}" stroke="${col}"/><rect x="${X(i)-bw/2}" y="${Y(Math.max(x.o,x.c))}" width="${bw}" height="${Math.max(1,Math.abs(Y(x.o)-Y(x.c)))}" fill="${col}"/>`});
 for(const[k,c]of[['m50','#FF8501'],['m100','#c9a227'],['m200','#7a5cff']]){const pts=d.map((x,i)=>x[k]?`${X(i).toFixed(1)},${Y(x[k]).toFixed(1)}`:null).filter(Boolean).join(' ');if(pts)g+=`<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2"/>`}
 const step=Math.ceil(d.length/(W<520?3:6));d.forEach((x,i)=>{if(i%step===0)g+=`<text x="${X(i)}" y="${H-6}" font-size="11" text-anchor="middle" fill="currentColor" opacity=".7">${new Date(x.t).toLocaleDateString([], {month:'short',year:'2-digit'})}</text>`});
 csvg.innerHTML=g;
}
const chartObs=new ResizeObserver(drawChart);chartObs.observe(csvg);
$('rangebtns').innerHTML=[[90,'3 months'],[240,'8 months'],[500,'Cycle']].map(([n,l])=>`<button data-range="${n}" aria-pressed="${n===C.range}">${l}</button>`).join('');
$('rangebtns').addEventListener('click',e=>{const b=e.target.closest('[data-range]');if(!b)return;C.range=+b.dataset.range;for(const x of document.querySelectorAll('[data-range]'))x.setAttribute('aria-pressed',x===b);drawChart()});

/* ---------- hourly volume spikes ---------- */
async function loadSpikes(){
 const sets=[];const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]||1};
 const add=(ex,bars)=>{if(!bars.length)return;const m=med(bars.map(b=>b.v));sets.push({ex,m,bars:bars.map(b=>({...b,mult:b.v/m}))})};
 await Promise.all([
  j('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=1000').then(k=>add('Binance',k.map(x=>({t:x[0],o:+x[1],c:+x[4],v:+x[5],sell:1-(+x[9])/(+x[5]||1)})))).catch(()=>S.errs.add('Binance hourly')),
  j('https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600').then(k=>add('Coinbase',k.map(x=>({t:x[0]*1000,o:+x[3],c:+x[4],v:+x[5]})).reverse())).catch(()=>S.errs.add('Coinbase hourly')),
  j('https://www.okx.com/api/v5/market/candles?instId=BTC-USDT&bar=1H&limit=300').then(k=>add('OKX',k.data.map(x=>({t:+x[0],o:+x[1],c:+x[4],v:+x[5]})).reverse())).catch(()=>S.errs.add('OKX hourly'))]);
 const since=Date.now()-7*864e5,sp=[];for(const s of sets)for(const b of s.bars)if(b.t>=since&&b.mult>=4)sp.push({ex:s.ex,...b});
 sp.sort((a,b)=>b.t-a.t);S.spikes=sp;
 const bn=sets.find(s=>s.ex==='Binance');let sell24=null;if(bn){const r=bn.bars.filter(b=>b.t>=Date.now()-864e5);const v=r.reduce((a,b)=>a+b.v,0);sell24=v?r.reduce((a,b)=>a+b.v*b.sell,0)/v*100:null}S.sell24=sell24;
 const d1=sp.filter(b=>b.t>=Date.now()-864e5),red=sp.filter(b=>b.c<b.o).length;
 $('spikekpis').innerHTML=[['Spikes, last 24h',d1.length],['Spikes, last 7 days',`${sp.length} <span>(${red} on down candles)</span>`],['Binance taker sells, 24h',sell24==null?'–':`<span class="${sell24>52?'s':sell24<48?'b':''}">${fmt(sell24,1)}%</span>`],
  ['Biggest spike, 7d',sp.length?(()=>{const b=sp.reduce((a,x)=>x.mult>a.mult?x:a);return`${fmt(b.mult,1)}× <span>${b.ex}, ${new Date(b.t).toLocaleDateString([], {month:'short',day:'numeric'})}</span>`})():'–']].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
 $('spiketbl').innerHTML=sp.length?sp.slice(0,40).map(b=>`<tr><td>${new Date(b.t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric'})}</td><td>${b.ex}</td><td class="num"><b>${fmt(b.mult,1)}×</b></td><td class="num">${fmt(b.v,0)} BTC <span class="mute">${usd(b.v*b.c)}</span></td><td class="num ${b.c<b.o?'s':'b'}">${sgn((b.c/b.o-1)*100,2)}%</td><td class="num ${b.sell>.55?'s':''}">${b.sell==null?'–':fmt(b.sell*100,0)+'%'}</td></tr>`).join(''):'<tr><td colspan="6" class="mute">No 4× hours in the last 7 days.</td></tr>';
}

/* ---------- DEX ---------- */
S.dex=[];
const hl=sock('Hyperliquid trades','dex','wss://api.hyperliquid.xyz/ws',{ping:'{"method":"ping"}',pingMs:50000,open:ws=>COINS.forEach(c=>ws.send(JSON.stringify({method:'subscribe',subscription:{type:'trades',coin:c}}))),
 msg:d=>{if(d.channel!=='trades')return;for(const t of d.data||[]){const u=+t.px*+t.sz;if(u>=25e4){S.dex.unshift({t:t.time,coin:t.coin,side:t.side==='A'?'sell':'buy',px:+t.px,usd:u});dirtyDex=true}}if(S.dex.length>1000)S.dex.length=1000}});
let dirtyDex=true;
function renderDex(){if(!dirtyDex)return;dirtyDex=false;const h=Date.now()-36e5;let b=0,se=0;for(const x of S.dex){if(x.t<h)break;if(x.coin!=='BTC')continue;x.side==='buy'?b+=x.usd:se+=x.usd}S.dexNet=b-se;
 const k=S.llama;$('dexkpis').innerHTML=[['BTC whale buys, 1h',`<span class="b">${usd(b)}</span>`],['BTC whale sells, 1h',`<span class="s">${usd(se)}</span>`],['Spot DEX volume, 24h',k?usd(k.total24h):'–'],['vs yesterday / last week',k?`${sgn(k.change_1d,1)}% / ${sgn(k.change_7d,1)}%`:'–']].map(([a,v])=>`<div class="kpi"><b>${v}</b><span>${a}</span></div>`).join('');
 $('dextape').innerHTML=S.dex.length?S.dex.slice(0,60).map(x=>`<tr><td>${clock(x.t)}</td><td>${x.coin}</td><td class="${x.side==='sell'?'s':'b'}">${x.side==='sell'?'Sell':'Buy'}</td><td class="num">${fmt(x.px,x.px<100?2:0)}</td><td class="num"><b>${usd(x.usd)}</b></td></tr>`).join(''):'<tr><td colspan="5" class="mute">Waiting for a trade of $250K or more.</td></tr>'}
async function loadLlama(){try{const d=await j('https://api.llama.fi/overview/dexs?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true');S.llama=d;
 $('dextbl').innerHTML=(d.protocols||[]).filter(p=>p.total24h&&(!p.category||p.category==='Dexs')).sort((a,b)=>b.total24h-a.total24h).slice(0,10).map(p=>`<tr><td>${esc(p.displayName||p.name)}</td><td class="num">${usd(p.total24h)}</td><td class="num ${p.change_1d<0?'s':'b'}">${p.change_1d==null?'–':sgn(p.change_1d,1)+'%'}</td></tr>`).join('');dirtyDex=true}catch(e){S.errs.add('DefiLlama')}}
setInterval(renderDex,1000);


/* ================= compartments, search, keys ================= */
const WATCH=['overview','technicals','derivatives','flow','onchain','dex','sentiment','playbook','guide'],PANELS=[...WATCH,'play','leaders','free','me'];
const ALIAS={predict:'play','':'play',watch:'overview'};let CUR='play';
const TITLES={play:'Candle Standing · one Bitcoin call a day',free:'Free play · Candle Standing',leaders:'Leaders · Candle Standing',me:'Account · Candle Standing'};
function trackView(sec){try{let v=localStorage.getItem('bspw.vid');if(!v){v=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+Date.now());localStorage.setItem('bspw.vid',v)}
 const day=new Date().toISOString().slice(0,10),k='bspw.tv.'+day,seen=JSON.parse(localStorage.getItem(k)||'[]');if(seen.includes(sec))return;seen.push(sec);localStorage.setItem(k,JSON.stringify(seen));
 for(const x of Object.keys(localStorage))if(x.startsWith('bspw.tv.')&&x!==k)localStorage.removeItem(x);
 const q=new URLSearchParams(location.search),ref=q.get('utm_source')||q.get('ref')&&'invite'||(document.referrer&&!document.referrer.includes(location.host)?new URL(document.referrer).host:null);
 fetch(`${SUPA_URL}/rest/v1/rpc/track_view`,{method:'POST',headers:{apikey:SUPA_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_vid:v,p_section:sec,p_ref:ref}),keepalive:true}).catch(()=>{})}catch(e){}}
function showPanel(name){if(name==='unlock'){setTimeout(openUnlock,0);name='play'}else if(window.closeUnlock)closeUnlock(true);name=ALIAS[name]??name;if(!PANELS.includes(name))name='play';const moved=CUR!==name;CUR=name;if(moved&&!$('main').classList.contains('searching'))scrollTo(0,0);
 for(const p of PANELS){const el=$('p-'+p);if(el)el.hidden=p!==name}
 const mode=WATCH.includes(name)?'watch':name;setTimeout(()=>trackView(name),0);document.body.dataset.mode=mode;document.title=TITLES[name]||'Market · '+name+' · Candle Standing';
 for(const a of document.querySelectorAll('#modes a'))a.setAttribute('aria-current',a.dataset.m===mode?'page':'false');
 for(const a of document.querySelectorAll('#nav a'))a.setAttribute('aria-current',a.getAttribute('href')==='#'+name?'page':'false');
 if(window.placeAcct)window.placeAcct();if(window.ldLoad&&(name==='leaders'||name==='play'))window.ldLoad();
 setTimeout(()=>{drawChart();renderBooks();renderHistory();drawFng()},30)}
window.addEventListener('hashchange',()=>{if(!$('q').value)showPanel(location.hash.slice(1))});
function runSearch(){const q=$('q').value.trim().toLowerCase(),m=$('main');
 if(!q){m.classList.remove('searching');for(const c of document.querySelectorAll('details.card'))c.classList.remove('hidecard');showPanel(location.hash.slice(1));return}
 m.classList.add('searching');for(const p of PANELS)$('p-'+p).hidden=false;
 for(const c of document.querySelectorAll('details.card')){const hit=(c.dataset.k+' '+c.querySelector('summary').textContent+' '+c.textContent.slice(0,4000)).toLowerCase().includes(q);c.classList.toggle('hidecard',!hit);if(hit)c.open=true}}
$('q').addEventListener('input',runSearch);
document.addEventListener('keydown',e=>{const t=e.target.tagName;const typing=t==='INPUT'||t==='TEXTAREA';
 if(e.key==='Escape'){if($('q').value){$('q').value='';runSearch()}if(typing)e.target.blur();return}
 if(typing||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='/'){e.preventDefault();$('q').focus();return}
 if(e.key==='0'){location.hash='play';return}const n=+e.key;if(n>=1&&n<=9){location.hash=WATCH[n-1]}});
const hdrObs=new ResizeObserver(()=>{const h=document.querySelector('header.top');document.documentElement.style.setProperty('--hdr',(getComputedStyle(h).position==='sticky'?h.offsetHeight:0)+'px')});hdrObs.observe(document.querySelector('header.top'));
const chip=(id,html)=>{const el=$('chip-'+id);if(el)el.innerHTML=html};

/* ================= technicals: RSI, MACD, Bollinger, cycle markers ================= */
function rsiOf(cl,n=14){if(cl.length<n+1)return null;let g=0,l=0;for(let i=1;i<=n;i++){const d=cl[i]-cl[i-1];d>0?g+=d:l-=d}g/=n;l/=n;
 for(let i=n+1;i<cl.length;i++){const d=cl[i]-cl[i-1];g=(g*(n-1)+Math.max(d,0))/n;l=(l*(n-1)+Math.max(-d,0))/n}return l===0?100:100-100/(1+g/l)}
function emaArr(a,n){const k=2/(n+1),o=[];let e=a[0];for(let i=0;i<a.length;i++){e=i===0?a[0]:a[i]*k+e*(1-k);o.push(e)}return o}
const smaLast=(a,n)=>a.length<n?null:a.slice(-n).reduce((s,x)=>s+x,0)/n;
const T={};
async function loadWeekly(){try{const k=await j('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1w&limit=1000');C.w=k.map(x=>({t:x[0],c:+x[4]}))}catch(e){C.w=[]}}
function renderTech(){
 if(!C.d.length)return;const cl=C.d.map(x=>x.c),px=cl[cl.length-1];
 T.rsiD=rsiOf(cl);const e12=emaArr(cl,12),e26=emaArr(cl,26),macd=e12.map((v,i)=>v-e26[i]),sig=emaArr(macd,9);
 T.macd=macd[macd.length-1];T.sig=sig[sig.length-1];T.hist=T.macd-T.sig;T.histPrev=macd[macd.length-2]-sig[sig.length-2];
 const m20=smaLast(cl,20),sd=Math.sqrt(cl.slice(-20).reduce((s,x)=>s+(x-m20)**2,0)/20);T.pb=(px-(m20-2*sd))/(4*sd);T.bbLo=m20-2*sd;T.bbHi=m20+2*sd;
 const m200=smaLast(cl,200),m111=smaLast(cl,111),m350=smaLast(cl,350);T.mayer=m200?px/m200:null;T.pi=m111&&m350?m111/(2*m350):null;
 const atr=C.d.slice(-14).reduce((s,x,i,a)=>s+(x.h-x.l),0)/14;T.atrPct=atr/px*100;
 const wc=(C.w||[]).map(x=>x.c);T.w200=smaLast(wc,200);T.w50=smaLast(wc,50);T.w20=smaLast(wc,20);T.w21e=wc.length?emaArr(wc,21).pop():null;T.rsiW=rsiOf(wc);
 const cls=v=>v==null?'':v<30?'b':v>70?'s':'';
 $('momkpis').innerHTML=[
  ['Daily RSI (14)',T.rsiD==null?'–':`<span class="${cls(T.rsiD)}">${fmt(T.rsiD,1)}</span>`,T.rsiD<30?'oversold':T.rsiD>70?'overbought':'neutral'],
  ['Weekly RSI (14)',T.rsiW==null?'–':`<span class="${cls(T.rsiW)}">${fmt(T.rsiW,1)}</span>`,T.rsiW<30?'oversold: rare, near past lows':'above 30'],
  ['MACD vs signal',`<span class="${T.hist>0?'b':'s'}">${T.hist>0?'above':'below'}</span>`,`histogram ${sgn(T.hist,0)} · ${T.hist>T.histPrev?'improving':'worsening'}`],
  ['Bollinger %B (20,2)',`<span class="${T.pb<0?'b':T.pb>1?'s':''}">${fmt(T.pb,2)}</span>`,`band $${fmt(T.bbLo)}–$${fmt(T.bbHi)}`],
  ['Daily range (ATR 14)',`${fmt(T.atrPct,1)}%`,'average high-low swing']
 ].map(([k,v,n])=>`<div class="kpi"><b>${v}</b><span>${k} · ${n}</span></div>`).join('');
 chip('mom',`RSI ${fmt(T.rsiD,0)} · MACD ${T.hist>0?'up':'down'}`);
 const rel=(m)=>m?`${sgn((px/m-1)*100,1)}%`:'–';
 $('cyckpis').innerHTML=[
  ['200-week MA',T.w200?`$${fmt(T.w200)}`:'–',`price ${rel(T.w200)}${T.w200&&px<T.w200?' · below':''}`],
  ['Bull-market band',T.w20?`$${fmt(Math.min(T.w20,T.w21e))}–$${fmt(Math.max(T.w20,T.w21e))}`:'–',`20W SMA / 21W EMA · price ${rel(T.w20)}`],
  ['50-week MA',T.w50?`$${fmt(T.w50)}`:'–',`price ${rel(T.w50)}`],
  ['Mayer Multiple',T.mayer?`<span class="${T.mayer<0.8?'b':T.mayer>2.4?'s':''}">${fmt(T.mayer,2)}</span>`:'–',T.mayer<0.6?'under 0.6: only near major lows':T.mayer<0.8?'under 0.8: historically cheap':'normal range'],
  ['Pi Cycle ratio',T.pi?fmt(T.pi,2):'–','1.0 = past cycle tops · far below = no top risk']
 ].map(([k,v,n])=>`<div class="kpi"><b>${v}</b><span>${k} · ${n}</span></div>`).join('');
 chip('cyc',`Mayer ${fmt(T.mayer,2)} · ${T.w200&&px<T.w200?'below':'above'} 200W`);
 renderRefs();
}
const REF_LEVELS=[
 {n:'Cycle high (Binance)',p:()=>C.hi&&C.hi.p,src:'Binance candles'},
 {n:'Glassnode band top',p:()=>59000,src:'Glassnode, Dec 1, 2026'},
 {n:'Glassnode band bottom: weekly close below = bear case',p:()=>54000,src:'Glassnode, Dec 1, 2026'},
 {n:'Realized price (market cost basis)',p:()=>53700,src:'Glassnode, late Nov 2026'},
 {n:'200-week moving average',p:()=>T.w200,src:'computed live'},
 {n:'Strategy average cost',p:()=>75424,src:'Strategy filing, Nov 29, 2026'},
 {n:'TradingView 0.786 support idea',p:()=>39500,src:'TradingView idea, Dec 6, 2026 ($39K–$40K)'},
 {n:'Cycle low so far',p:()=>C.lo&&C.lo.p,src:'Binance candles'}];
function renderRefs(){const px=curPx();if(!px)return;const rows=REF_LEVELS.map(r=>({...r,v:r.p()})).filter(r=>r.v).sort((a,b)=>b.v-a.v);
 $('reftbl').innerHTML=rows.map(r=>`<tr><td>${esc(r.n)}</td><td class="num">$${fmt(r.v)}</td><td class="num ${r.v>px?'b':'s'}">${sgn((r.v/px-1)*100,1)}%</td><td>${esc(r.src)}</td></tr>`).join('');
 const below=rows.filter(r=>r.v<px)[0],above=rows.filter(r=>r.v>px).pop();chip('ref',`${above?'↑ $'+fmt(above.v):''} ${below?'↓ $'+fmt(below.v):''}`)}
const curPx=()=>S.price||(S.mids&&S.mids.BTC)||(C.d.length?C.d[C.d.length-1].c:null);

/* ================= derivatives: funding, OI, options ================= */
S.fund={};
const setFund=(ex,o)=>{S.fund[ex]=Object.assign(S.fund[ex]||{},o,{t:Date.now()})};
sock('Binance funding','deriv','wss://fstream.binance.com/ws/btcusdt@markPrice@1s',{msg:d=>{if(d.e==='markPriceUpdate')setFund('Binance',{yr:+d.r*3*365*100})}});
sock('Bybit tickers','deriv','wss://stream.bybit.com/v5/public/linear',{ping:'{"op":"ping"}',open:ws=>ws.send(JSON.stringify({op:'subscribe',args:['tickers.BTCUSDT']})),
 msg:d=>{if(d.topic!=='tickers.BTCUSDT'||!d.data)return;const o={};if(d.data.fundingRate!=null)o.yr=+d.data.fundingRate*3*365*100;if(d.data.openInterest!=null)o.oi=+d.data.openInterest;setFund('Bybit',o)}});
async function loadDeriv(){
 const t=async(n,f)=>{try{await f();S.feeds[n]={g:'deriv',st:'ok'}}catch(e){S.feeds[n]={g:'deriv',st:'bad'}}};
 await Promise.all([
  t('OKX',async()=>{const[f,o]=await Promise.all([j('https://www.okx.com/api/v5/public/funding-rate?instId=BTC-USDT-SWAP'),j('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=BTC-USDT-SWAP')]);setFund('OKX',{yr:+f.data[0].fundingRate*3*365*100,oi:+o.data[0].oiCcy})}),
  t('Deribit',async()=>{const[tk,op,dv]=await Promise.all([j('https://www.deribit.com/api/v2/public/ticker?instrument_name=BTC-PERPETUAL'),j('https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=BTC&kind=option'),
    j('https://www.deribit.com/api/v2/public/get_volatility_index_data?currency=BTC&resolution=3600&start_timestamp='+(Date.now()-7*864e5)+'&end_timestamp='+Date.now())]);
   const r=tk.result;setFund('Deribit',{yr:+r.funding_8h*3*365*100,oi:+r.open_interest/(+r.mark_price||1)});
   let P=0,Cc=0,pv=0,cv=0;for(const x of op.result){const put=x.instrument_name.endsWith('-P');put?(P+=x.open_interest,pv+=x.volume||0):(Cc+=x.open_interest,cv+=x.volume||0)}
   const dd=dv.result.data;S.opt={pc:Cc?P/Cc:null,pcv:cv?pv/cv:null,putOi:P,callOi:Cc,dvol:dd.length?dd[dd.length-1][4]:null,dvol24:dd.length>24?dd[dd.length-25][4]:null,dvolMax:Math.max(...dd.map(x=>x[2]))}})]);
 if(S.perp)setFund('Hyperliquid',{yr:S.perp.fundYr,oi:S.perp.oiBtc});
 renderFeeds();renderDeriv();
}
function renderDeriv(){
 const rows=Object.entries(S.fund).filter(([,f])=>Date.now()-f.t<10*60*1000);
 const ys=rows.map(([,f])=>f.yr).filter(v=>v!=null&&!isNaN(v));S.fundAvg=ys.length?ys.reduce((a,b)=>a+b,0)/ys.length:null;
 const oi=rows.reduce((s,[,f])=>s+(f.oi||0),0);S.oiTot=oi;
 $('fundtbl').innerHTML=rows.length?rows.sort((a,b)=>(b[1].oi||0)-(a[1].oi||0)).map(([ex,f])=>`<tr><td>${esc(ex)}</td><td class="num ${f.yr>20?'s':f.yr<0?'b':''}">${f.yr==null?'–':sgn(f.yr,1)+'%'}</td><td class="num">${f.oi?fmt(f.oi,0)+' BTC':'–'}</td><td>${f.yr==null?'':f.yr>20?'longs crowded':f.yr<0?'shorts paying: squeeze fuel':'neutral'}</td></tr>`).join(''):'<tr><td colspan="4" class="mute">Loading…</td></tr>';
 $('fundkpis').innerHTML=[['Average funding / yr',S.fundAvg==null?'–':`<span class="${S.fundAvg>20?'s':S.fundAvg<0?'b':''}">${sgn(S.fundAvg,1)}%</span>`],['Open interest, listed venues',oi?fmt(oi,0)+' BTC':'–'],['Open interest, USD',oi&&curPx()?usd(oi*curPx()):'–']].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
 chip('fund',S.fundAvg==null?'–':`avg ${sgn(S.fundAvg,1)}%/yr`);
 const o=S.opt;if(o){$('optkpis').innerHTML=[['Put/call, open interest',`<span class="${o.pc>1?'w':''}">${fmt(o.pc,2)}</span>`,o.pc>1?'more puts: crash protection bought':'more calls'],['Put/call, volume 24h',fmt(o.pcv,2),'today\'s flow'],
  ['DVOL (implied volatility)',`<span class="${o.dvol>80?'w':''}">${fmt(o.dvol,1)}</span>`,`24h ago ${fmt(o.dvol24,1)} · 7-day high ${fmt(o.dvolMax,1)}`]].map(([k,v,n])=>`<div class="kpi"><b>${v}</b><span>${k} · ${n}</span></div>`).join('');chip('opt',`P/C ${fmt(o.pc,2)} · DVOL ${fmt(o.dvol,0)}`)}
}
setInterval(renderDeriv,5000);

/* ================= Coinbase premium ================= */
async function loadPremium(){try{const[cbt,bn]=await Promise.all([j('https://api.exchange.coinbase.com/products/BTC-USD/ticker'),j('https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT')]);
 const c=+cbt.price,b=+bn.price,p=(c/b-1)*100;S.prem=p;S.premHist=store.get('bspw.prem',[]);S.premHist.push({t:Date.now(),p});S.premHist=S.premHist.filter(x=>x.t>Date.now()-864e5);store.set('bspw.prem',S.premHist);
 const avg=S.premHist.reduce((s,x)=>s+x.p,0)/S.premHist.length;
 $('premkpis').innerHTML=[['Premium now',`<span class="${p<-0.05?'s':p>0.05?'b':''}">${sgn(p,3)}%</span>`],['Coinbase / Binance',`$${fmt(c)} / $${fmt(b)}`],['Average while open (24h)',`${sgn(avg,3)}%`]].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
 chip('prem',`${sgn(p,3)}% ${p<-0.05?'US selling':p>0.05?'US buying':'flat'}`)}catch(e){chip('prem','unavailable')}}

/* ================= miners panel ================= */
async function loadMiners(){
 const[f,mp0,pools,tip,mi]=await Promise.all([jm('/v1/fees/recommended').catch(()=>null),jm('/mempool').catch(()=>null),jm('/v1/mining/pools/1w').catch(()=>null),jm('/blocks/tip/height').catch(()=>null),S.min?null:getMiners().catch(()=>null)]);if(mi&&!S.min)S.min=mi;
 if(f)S.fees=f;if(tip)S.height=Math.max(S.height||0,+tip);
 const m=S.min,ad=m&&m.adj;
 $('minerkpis').innerHTML=[['Hash ribbon (30d / 60d)',m?`<span class="${m.ribbon<1?'s':''}">${fmt(m.ribbon,3)}</span>`:'–',m?(m.ribbon<1?'below 1: miners under strain':'above 1: healthy'):''],
  ['Next difficulty change',m&&m.next!=null?`${sgn(m.next,1)}%`:'–',ad?`in ${fmt(ad.remainingBlocks)} blocks, about ${new Date(ad.estimatedRetargetDate).toLocaleDateString([],{month:'short',day:'numeric'})}`:'negative = mining power leaving'],
  ['Mining power',m&&m.hr?`${fmt(m.hr/1e18,0)} EH/s`:'–','network hashrate'],
  ['Fees, next block',S.fees?`${S.fees.fastestFee} sat/vB`:'–',S.fees?`within an hour ${S.fees.hourFee} · low ${S.fees.economyFee}`:''],
  ['Waiting transactions',mp0?fmt(mp0.count):'–',mp0?`about ${fmt(mp0.vsize/1e6,0)} blocks' worth`:''],
  ['Block height',S.height?fmt(S.height):'–','']].map(([k,v,n])=>`<div class="kpi"><b>${v}</b><span>${k}${n?' · '+n:''}</span></div>`).join('');
 if(pools&&pools.pools){const tot=pools.blockCount||pools.pools.reduce((s,p)=>s+p.blockCount,0),top=pools.pools.slice(0,7),other=tot-top.reduce((s,p)=>s+p.blockCount,0);
  $('pools').innerHTML=[...top.map(p=>[p.name,p.blockCount]),...(other>0?[['Everyone else',other]]:[])].map(([n,c])=>`<div class="pool"><b>${esc(n)}</b><div class="bar" role="img" aria-label="${esc(n)} ${fmt(c/tot*100,1)}%"><i style="width:${(c/tot*100).toFixed(1)}%"></i></div><span class="num">${fmt(c/tot*100,1)}%</span></div>`).join('')+`<p class="mute" style="margin:4px 0 0">${fmt(tot)} blocks in the last 7 days.</p>`}
 else $('pools').innerHTML='<p class="mute">Mining-pool data unavailable right now.</p>';
 if(m)chip('miner',`ribbon ${fmt(m.ribbon,3)}${m.ribbon<1?' · strain':''}`);renderOnchain()}

/* ================= sentiment: F&G history, stables, dominance ================= */
async function loadSentiment(){
 try{const d=await j('https://api.alternative.me/fng/?limit=30');S.fngH=d.data.map(x=>({t:+x.timestamp*1000,v:+x.value})).reverse();chip('fng',`${S.fngH[S.fngH.length-1].v} today`);drawFng()}catch(e){}
 try{const d=await j('https://stablecoins.llama.fi/stablecoins?includePrices=false');let now=0,wk=0,mo=0;for(const a of d.peggedAssets){if(a.pegType!=='peggedUSD')continue;now+=(a.circulating&&a.circulating.peggedUSD)||0;wk+=(a.circulatingPrevWeek&&a.circulatingPrevWeek.peggedUSD)||0;mo+=(a.circulatingPrevMonth&&a.circulatingPrevMonth.peggedUSD)||0}S.stab={now,wk,mo}}catch(e){}
 try{const g=(await j('https://api.coingecko.com/api/v3/global')).data;S.glob={dom:g.market_cap_percentage.btc,mc:g.total_market_cap.usd,ch:g.market_cap_change_percentage_24h_usd}}catch(e){}
 const st=S.stab,gl=S.glob;
 $('stabkpis').innerHTML=[['Stablecoin supply',st?usd(st.now):'–'],['Change, 7 days',st&&st.wk?`<span class="${st.now>st.wk?'b':'s'}">${sgn((st.now/st.wk-1)*100,2)}%</span>`:'–'],['Change, 30 days',st&&st.mo?`<span class="${st.now>st.mo?'b':'s'}">${sgn((st.now/st.mo-1)*100,2)}%</span>`:'–'],
  ['BTC dominance',gl?fmt(gl.dom,1)+'%':'–'],['Total crypto market cap',gl?`${usd(gl.mc)} <span>${sgn(gl.ch,1)}% 24h</span>`:'–']].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
 chip('stab',st&&st.wk?`stables ${sgn((st.now/st.wk-1)*100,1)}% wk`:'–')}
const fsvg=$('fngsvg');
function drawFng(){const h=S.fngH;const W=fsvg.clientWidth,H=fsvg.clientHeight;if(!h||!W)return;const x=i=>10+i*(W-20)/(h.length-1),y=v=>H-18-v/100*(H-28);
 fsvg.innerHTML=`<rect x="0" y="${y(25)}" width="${W}" height="${y(0)-y(25)}" fill="var(--sell)" opacity=".08"/><line x1="0" x2="${W}" y1="${y(50)}" y2="${y(50)}" stroke="currentColor" opacity=".15"/>
 <polyline points="${h.map((p,i)=>x(i).toFixed(1)+','+y(p.v).toFixed(1)).join(' ')}" fill="none" stroke="#FF8501" stroke-width="2.5"/><circle cx="${x(h.length-1)}" cy="${y(h[h.length-1].v)}" r="4" fill="#2f9e64"/>
 <text x="${W-6}" y="${y(h[h.length-1].v)-8}" text-anchor="end" font-size="12" fill="currentColor">${h[h.length-1].v}</text><text x="6" y="${H-4}" font-size="11" fill="currentColor" opacity=".7">30 days ago</text><text x="${W-6}" y="${H-4}" text-anchor="end" font-size="11" fill="currentColor" opacity=".7">today</text>`}
const fngObs=new ResizeObserver(drawFng);fngObs.observe(fsvg);

/* ================= playbook ================= */
const PLAN_EX={start:Date.UTC(2026,11,6),total:5000,now:{amt:1000,ref:44000},dca:{each:125,weeks:12},ladder:[{p:38000,amt:800},{p:32000,amt:850},{p:26000,amt:850}],reclaim:60000};
let PLAN=store.get('bspw.plan',null)||JSON.parse(JSON.stringify(PLAN_EX));
function planForm(){const P=PLAN,d=new Date(P.start).toISOString().slice(0,10),f=(n,l,v,st)=>`<label>${l}<input name="${n}" type="number" inputmode="decimal" min="0" step="${st||1}" value="${v}"></label>`;
 $('planedit').innerHTML=`<p class="mute" style="margin-top:0">${store.get('bspw.plan',null)?'Your plan, saved in this browser only.':'These are example numbers, not advice. Change them to your own; they save in this browser only and nobody else sees them.'}</p>
 <form id="planf" class="adm"><label>Start date<input name="start" type="date" value="${d}"></label>${f('total','Total budget ($)',P.total)}${f('nowamt','Buy now ($)',P.now.amt)}${f('nowref','Buy-now price ($)',P.now.ref)}${f('each','Weekly buy ($)',P.dca.each)}${f('weeks','Weeks',P.dca.weeks)}
 ${P.ladder.map((l,i)=>f('lp'+i,`Limit ${i+1} price ($)`,l.p)+f('la'+i,`Limit ${i+1} amount ($)`,l.amt)).join('')}${f('reclaim','Weekly close to restart ($)',P.reclaim)}
 <div class="actions" style="grid-column:1/-1"><button class="pri" type="submit">Save my plan</button><button type="button" id="planreset">Reset to example</button></div></form>`;
 $('planf').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target)),n=k=>Math.max(0,+v[k]||0);
  PLAN={start:Date.parse(v.start+'T00:00:00Z')||PLAN_EX.start,total:n('total'),now:{amt:n('nowamt'),ref:n('nowref')},dca:{each:n('each'),weeks:Math.round(n('weeks'))},ladder:[0,1,2].map(i=>({p:n('lp'+i),amt:n('la'+i)})).filter(l=>l.p>0&&l.amt>0),reclaim:n('reclaim')};
  store.set('bspw.plan',PLAN);planForm();renderPlan()};
 $('planreset').onclick=()=>{try{localStorage.removeItem('bspw.plan')}catch(e){}PLAN=JSON.parse(JSON.stringify(PLAN_EX));planForm();renderPlan()}}
function renderPlan(){
 const px=curPx();if(!px||!C.d.length)return;const since=C.d.filter(x=>x.t>=PLAN.start-864e5),low=Math.min(...since.map(x=>x.l),px);
 const weeks=Math.min(PLAN.dca.weeks,Math.floor((Date.now()-PLAN.start)/(7*864e5))+1),dcaDone=weeks*PLAN.dca.each;
 const weeklyCloseAbove=(C.w||[]).filter(w=>w.t+7*864e5>PLAN.start&&w.t+7*864e5<=Date.now()).some(w=>w.c>PLAN.reclaim);
 const rows=[[`Buy now`,PLAN.now.amt,`Market buy around $${fmt(PLAN.now.ref)}`,`Done on ${new Date(PLAN.start).toLocaleDateString([],{month:'short',day:'numeric',timeZone:'UTC'})} (if you placed it)`],
  [`Weekly buy`,PLAN.dca.each*PLAN.dca.weeks,`$${PLAN.dca.each} every week for ${PLAN.dca.weeks} weeks`,`Week ${weeks} of ${PLAN.dca.weeks} · $${fmt(dcaDone)} in`],
  ...PLAN.ladder.map(l=>[`Limit $${fmt(l.p)}`,l.amt,`Rests at $${fmt(l.p)}`,low<=l.p?'<span class="b">Price reached it: filled if placed</span>':`Waiting · ${fmt((px/l.p-1)*100,1)}% above`]),
  ['Unused cash rule','–',`If ladder unfilled and a week closes above $${fmt(PLAN.reclaim)}, spread the rest over 8 weeks`,weeklyCloseAbove?'<span class="w">Triggered</span>':'Not triggered']];
 $('plantbl').innerHTML=rows.map(r=>`<tr><td><b>${r[0]}</b></td><td class="num">${r[1]==='–'?'–':'$'+fmt(r[1])}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('');
 const filled=PLAN.ladder.filter(l=>low<=l.p).reduce((s,l)=>s+l.amt,0),deployed=PLAN.now.amt+dcaDone+filled;
 $('plankpis').innerHTML=[['Deployed (if placed)',`$${fmt(deployed)}`],['Cash left',`$${fmt(PLAN.total-deployed)}`],['Lowest price since start',`$${fmt(low)}`],['Next ladder order',(()=>{const n=PLAN.ladder.find(l=>low>l.p);return n?`$${fmt(n.p)} <span>${fmt((px/n.p-1)*100,1)}% away</span>`:'all reached'})()]].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
 chip('plan',`${store.get('bspw.plan',null)?'':'example · '}$${fmt(deployed)} of $${fmt(PLAN.total)} deployed`);
 if(store.get('bspw.plan',null))for(const l of PLAN.ladder)if(low<=l.p)addAlert('plan'+l.p,`Price reached your $${fmt(l.p)} limit order level.`,'b',true);
}
function checks(){
 const px=curPx(),o=S.opt||{},fng=S.fng?S.fng.v:(S.fngH?S.fngH[S.fngH.length-1].v:null),st=S.stab;
 const B=[
  ['Fear & Greed at 10 or below',fng==null?null:fng<=10,fng],
  ['Price below realized price ($53.7K, Glassnode)',px?px<53700:null,px?'$'+fmt(px):null],
  ['Record realized losses (Glassnode, Dec 4–5: $9B in two days)',true,'from research'],
  ['Miners capitulating (hash ribbon under 1)',S.min?S.min.ribbon<1:null,S.min?fmt(S.min.ribbon,3):null],
  ['Weekly RSI at 30 or below',T.rsiW==null?null:T.rsiW<=30,T.rsiW==null?null:fmt(T.rsiW,1)],
  ['Mayer Multiple at 0.6 or below',T.mayer==null?null:T.mayer<=0.6,T.mayer==null?null:fmt(T.mayer,2)],
  ['Price below the 200-week MA',T.w200&&px?px<T.w200:null,T.w200?'$'+fmt(T.w200):null],
  ['Average funding negative (shorts paying)',S.fundAvg==null?null:S.fundAvg<0,S.fundAvg==null?null:sgn(S.fundAvg,1)+'%'],
  ['Implied volatility panic (DVOL 80+ this week)',o.dvolMax==null?null:o.dvolMax>=80,o.dvolMax==null?null:fmt(o.dvolMax,0)],
  ['Options put/call above 1',o.pc==null?null:o.pc>1,o.pc==null?null:fmt(o.pc,2)]];
 const lastW=(C.w||[]).slice(-2,-1)[0],lastD=C.d.length?C.d[C.d.length-2]:null;
 const K=[
  ['Weekly close above $54K and price holding it (Glassnode band)',lastW&&px?(lastW.c>54000&&px>54000):null,lastW?`last weekly close $${fmt(lastW.c)} · now $${fmt(px)}`:null],
  ['Daily close above the 50-day MA',lastD&&lastD.m50?lastD.c>lastD.m50:null,lastD&&lastD.m50?'$'+fmt(lastD.m50):null],
  ['Hash ribbon back above 1',S.min?S.min.ribbon>=1:null,S.min?fmt(S.min.ribbon,3):null],
  ['MACD above its signal line',T.hist==null?null:T.hist>0,T.hist==null?null:sgn(T.hist,0)],
  ['Binance buyers ahead over 24h (taker sells under 48%)',S.sell24==null?null:S.sell24<48,S.sell24==null?null:fmt(S.sell24,1)+'% sells'],
  ['Coinbase premium positive (US buying)',S.prem==null?null:S.prem>0,S.prem==null?null:sgn(S.prem,3)+'%'],
  ['Stablecoin supply growing week over week',st&&st.wk?st.now>st.wk:null,st&&st.wk?sgn((st.now/st.wk-1)*100,2)+'%':null],
  ['Tracked exchange wallets net outflow over 7 days',S.exT7==null?null:S.exT7<0,S.exT7==null?null:sgn(S.exT7,0)+' BTC']];
 const draw=(list,el,ch,lab)=>{const yes=list.filter(x=>x[1]===true).length,known=list.filter(x=>x[1]!=null).length;
  $(el).innerHTML=list.map(([t,ok,v])=>`<div class="check"><span class="mk ${ok?'b':ok===false?'mute':''}">${ok?'✓':ok===false?'–':'…'}</span><span>${esc(t)}</span><span class="v">${v==null?'':esc(v)}</span></div>`).join('');
  chip(ch,`${yes} of ${list.length}${known<list.length?' (loading)':''}`);return yes};
 S.bottomN=draw(B,'bottomlist','bottom');S.confN=draw(K,'conflist','conf');
}

/* ================= alerts ================= */
S.alerts=store.get('bspw.alerts',[]);let notifOn=store.get('bspw.notif',false);
function addAlert(key,text,cls,quiet){const hourKey=key+'|'+new Date().toISOString().slice(0,13);if(S.alerts.some(a=>a.k===hourKey||(quiet&&a.k.startsWith(key+'|'))))return;
 S.alerts.unshift({k:hourKey,t:Date.now(),text,cls});S.alerts=S.alerts.slice(0,200);store.set('bspw.alerts',S.alerts);renderAlerts();
 if(notifOn&&'Notification'in window&&Notification.permission==='granted'){try{new Notification('BTC watch',{body:text})}catch(e){}}}
function renderAlerts(){const day=S.alerts.filter(a=>a.t>Date.now()-864e5);chip('alerts',`${day.length} today`);
 $('alerts').innerHTML=S.alerts.length?S.alerts.slice(0,40).map(a=>`<div class="alert"><span class="mute">${new Date(a.t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</span><span class="${a.cls||''}">${esc(a.text)}</span></div>`).join(''):'<p class="mute">No alerts yet.</p>'}
let lastPx=null;
function scanAlerts(){
 const m5=liqStats('BTC',3e5);if(m5.L>5e6)addAlert('casc',`Liquidation cascade: ${usd(m5.L)} of BTC longs force-sold in 5 minutes.`,'s');
 const big=S.liqs.find(x=>x.t>Date.now()-6e4&&x.usd>=1e6);if(big)addAlert('bigliq'+big.t,`${usd(big.usd)} ${big.coin} ${big.side} liquidated on ${big.ex}.`,big.side==='long'?'s':'b');
 for(const e of S.ledger.filter(e=>e.t>Date.now()-36e5&&Math.abs(e.d)>=1000&&!e.int)){const t=typeOf(e.a),l=labelOf(e.a);addAlert('led'+e.a+e.t,`${l?l.l:short(e.a)} ${e.d<0?'sent':'received'} ${fmt(Math.abs(e.d),0)} BTC${t==='government'?' (government wallet)':''}.`,t==='government'||t==='dormant'?'s':'')}
 for(const b of (S.spikes||[]).filter(b=>b.t>Date.now()-2*36e5&&b.mult>=8))addAlert('spk'+b.ex+b.t,`${b.ex} volume spike ${fmt(b.mult,1)}× normal, price ${sgn((b.c/b.o-1)*100,2)}%.`,b.c<b.o?'s':'b');
 const hw=S.dex.find(x=>x.t>Date.now()-6e4&&x.usd>=5e6);if(hw)addAlert('hl'+hw.t,`Hyperliquid whale ${hw.side}: ${usd(hw.usd)} ${hw.coin}.`,hw.side==='sell'?'s':'b');
 if(S.fundAvg!=null&&S.fundAvg<0)addAlert('fneg','Average funding turned negative: shorts are paying longs.','b',true);
 const px=curPx();if(px&&lastPx){const lv=[...REF_LEVELS.map(r=>({n:r.n,v:r.p()})),...(C.fibs||[]).map(f=>({n:'Fib '+f.n,v:f.p}))].filter(x=>x.v);
  for(const l of lv){if(lastPx<l.v&&px>=l.v)addAlert('up'+l.n,`Price crossed above ${l.n} ($${fmt(l.v)}).`,'b');if(lastPx>l.v&&px<=l.v)addAlert('dn'+l.n,`Price fell below ${l.n} ($${fmt(l.v)}).`,'s')}}
 if(px)lastPx=px;
}
$('notif').addEventListener('click',async()=>{if(!notifOn&&'Notification'in window&&Notification.permission!=='granted'){try{await Notification.requestPermission()}catch(e){}}
 notifOn=!notifOn&&('Notification'in window)&&Notification.permission==='granted';store.set('bspw.notif',notifOn);paintNotif()});
function paintNotif(){$('notif').textContent='Alerts: '+(notifOn?'on':'off');$('notif').setAttribute('aria-pressed',notifOn)}
paintNotif();

/* ================= overview + header ================= */
function renderCoinStrip(){const c=S.coin,t=S.tick[c],p=coinPx(c),lq=liqStats(c,36e5),G=c==='BTC'?C:CC[c],last=G&&G.d&&G.d.length?G.d[G.d.length-1]:null,f2=v=>v==null?'–':'$'+fmt(v,v<100?2:0);
 $('coinkpis').innerHTML=[[`${c} price`,p?f2(p):'–','#technicals'],['24h change',t?`<span class="${t.ch>=0?'b':'s'}">${sgn(t.ch,2)}%</span>`:'–','#technicals'],['24h range',t?`${f2(t.lo)} – ${f2(t.hi)}`:'–','#technicals'],
  ['vs 200-day',last&&last.m200?`<span class="${last.c>=last.m200?'b':'s'}">${sgn((last.c/last.m200-1)*100,1)}%</span>`:'–','#technicals'],[`${c} longs liquidated 1h`,`<span class="s">${usd(lq.L)}</span>`,'#derivatives'],[`${c} shorts liquidated 1h`,`<span class="b">${usd(lq.Sh)}</span>`,'#derivatives'],
  ['Order-book tilt at 2%',S.imb&&S.imb[c]!=null?`<span class="${S.imb[c]>=0?'b':'s'}">${sgn(S.imb[c],0)}%</span>`:'–','#flow'],['24h volume',t?usd(t.vol):'–','#flow']
 ].map(([k,v,h])=>`<a class="kpi" href="${h}" style="color:inherit;text-decoration:none"><b>${v}</b><span>${k} →</span></a>`).join('');
 chip('coin',`${c} ${p?f2(p):''}${t?` · ${sgn(t.ch,1)}%`:''}`)}
function renderOverview(){const px=curPx(),h=liqStats('BTC',36e5);
 const cp=coinPx(S.coin);$('hdrprice').textContent=cp?`${S.coin==='BTC'?'':S.coin+' '}$${fmt(cp,cp<100?2:0)}`:'–';
 renderCoinStrip();$('hdrscore').textContent=S.score==null?'Sell pressure –':`Sell pressure ${S.score}/100`;{const v=$('verdict').textContent;$('sp-now').textContent=S.score==null?'Still loading.':`Right now: ${S.score} of 100. ${v}.`}chip('score',S.score==null?'–':S.score+' · '+$('verdict').textContent.split(':')[0]);
 $('ovkpis').innerHTML=[
  ['BTC price',px?'$'+fmt(px):'–','#technicals'],['Bottom signals',S.bottomN==null?'–':`${S.bottomN} of 10`,'#playbook'],['Trend confirmations',S.confN==null?'–':`${S.confN} of 8`,'#playbook'],
  ['Longs liquidated, 1h',`<span class="s">${usd(h.L)}</span>`,'#derivatives'],['Avg funding / yr',S.fundAvg==null?'–':sgn(S.fundAvg,1)+'%','#derivatives'],
  ['Binance taker sells 24h',S.sell24==null?'–':fmt(S.sell24,1)+'%','#flow'],['Coinbase premium',S.prem==null?'–':sgn(S.prem,3)+'%','#flow'],
  S.cm&&S.cm.net1!=null?['Exchanges net, latest day',sgn(S.cm.net1,0)+' BTC','#onchain']:['Exchange net 24h',S.exNet==null?'–':sgn(S.exNet,0)+' BTC','#onchain'],['Fear & Greed',S.fng?S.fng.v:'–','#sentiment']
 ].map(([k,v,href])=>`<a class="kpi" href="${href}" style="color:inherit;text-decoration:none"><b>${v}</b><span>${k} →</span></a>`).join('');
 const lq=liqStats(S.coin,36e5);chip('liq',`${S.coin} longs ${usd(lq.L)} · shorts ${usd(lq.Sh)} 1h`);
 if(S.imb&&S.imb[S.coin]!=null)chip('book',`${S.coin} ${sgn(S.imb[S.coin],0)}% at 2%`);
 if(S.spikes)chip('spike',`${S.spikes.filter(b=>b.t>=Date.now()-864e5).length} in 24h · sells ${fmt(S.sell24,0)}%`);
 if(S.exNet!=null)chip('ex',`net ${sgn(S.exNet,0)} BTC 24h`);
 const d=S.dex.filter(x=>x.t>Date.now()-36e5&&x.coin==='BTC');chip('dex',`${d.length} BTC whale trades 1h`);
 for(const c of document.querySelectorAll('[data-ctx]'))c.dataset.coin=S.coin;
}
setInterval(()=>{renderOverview();checks();renderPlan();scanAlerts();renderRefs()},3000);planForm();
$('notes').value=store.get('bspw.notes','');$('notes').addEventListener('input',()=>store.set('bspw.notes',$('notes').value));


/* ================= Predict: play-money up/down game on Supabase ================= */
/* Cloudflare Turnstile bot check on sign-up, login and reset. Empty = off. Turn on in Supabase (Auth > Attack Protection) only after this key is set. */
const TURNSTILE_KEY='0x4AAAAAAGjOK9Q3xkefETVo';
const SUPA_URL='https://yiewqmuxypuwskzsdkaj.supabase.co',SUPA_KEY='sb_publishable_l6KUiqpasar2nXNHt9U5Vg_PFWytTxY';/* filled in after Supabase setup (see SETUP.md); both are safe to publish */
/* social sign-in: add a provider here only after it's switched on in Supabase (Authentication → Sign In / Providers) */
const PM_OAUTH=[];
const OAUTH_NAMES={github:'GitHub',google:'Google',discord:'Discord',x:'X'};
const PM={sb:null,me:null,prof:null,assets:[],crowd:{},mine:[],lb:[],sym:null,dir:'up',stake:100,mins:60,msg:'',msgCls:'',amsg:'',amsgCls:'',mode:'login',acctKey:'',busy:false};
const pmE=e=>{const m=(e&&(e.message||e.error_description||e.msg))||String(e);return/captcha/i.test(m)&&/no captcha_token|timeout-or-duplicate|invalid-input-response/i.test(m)?'The human check expired. Tick “Verify you are human” again, then retry.':/captcha/i.test(m)?'Sign-in is briefly unavailable while we fix a setting. Please try again in a few minutes.':m};
const pmSay=(m,c)=>{PM.msg=m;PM.msgCls=c||'';const el=$('pm-msg');if(el){el.textContent=m;el.className=c||''}};
const pmASay=(m,c)=>{PM.amsg=m;PM.amsgCls=c||'';const el=$('pm-amsg');if(el){el.textContent=m;el.className=c||''}};
const amsgHtml=()=>`<p id="pm-amsg" class="${PM.amsgCls}">${esc(PM.amsg)}</p>`;
let capWidget=null;
function captcha(){if(!TURNSTILE_KEY||!$('pm-captcha'))return;const draw=()=>{try{const el=$('pm-captcha');if(capWidget!=null&&el&&el.childElementCount){turnstile.reset(capWidget);return}if(capWidget!=null){try{turnstile.remove(capWidget)}catch(x){}capWidget=null}const w=turnstile.render('#pm-captcha',{sitekey:TURNSTILE_KEY,theme:'dark'});if(w!=null)capWidget=w}catch(e){}};
 if(window.turnstile)draw();else if(!document.getElementById('ts-js')){const sc=document.createElement('script');sc.id='ts-js';sc.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';sc.onload=draw;document.head.appendChild(sc)}else setTimeout(captcha,400)}
const capTok=()=>TURNSTILE_KEY&&window.turnstile&&capWidget!=null?turnstile.getResponse(capWidget)||undefined:undefined;
async function pmInit(){
 if(!SUPA_URL||!SUPA_KEY){const n=$('pm-setup');n.hidden=false;n.innerHTML='<b>Not connected yet.</b> The game needs its database before anyone can sign up. The owner follows <a href="https://github.com/Jclarksa00/btc-sell-pressure-watch/blob/main/SETUP.md">SETUP.md</a> once.';renderPm();return}
 if(!window.supabase){const n=$('pm-setup');n.hidden=false;n.textContent='The login library did not load. Check your connection and reload.';return}
 const authHash=new URLSearchParams(location.hash.slice(1));
 if(authHash.get('error_description')){PM.mode=/expired|invalid/i.test(authHash.get('error_description'))?'reset':'login';setTimeout(()=>{pmASay(/expired|invalid/i.test(authHash.get('error_description'))?'That email link has expired or was already used. Enter your email to get a new one.':authHash.get('error_description'),'s');PM.acctKey='';renderPmAcct();location.hash='me'},0)}
 PM.sb=window.supabase.createClient(SUPA_URL,SUPA_KEY);
 const {data}=await PM.sb.auth.getSession();PM.me=data.session?data.session.user:null;
 PM.sb.auth.onAuthStateChange((ev,s)=>{PM.me=s?s.user:null;if(ev==='PASSWORD_RECOVERY'){PM.mode='newpass';PM.acctKey='';location.hash='me';setTimeout(()=>{const c=$('acctcard');if(c){c.open=true;c.scrollIntoView({block:'start'})}},300)}if(ev==='SIGNED_IN')pmDaily();pmLoad()});
 if(PM.me)pmDaily();pmLoad();loadAds();setInterval(pmLoad,30000);setInterval(loadAds,5*60*1000);
}
async function pmDaily(){if(!PM.sb||!PM.me)return;const {data,error}=await PM.sb.rpc('claim_daily');
 if(!error&&data&&data.claimed){pmASay(`Daily login bonus: +${data.reward} tokens (day ${data.streak} of your streak).`,'b');addAlert('daily',`Daily login bonus: +${data.reward} tokens.`,'b')}pmLoad()}
async function pmLoad(){const sb=PM.sb;if(!sb)return;
 try{const[as,ps,cr,lb]=await Promise.all([sb.from('assets').select('symbol,name,rank').eq('active',true).order('rank'),sb.from('prices').select('symbol,price,change_24h,updated_at'),sb.rpc('get_crowd'),
   sb.from('profiles').select('username,tokens,wins,losses').order('tokens',{ascending:false}).limit(25)]);
  const pm=Object.fromEntries((ps.data||[]).map(p=>[p.symbol,p]));PM.prices=pm;
  PM.assets=(as.data||[]).map(a=>({...a,...pm[a.symbol]})).filter(a=>a.price);
  PM.crowd=Object.fromEntries((cr.data||[]).map(x=>[x.symbol,x]));PM.lb=lb.data||[];
  if(!PM.sym||!PM.assets.some(a=>a.symbol===PM.sym))PM.sym=PM.assets[0]?PM.assets[0].symbol:null;
  if(PM.me){const[p,m]=await Promise.all([sb.from('profiles').select('*').eq('id',PM.me.id).maybeSingle(),sb.from('predictions').select('*').order('created_at',{ascending:false}).limit(80)]);PM.prof=p.data;PM.mine=m.data||[];if(PM.admin==null){const ad=await sb.rpc('is_admin');PM.admin=!!ad.data}if(PM.admin)pmAdmin()}
  else{PM.prof=null;PM.mine=[];PM.admin=null;$('pm-admincard').hidden=true}
 }catch(e){pmSay('Could not reach the game server: '+pmE(e),'s')}
 renderPm();pmContest();lcLoad();if(!ITEMS.list.length)await loadItems();loadMyItems();
 if(PM.me){try{if(localStorage.getItem('cs.unlock.back')){localStorage.removeItem('cs.unlock.back');if(location.hash==='#unlock')setTimeout(openUnlock,0);else location.hash='unlock'}}catch(e){}let r=null;try{r=localStorage.getItem('lc.ref')}catch(e){}if(r){PM.sb.rpc('set_referrer',{p_username:r}).then(()=>{try{localStorage.removeItem('lc.ref')}catch(e){}})}}
}
const pmFmtP=p=>p==null?'–':'$'+fmt(p,p<1?4:p<100?2:0);
function renderPm(){renderPmAcct();renderPmAssets();renderPmForm();renderPmMine();renderPmLb()}
function renderPmAcct(){
 const key=PM.me?'in'+(PM.prof?PM.prof.tokens+'|'+PM.prof.last_daily:''):'out'+PM.mode+(PM.sb?'':'x');
 const box=$('pm-acct');if(key===PM.acctKey&&box.contains(document.activeElement))return;PM.acctKey=key;
 if(!PM.sb){box.innerHTML='<p class="mute">Accounts open once the game is connected.</p>';chip('acct','not connected');return}
 if(PM.me&&PM.mode!=='newpass'){const p=PM.prof;
  const today=new Date().toISOString().slice(0,10),claimed=p&&p.last_daily===today;
  box.innerHTML=`<div class="kpis"><div class="kpi"><b>${p?esc(p.username):'…'}</b><span>${esc(PM.me.email||'')}</span></div><div class="kpi"><b>${p?fmt(p.tokens):'…'}</b><span>tokens</span></div>
   <div class="kpi"><b>${p?p.streak:0} day${p&&p.streak===1?'':'s'}</b><span>login streak</span></div><div class="kpi"><b>${p?`${p.wins}–${p.losses}`:'–'}</b><span>wins–losses</span></div></div>
   <div class="actions"><button data-act="daily" ${claimed?'disabled':''}>${claimed?'Daily bonus claimed · back tomorrow (UTC)':'Claim daily bonus'}</button><button data-act="logout">Log out</button></div>${amsgHtml()}
   <details style="margin-top:14px"><summary class="mute" style="cursor:pointer">Delete my account</summary><p class="mute">This permanently deletes your login, tokens and every call. It can't be undone. Type DELETE to confirm.</p><div class="actions"><input id="pm-del" autocomplete="off" aria-label="Type DELETE to confirm" style="width:10em"><button data-act="delete">Delete account</button></div></details>`;
  chip('acct',p?`${esc(p.username)} · ${fmt(p.tokens)} tokens`:'…');return}
 const m=PM.mode,title={login:'Log in',signup:'Create account',reset:'Reset password',newpass:'Set a new password'}[m];
 const social=PM_OAUTH.length&&(m==='login'||m==='signup')?`<div class="actions" style="margin-bottom:6px">${PM_OAUTH.map(p=>`<button data-act="oauth" data-v="${p}">Continue with ${OAUTH_NAMES[p]||p}</button>`).join('')}</div><p class="mute" style="font-size:13px;margin:0 0 12px">By continuing with ${PM_OAUTH.length>1?'one of these platforms':OAUTH_NAMES[PM_OAUTH[0]]}, you confirm you're 18 or older and agree to the <a href="terms.html">Terms</a> and <a href="privacy.html">Privacy Policy</a>. Or use email:</p>`:'';
 box.innerHTML=social+`<form id="pm-auth" class="authf">
  ${m==='signup'?'<label>Username<input name="username" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_]+" autocomplete="username" title="3–20 letters, numbers or _"></label>':''}
  ${m!=='newpass'?'<label>Email<input name="email" type="email" required autocomplete="email"></label>':''}
  ${m==='signup'?'<label style="display:flex;gap:8px;align-items:flex-start;font-weight:400"><input name="agree" type="checkbox" required style="min-height:0;width:20px;height:20px;margin-top:2px"><span style="font-weight:400">I am 18 or older and agree to the <a href="terms.html" target="_blank">Terms</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>.</span></label>':''}
  ${m!=='reset'?`<label>${m==='newpass'?'New password':'Password'}<input name="password" type="password" required minlength="8" autocomplete="${m==='login'?'current-password':'new-password'}" ${m==='login'?'':'pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}" title="At least 8 characters, with letters and numbers"'}>${m==='login'?'':'<small class="mute" style="font-weight:400">At least 8 characters, with letters and numbers.</small>'}</label>`:''}
  ${TURNSTILE_KEY&&m!=='newpass'?'<div id="pm-captcha" style="min-height:65px"></div>':''}
  <button class="pri" type="submit">${title}</button></form>
  <div class="actions" style="margin-top:8px">${m!=='login'?'<button data-act="mode" data-v="login">I have an account</button>':''}${m!=='signup'?'<button data-act="mode" data-v="signup">Create account</button>':''}${m==='login'?'<button data-act="mode" data-v="reset">Forgot password</button>':''}</div>
  ${amsgHtml()}<p class="mute">${m==='signup'?'New accounts get 1,000 tokens, plus a daily bonus every day you log in. You confirm your email first.':'Log in to make calls and collect your daily bonus.'}</p>`;
 chip('acct',m==='newpass'?'set new password':'logged out');captcha();
}
function renderPmAssets(){const g=$('pm-assets');
 if(!PM.assets.length){g.innerHTML=`<p class="mute">${PM.sb?'Waiting for prices from the server…':'Prices appear once the game is connected.'}</p>`;chip('pm','–');return}
 g.innerHTML=PM.assets.map(a=>{const c=PM.crowd[a.symbol],tot=c?(+c.up_stake)+(+c.down_stake):0,up=tot?Math.round(+c.up_stake/tot*100):null;
  return`<button class="asset" data-act="asset" data-sym="${esc(a.symbol)}" aria-pressed="${a.symbol===PM.sym}"><span class="sym">${esc(a.symbol)}</span><span class="nm">${esc(a.name)}</span><span class="px">${pmFmtP(+a.price)}</span>
   <span class="${a.change_24h<0?'s':'b'}" style="font-size:13px">${sgn(+a.change_24h,2)}% 24h</span><span class="crowd"><i style="width:${up==null?50:up}%"></i></span><span class="mute" style="font-size:12px">${up==null?'no open calls':`crowd ${up}% up`}</span></button>`}).join('');
 const s=PM.assets.find(a=>a.symbol===PM.sym);chip('pm',s?`${s.symbol} ${pmFmtP(+s.price)}`:'–');
}
function renderPmForm(){const f=$('pm-form'),a=PM.assets.find(x=>x.symbol===PM.sym);
 if(!a){f.innerHTML='';return}const t=PM.prof?PM.prof.tokens:0;
 f.innerHTML=`<h3>${esc(a.name)} (${esc(a.symbol)}) at ${pmFmtP(+a.price)}</h3>
  <div class="actions" role="group" aria-label="Direction"><button class="dirb up" data-act="dir" data-v="up" aria-pressed="${PM.dir==='up'}">▲ Up</button><button class="dirb dn" data-act="dir" data-v="down" aria-pressed="${PM.dir==='down'}">▼ Down</button>
   <span style="width:12px"></span><button data-act="mins" data-v="60" aria-pressed="${PM.mins===60}">1 hour</button><button data-act="mins" data-v="1440" aria-pressed="${PM.mins===1440}">24 hours</button></div>
  <div class="actions" style="margin-top:10px"><label style="display:flex;gap:8px;align-items:center">Stake <input id="pm-stake" type="number" min="10" max="1000" step="10" value="${PM.stake}" style="width:9em" inputmode="numeric"></label>
   ${[10,50,100,500].map(v=>`<button data-act="stake" data-v="${v}">${v}</button>`).join('')}<button data-act="stake" data-v="half">½</button><button data-act="stake" data-v="max">Max</button></div>
  <p id="pm-preview" style="margin:10px 0">${pmPreview()}</p>
  <div class="actions"><button class="pri" data-act="place" ${!PM.me||PM.busy?'disabled':''}>${PM.me?`Call ${PM.dir==='up'?'up':'down'} on ${esc(a.symbol)}`:'Log in to make a call'}</button><span id="pm-msg" class="${PM.msgCls}">${esc(PM.msg)}</span></div>
  ${PM.me?`<p class="mute">Balance ${fmt(t)} tokens. The entry price is locked by the server when you place the call.</p>`:''}`;
 const st=$('pm-stake');st.addEventListener('input',()=>{PM.stake=Math.max(0,Math.floor(+st.value||0));$('pm-preview').innerHTML=pmPreview()});
}
const pmPreview=()=>`Right call pays <b>${fmt(Math.floor(PM.stake*1.9))}</b> tokens (stake ${fmt(PM.stake)} × 1.9). Settles in ${PM.mins===60?'1 hour':'24 hours'}.`;
function pmOutcomeNow(r){const p=PM.prices&&PM.prices[r.symbol];if(!p)return null;const d=(+p.price/+r.entry_price-1);if(Math.abs(d)<0.0001)return'flat';return(r.direction==='up')===(d>0)?'winning':'losing'}
function renderPmMine(){
 const open=PM.mine.filter(r=>r.status==='open'),done=PM.mine.filter(r=>r.status!=='open');
 chip('mine',PM.me?`${open.length} open`:'log in');
 const left=r=>{const s=Math.max(0,(new Date(r.resolve_at)-Date.now())/1000);return s<=0?'settling…':s>=3600?`${Math.floor(s/3600)}h ${Math.floor(s%3600/60)}m`:`${Math.floor(s/60)}m ${Math.floor(s%60)}s`};
 $('pm-open').innerHTML=open.length?open.map(r=>{const o=pmOutcomeNow(r),p=PM.prices&&PM.prices[r.symbol];return`<tr><td><b>${esc(r.symbol)}</b> <span class="${r.direction==='up'?'b':'s'}">${r.direction==='up'?'▲ up':'▼ down'}</span></td><td class="num">${fmt(r.stake)}</td><td class="num">${pmFmtP(+r.entry_price)}</td><td class="num">${p?pmFmtP(+p.price):'–'}</td><td class="${o==='winning'?'b':o==='losing'?'s':''}">${o||'–'}</td><td class="num">${left(r)}</td></tr>`}).join(''):`<tr><td colspan="6" class="mute">${PM.me?'No open calls.':'Log in to see your calls.'}</td></tr>`;
 const lab={won:'Won',lost:'Lost',push:'Refund (flat)',void:'Refund (no price)'};
 $('pm-past').innerHTML=done.length?done.slice(0,40).map(r=>`<tr><td>${new Date(r.created_at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</td><td><b>${esc(r.symbol)}</b> ${r.direction==='up'?'▲':'▼'} · ${r.duration_min===60?'1h':'24h'}</td><td class="num">${pmFmtP(+r.entry_price)} → ${pmFmtP(+r.exit_price)}</td><td class="num">${fmt(r.stake)}</td><td class="${r.status==='won'?'b':r.status==='lost'?'s':''}">${lab[r.status]||r.status}${r.payout?` +${fmt(r.payout)}`:''}</td></tr>`).join(''):'<tr><td colspan="5" class="mute">Finished calls show here.</td></tr>';
}
const PZ={type:'month',board:[],prizes:[],mine:null,winners:[]};
async function pmContest(){const sb=PM.sb;if(!sb)return;
 try{const[b,pz,w]=await Promise.all([sb.rpc('contest_board',{p_type:PZ.type,p_offset:0}),sb.from('contest_prizes').select('*').order('rank'),sb.rpc('get_winners')]);
  PZ.board=b.data||[];PZ.prizes=pz.data||[];PZ.winners=w.data||[];PZ.mine=PM.me?(await sb.rpc('my_contest',{p_type:PZ.type})).data:null}catch(e){}
 renderContest()}
function pzEnd(t){const n=new Date();if(t==='week'){const d=new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),n.getUTCDate()));d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7)+7);return d}return new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth()+1,1))}
function pzLeft(t){const s=Math.max(0,(pzEnd(t)-Date.now())/1000);return`${Math.floor(s/86400)}d ${Math.floor(s%86400/3600)}h ${Math.floor(s%3600/60)}m`}
const perLab=t=>t==='week'?'Week of':t==='month'?'Month of':'Candle Standing season from';
function renderContest(){const t=PZ.type,pr=PZ.prizes.filter(p=>p.period_type===t),m=PZ.mine,lab=t==='week'?'week':'month';
 $('pz-kpis').innerHTML=[[`Prizes this ${lab}`,pr.map(p=>`#${p.rank} ${esc(p.prize)}`).join('<br>')||'–'],['Ends in',`<span id="pz-left">${pzLeft(t)}</span>`],
  ['Your standing',!PM.me?'Log in to compete':m&&m.calls?`${m.eligible?'#'+m.rank:'not ranked yet'} · ${sgn(m.profit,0)} tokens`:'No settled calls yet'],
  ['Calls to qualify',!PM.me?'10 settled calls':m&&m.calls>=10?'<span class="b">Qualified</span>':`${m?10-m.calls:10} more settled call${m&&10-m.calls===1?'':'s'}`]].map(([k,v])=>`<div class="kpi"><b style="font-size:18px">${v}</b><span>${k}</span></div>`).join('');
 const me=PM.prof&&PM.prof.username;
 $('pz-board').innerHTML=PZ.board.length?PZ.board.map(r=>`<tr${r.username===me?' style="background:var(--soft)"':''}><td class="num">${r.eligible?'#'+r.rank:'–'}</td><td>${plink(r.username)}${r.eligible?'':' <span class="mute">(needs 10 calls)</span>'}</td><td class="num ${r.profit>0?'b':r.profit<0?'s':''}">${sgn(r.profit,0)}</td><td class="num">${r.calls}</td><td class="num">${r.win_rate==null?'–':r.win_rate+'%'}</td></tr>`).join(''):`<tr><td colspan="5" class="mute">No settled calls this ${lab} yet. Be first.</td></tr>`;
 $('pz-win').innerHTML=PZ.winners.length?PZ.winners.map(w=>`<tr><td>${perLab(w.period_type)} ${esc(w.period_start)}</td><td class="num">#${w.rank}</td><td>${plink(w.username)}</td><td class="num">${sgn(w.profit,0)}</td><td>${esc(w.prize)}</td></tr>`).join(''):'<tr><td colspan="5" class="mute">No winners yet. Candle Standing seasons and the monthly race announce them here.</td></tr>';
 chip('pz',`${lab} ends in ${pzLeft(t)}`)}
function renderPmLb(){const me=PM.prof&&PM.prof.username;
 $('pm-lb').innerHTML=PM.lb.length?PM.lb.map((p,i)=>{const n=p.wins+p.losses;return`<tr${p.username===me?' style="background:var(--soft)"':''}><td class="num">${i+1}</td><td>${plink(p.username)}</td><td class="num">${fmt(p.tokens)}</td><td class="num">${n?fmt(p.wins/n*100,0)+'%':'–'}</td><td class="num">${n}</td></tr>`}).join(''):'<tr><td colspan="5" class="mute">No players yet.</td></tr>';
 const rank=me?PM.lb.findIndex(p=>p.username===me)+1:0;chip('lb',rank?`you're #${rank}`:`top ${PM.lb.length}`)}
async function pmAdmin(){const card=$('pm-admincard');card.hidden=false;
 const [st,us]=await Promise.all([PM.sb.rpc('admin_stats'),PM.sb.rpc('admin_users')]);
 if(st.error||us.error){$('pm-adstats').innerHTML=`<p class="s">${esc(pmE(st.error||us.error))}</p>`;return}
 const s=st.data,u=us.data||[],q=($('pm-adq')&&$('pm-adq').value||'').toLowerCase();
 const rows=u.filter(x=>!q||(x.username+' '+x.email).toLowerCase().includes(q));
 $('pm-adstats').innerHTML=[['Players',s.players],['New, 24h',s.new_24h],['Active, 24h',s.active_24h],['Open calls',s.open_calls],['Calls, 24h',s.calls_24h],['Tokens in play',fmt(s.tokens_in_play)],['Prizes to send',s.prizes_pending]].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
 $('pm-adusers').innerHTML=rows.slice(0,500).map(x=>`<tr><td><b>${esc(x.username)}</b></td><td>${esc(x.email)}${x.email_confirmed?'':' <span class="w">unconfirmed</span>'}</td><td>${new Date(x.created_at).toLocaleDateString()}</td><td>${x.last_sign_in_at?ago(new Date(x.last_sign_in_at)/1000):'never'}</td><td class="num">${fmt(x.tokens)}</td><td class="num">${x.wins}–${x.losses}</td><td class="num">${x.open_calls}</td></tr>`).join('')||'<tr><td colspan="7" class="mute">No matches.</td></tr>';
 const w=await PM.sb.rpc('admin_winners');const nx={pending:'contacted',contacted:'paid'};
 $('pm-adwin').innerHTML=(w.data||[]).length?w.data.map(x=>`<tr><td>${perLab(x.period_type)} ${esc(x.period_start)}</td><td class="num">#${x.rank}</td><td><b>${esc(x.username)}</b><br><span class="mute">${esc(x.email||'account deleted')}</span></td><td>${esc(x.prize)}</td><td class="${x.status==='paid'?'b':x.status==='forfeited'?'mute':'w'}">${esc(x.status)}</td><td>${nx[x.status]?`<button data-act="winst" data-id="${x.id}" data-v="${nx[x.status]}" style="min-height:36px;font-size:14px">Mark ${nx[x.status]}</button>`:''}${x.status!=='paid'&&x.status!=='forfeited'?` <button data-act="winst" data-id="${x.id}" data-v="forfeited" style="min-height:36px;font-size:14px">Forfeit</button>`:''}</td></tr>`).join(''):'<tr><td colspan="6" class="mute">No winners yet.</td></tr>';
 const ads=await PM.sb.rpc('admin_ads',{p_days:30});const box=$('pm-adads');
 if(!box.contains(document.activeElement))box.innerHTML=(ads.data||[]).map(a=>`<div style="border-top:1px solid var(--line);padding:10px 0"><b>${esc(a.label)}</b> <span class="mute">· ${a.active?'<span class="b">live</span>':'off'} · ${fmt(a.views)} ${a.slot==='share_card'?'cards shared':'views'} · ${fmt(a.clicks)} clicks${a.views&&a.slot!=='share_card'?` · ${fmt(a.clicks/a.views*100,1)}% click rate`:''}</span>
  <div class="adm" data-ad="${esc(a.slot)}">${[['sponsor','Sponsor name'],['headline','Headline'],['body','One line of copy'],['cta','Button text'],['url','https:// link'],['image_url','https:// image (optional)']].map(([f,ph])=>`<input data-f="${f}" placeholder="${ph}" value="${esc(a[f]||'')}" aria-label="${ph}">`).join('')}
  <label style="display:flex;gap:6px;align-items:center;font-size:15px"><input type="checkbox" data-f="active" ${a.active?'checked':''} style="min-height:0;width:20px;height:20px"> Live</label><button data-act="adsave" data-v="${esc(a.slot)}">Save</button></div></div>`).join('');
 if(LC.st&&!$('ad-sprize').matches(':focus')&&!$('ad-ssponsor').matches(':focus')){$('ad-sprize').value=LC.st.season.prize_extra||'';$('ad-ssponsor').value=LC.st.season.sponsor||''}
 chip('admin',`${s.players} players${s.prizes_pending?` · ${s.prizes_pending} prize${s.prizes_pending>1?'s':''} to send`:''}`)}

/* ================= Candle Standing (daily survivor) and sponsor slots ================= */
try{const r=new URLSearchParams(location.search).get('ref');if(r)localStorage.setItem('lc.ref',r)}catch(e){}
const LC={st:null,ads:{},viewed:new Set(),msg:'',msgCls:'',msgAt:0,pending:null,wantAuth:false};
 try{LC.pending=localStorage.getItem('lc.pending')}catch(e){}
 function placeAcct(){const c=$('acctcard');if(!c)return;const inPlay=!PM.me&&CUR==='play';const t=$(inPlay?'acct-slot-play':'acct-slot-me');if(c.parentNode!==t)t.appendChild(c);c.hidden=inPlay&&!LC.wantAuth;
  const mm=$('m-me');if(mm)mm.textContent=PM.prof?PM.prof.username:PM.me?'Me':'Log in'}
 window.placeAcct=placeAcct;

 /* ---------- player figures: cosmetic only, never an edge ---------- */
 const FIGC={b_mint:'#8fe3b5',b_sky:'#7cc4f5',b_sun:'#f6cf5a',b_coral:'#f59a8a',b_grape:'#b79cf0',b_stone:'#b8b2a7'};
 let figN=0;
 function fig(av,size){av=av||{};const id='f'+(++figN),sk=FIGC[av.body]||FIGC.b_mint,o=av.outfit||'o_tee',h=av.hat,a=av.acc,u=av.aura;let g='';
  const AU={u_green:['#6fdc9c','#1d7f4e'],u_gold:['#ffe27a','#c9a227'],u_neon:['#ff4fd8','#3ad7ff'],u_fire:['#ffcf4a','#e5603c']};
  if(u&&AU[u])g+=`<defs><radialGradient id="${id}"><stop offset="40%" stop-color="${AU[u][0]}"/><stop offset="100%" stop-color="${AU[u][1]}"/></radialGradient></defs><circle cx="32" cy="32" r="32" fill="url(#${id})"/>`;
  else g+=`<circle cx="32" cy="32" r="32" fill="currentColor" opacity=".1"/>`;
  if(u==='u_fire')g+=`<path d="M10 58 C8 44 16 40 14 30 C22 36 20 22 28 14 C28 26 36 24 34 10 C44 20 42 30 46 30 C46 24 50 22 52 18 C56 30 58 44 54 58 Z" fill="#ff8a3c" opacity=".85"/>`;
  if(u==='u_neon')g+=`<circle cx="32" cy="32" r="29" fill="none" stroke="#3ad7ff" stroke-width="2.5"/>`;
  const OC={o_tee:'#f2f2f2',o_hoodie:'#4a5568',o_jersey:'#0b0b0b',o_suit:'#1f2d4d',o_astro:'#e9edf2',o_tux:'#111'}[o]||'#f2f2f2';
  g+=`<path d="M13 64 C13 47 21 40 32 40 C43 40 51 47 51 64 Z" fill="${OC}" stroke="#0b0b0b" stroke-opacity=".25"/>`;
  if(o==='o_tee')g+=`<path d="M27 41 Q32 46 37 41" fill="none" stroke="#bbb" stroke-width="1.5"/>`;
  if(o==='o_hoodie')g+=`<path d="M22 44 Q32 52 42 44" fill="none" stroke="#2d3748" stroke-width="3"/><line x1="29" y1="47" x2="29" y2="55" stroke="#ddd" stroke-width="1.2"/><line x1="35" y1="47" x2="35" y2="55" stroke="#ddd" stroke-width="1.2"/>`;
  if(o==='o_jersey')g+=`<text x="32" y="58" font-size="12" font-weight="700" text-anchor="middle" fill="#FFB306" font-family="Kanit,system-ui,sans-serif">CS</text>`;
  if(o==='o_suit'||o==='o_tux')g+=`<path d="M27 41 L32 52 L37 41 Z" fill="#fff"/>`+(o==='o_suit'?`<path d="M32 44 L30 47 L32 56 L34 47 Z" fill="#c4321c"/>`:`<path d="M27 44 L32 46 L37 44 L37 48 L32 46 L27 48 Z" fill="#111"/>`);
  if(o==='o_astro')g+=`<rect x="25" y="48" width="14" height="9" rx="2" fill="#3a7bd5"/><circle cx="44" cy="50" r="2.5" fill="#e5603c"/>`;
  g+=`<circle cx="32" cy="27" r="13" fill="${sk}" stroke="#0b0b0b" stroke-opacity=".25"/>`;
  if(a==='a_shades')g+=`<rect x="22.5" y="23.5" width="8.5" height="5" rx="2" fill="#0b0b0b"/><rect x="33" y="23.5" width="8.5" height="5" rx="2" fill="#0b0b0b"/><line x1="31" y1="25" x2="33" y2="25" stroke="#0b0b0b" stroke-width="1.5"/>`;
  else{g+=`<circle cx="27.5" cy="26" r="1.7" fill="${a==='a_laser'?'#ff2a2a':'#0b0b0b'}"/><circle cx="36.5" cy="26" r="1.7" fill="${a==='a_laser'?'#ff2a2a':'#0b0b0b'}"/>`;
   if(a==='a_laser')g+=`<path d="M27.5 26 L2 36 M36.5 26 L62 36" stroke="#ff2a2a" stroke-width="2" opacity=".85"/>`;
   if(a==='a_mono')g+=`<circle cx="36.5" cy="26" r="4" fill="none" stroke="#c9a227" stroke-width="1.5"/><path d="M40.5 27 Q42 34 40 40" fill="none" stroke="#c9a227" stroke-width="1"/>`}
  g+=`<path d="M28 32 Q32 35 36 32" fill="none" stroke="#0b0b0b" stroke-width="1.5" stroke-linecap="round"/>`;
  if(a==='a_chain')g+=`<path d="M22 42 Q32 54 42 42" fill="none" stroke="#e0b234" stroke-width="2"/><circle cx="32" cy="50" r="5" fill="#f7c948" stroke="#a37c12"/><text x="32" y="53" font-size="7" font-weight="700" text-anchor="middle" fill="#7a5a00">₿</text>`;
  if(a==='a_horn')g+=`<rect x="38.5" y="31" width="4" height="5" rx="1" fill="#0b0b0b"/><path d="M41 30.5 L55 22 L55 42 L41 35.5 Z" fill="#111" stroke="#f3eee6" stroke-width="1.2" stroke-linejoin="round"/><ellipse cx="55" cy="32" rx="2.2" ry="10" fill="#f3eee6"/><path d="M59 26 Q62 32 59 38 M61.5 23 Q65.5 32 61.5 41" fill="none" stroke="#FFB306" stroke-width="1.4" stroke-linecap="round"/>`;
  if(h==='h_party')g+=`<path d="M24 16 L32 -1 L40 16 Z" fill="#e5603c"/><path d="M27 10 L37 10 M29 5 L35 5" stroke="#f6cf5a" stroke-width="2"/><circle cx="32" cy="0" r="2.5" fill="#f6cf5a"/>`;
  if(h==='h_crown')g+=`<path d="M20 17 L21 6 L26.5 12 L32 3 L37.5 12 L43 6 L44 17 Z" fill="#f7c948" stroke="#a37c12"/><circle cx="32" cy="12" r="1.8" fill="#c4321c"/>`;
  if(h==='h_cap')g+=`<path d="M19 19 Q20 9 32 9 Q44 9 45 19 Z" fill="#c4321c"/><path d="M19 18 L10 21 L19 21 Z" fill="#9a2414"/><rect x="26" y="11" width="12" height="5" rx="1" fill="#fff"/>`;
  if(h==='h_cowboy')g+=`<ellipse cx="32" cy="17" rx="20" ry="4" fill="#8a5a2b"/><path d="M23 17 Q23 5 32 6 Q41 5 41 17 Z" fill="#a06a35"/><rect x="23" y="13" width="18" height="2.5" fill="#5c3a1a"/>`;
  if(h==='h_wizard')g+=`<path d="M20 18 L33 -4 L44 18 Z" fill="#5b3fa8"/><ellipse cx="32" cy="18" rx="14" ry="3" fill="#4a3290"/><text x="31" y="12" font-size="7" fill="#f7c948">★</text>`;
  if(h==='h_candle')g+=`<ellipse cx="32" cy="17" rx="10" ry="2.2" fill="#c9a227"/><rect x="28" y="6" width="8" height="11" rx="1.5" fill="#FF8501" stroke="#a34f00"/><rect x="28" y="6" width="8" height="2.5" fill="#FFB306"/><line x1="32" y1="6" x2="32" y2="3.5" stroke="#3a2a1a" stroke-width="1"/><path d="M32 -3 Q36.5 1.5 32 4 Q27.5 1.5 32 -3 Z" fill="#FFB306"/><path d="M32 0 Q34 2 32 3.5 Q30 2 32 0 Z" fill="#fff3c4"/>`;
  if(h==='h_beanie')g+=`<path d="M19 20 Q19 6 32 6 Q45 6 45 20 Z" fill="#25a59a"/><rect x="19" y="17" width="26" height="4" rx="2" fill="#1b7d74"/><circle cx="32" cy="5" r="3" fill="#fff"/>`;
  return`<svg class="pfig" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${g}</svg>`}
 const ITEMS={list:[],by:{},owned:new Set(),cur:null,slot:'body',draft:null};
 const AVC={};const titleOf=av=>av&&av.title&&ITEMS.by[av.title]?`<span class="ttl">${esc(ITEMS.by[av.title].name)}</span>`:'';
 async function loadItems(){if(!PM.sb)return;const {data}=await PM.sb.from('items').select('*').order('slot').order('sort');ITEMS.list=data||[];ITEMS.by=Object.fromEntries(ITEMS.list.map(i=>[i.id,i]));
  const sel=$('ad-giveitem');if(sel)sel.innerHTML=ITEMS.list.map(i=>`<option value="${esc(i.id)}">${esc(i.name)} (${esc(i.slot)})</option>`).join('')}
 async function loadMyItems(){if(!PM.sb||!PM.me){ITEMS.owned=new Set();ITEMS.cur=null;renderWard();return}
  const c=await PM.sb.rpc('claim_items');const fresh=(c.data||[]).map(id=>ITEMS.by[id]&&ITEMS.by[id].name).filter(Boolean);
  if(fresh.length){addAlert('items'+Date.now(),`Unlocked for your figure: ${fresh.join(', ')}.`,'b');ITEMS.fresh=fresh}
  const {data}=await PM.sb.rpc('my_items');if(data){ITEMS.owned=new Set(data.owned||[]);ITEMS.cur=data.avatar||{};if(!ITEMS.draft)ITEMS.draft={...ITEMS.cur};if(PM.prof)AVC[PM.prof.username]=ITEMS.cur}renderWard();paintMeTab();if(window.renderUnlock)renderUnlock()}
 function paintMeTab(){const a=document.querySelector('#modes a[data-m=me]');if(!a)return;const old=a.querySelector('svg');if(PM.me&&ITEMS.cur){const t=document.createElement('span');t.innerHTML=fig(ITEMS.cur,24);old.replaceWith(t.firstChild)}}
 const SLOTS=[['body','Body'],['outfit','Outfit'],['hat','Hat'],['acc','Accessory'],['aura','Aura'],['title','Title']];
 function renderWard(){const box=$('ward');if(!box)return;if(!PM.me){box.innerHTML='<p class="mute">Log in to dress your figure. Every player gets one, shown next to their name on every board.</p>';chip('ward','–');return}
  if(!ITEMS.list.length||!ITEMS.draft){box.innerHTML='<p class="mute">Loading your items…</p>';return}
  if(box.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;
  const d=ITEMS.draft,sl=ITEMS.slot,list=ITEMS.list.filter(i=>i.slot===sl),own=ITEMS.list.filter(i=>ITEMS.owned.has(i.id)).length,changed=JSON.stringify(d)!==JSON.stringify(ITEMS.cur);
  const tile=i=>{const has=ITEMS.owned.has(i.id),on=d[sl]===i.id,pv={...d,[sl]:i.id};
   const how=has?'':i.how==='shop'?`<small>$${(i.price_cents/100).toFixed(2)} · shop opens soon</small>`:i.how==='gift'?'<small>Giveaway only</small>':`<small>🔒 ${esc(i.rule||'')}</small>`;
   return`<button class="it${has?'':' lock'}" data-act="wear" data-v="${esc(i.id)}" aria-pressed="${on}" ${has?'':'aria-disabled="true"'}>${sl==='title'?`<span class="ttl" style="margin:8px 0">${esc(i.name)}</span>`:fig(pv,56)}<b>${esc(i.name)}</b><span class="rar ${i.rarity}">${i.rarity}</span>${how}</button>`};
  const none=(sl==='body'||sl==='outfit')?'':`<button class="it" data-act="wear" data-v="" aria-pressed="${!d[sl]}">${sl==='title'?'<span style="margin:8px 0">—</span>':fig({...d,[sl]:null},56)}<b>None</b></button>`;
  box.innerHTML=`<div class="ward"><div class="prev">${fig(d,150)}<div><b>${esc(PM.prof?PM.prof.username:'')}</b> ${titleOf(d)}</div>
    <div class="actions" style="justify-content:center"><button class="pri" data-act="wearsave" ${changed?'':'disabled'}>${changed?'Save look':'Saved'}</button>${changed?'<button data-act="wearreset">Undo</button>':''}</div>
    <p class="mute" style="margin:0">${own} of ${ITEMS.list.length} items collected</p>${ITEMS.fresh?`<p class="b" style="margin:0">New: ${esc(ITEMS.fresh.join(', '))}</p>`:''}<p id="ward-msg" class="mute" style="margin:0"></p></div>
   <div><div class="slots" role="group" aria-label="Item type">${SLOTS.map(([k,l])=>`<button data-act="wslot" data-v="${k}" aria-pressed="${sl===k}">${l}</button>`).join('')}</div>
    <div class="itgrid">${none}${list.map(tile).join('')}</div>
    <p class="mute">Looks only. No item changes your lives, odds, tokens or prizes, whether you earned it or bought it. Locked items show how to earn them.</p></div></div>`;
  chip('ward',`${own} of ${ITEMS.list.length} items`)}
 const plink=(n,av)=>{av=av||AVC[n];if(av)AVC[n]=av;return`<button class="plink" data-player="${esc(n)}">${fig(av,22)}<span>${esc(n)}</span>${titleOf(av)}</button>`};
 const hearts=n=>`<span class="s" aria-label="${n} li${n===1?'fe':'ves'}">${'♥'.repeat(Math.max(0,n))}</span>`;
 const LD={season:[],all:[],sort:'lc_wins',at:0};
 async function ldLoad(force){if(!PM.sb)return;if(!force&&Date.now()-LD.at<20000){renderLeaders();return}LD.at=Date.now();
  const [a,b]=await Promise.all([PM.sb.rpc('lc_standings'),PM.sb.rpc('lc_leaders')]);if(!a.error)LD.season=a.data||[];if(!b.error)LD.all=b.data||[];renderLeaders()}
 window.ldLoad=ldLoad;setInterval(()=>{if(CUR==='leaders'||CUR==='play')ldLoad()},60000);
 const LSORT={lc_wins:['Candle Standing wins',x=>[x.lc_wins,x.right_calls]],right_calls:['Right calls',x=>[x.right_calls,-x.calls]],acc:['Accuracy',x=>[x.calls>=5?x.right_calls/x.calls:-1,x.calls]],best_streak:['Best streak',x=>[x.best_streak,x.right_calls]],tokens:['Tokens',x=>[x.tokens,0]]};
 function renderLeaders(){const me=PM.prof&&PM.prof.username,st=LC.st,rows=LD.season,alive=rows.filter(x=>x.alive).length,called=rows.filter(x=>x.alive&&x.called).length;
  $('lds-kpis').innerHTML=[['Pot',st?lcDollars(st.season.pot_cents):'–'],['Still standing',`${alive} of ${rows.length}`],['Called the next round',alive?`${called} of ${alive}`:'–'],['Season',st?`#${st.season.id} · ${st.season.day>0?'day '+Math.min(st.season.day,14):'starts '+lcDay(st.season.starts_on)}`:'–']].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
  let rk=0;$('lds-tbl').innerHTML=rows.length?rows.map(x=>`<tr${x.username===me?' class="mine"':''}><td class="num">${x.alive?++rk:'–'}</td><td>${plink(x.username,x.avatar)}${x.reentries?' <span class="mute">(second chance)</span>':''}</td><td>${x.alive?hearts(x.lives):`<span class="mute">Out${x.out_round?' '+lcDay(x.out_round):''}</span>`}</td><td class="num">${x.right_calls} of ${x.calls}</td><td>${x.alive?(x.called?'<span class="b">✓ called</span>':'<span class="mute">not yet</span>'):''}</td></tr>`).join('')
   :'<tr><td colspan="5" class="mute">Nobody has entered yet. Make the first call on the Play tab.</td></tr>';
  chip('lds',`${alive} standing`);
  $('lda-sort').innerHTML=Object.entries(LSORT).map(([k,[l]])=>`<button data-act="ldsort" data-v="${k}" aria-pressed="${LD.sort===k}">${l}</button>`).join('');
  const key=LSORT[LD.sort][1],all=LD.all.slice().sort((a,b)=>{const A=key(a),B=key(b);return B[0]-A[0]||B[1]-A[1]||a.username.localeCompare(b.username)}).slice(0,100);
  $('lda-tbl').innerHTML=all.length?all.map((x,i)=>`<tr${x.username===me?' class="mine"':''}><td class="num">${i+1}</td><td>${plink(x.username,x.avatar)}</td><td class="num">${x.lc_wins}</td><td class="num">${x.right_calls} of ${x.calls}</td><td class="num">${x.calls>=5?Math.round(x.right_calls/x.calls*100)+'%':'–'}</td><td class="num">${x.best_streak}</td><td class="num">${fmt(x.tokens)}</td></tr>`).join('')
   :'<tr><td colspan="7" class="mute">Leaders appear once players start making calls.</td></tr>';
  chip('lda',`${LD.all.length} player${LD.all.length===1?'':'s'}`);renderMini()}
 function renderMini(){const el=$('lc-mini');if(!el)return;const me=PM.prof&&PM.prof.username,rows=LD.season,alive=rows.filter(x=>x.alive);
  el.innerHTML=alive.length?`<div class="mini">${alive.slice(0,8).map((x,i)=>`<div class="r"><span class="mute">${i+1}</span><span>${plink(x.username,x.avatar)}${x.username===me?' <span class="mute">(you)</span>':''}</span>${hearts(x.lives)}<span class="${x.called?'ok':'no'}">${x.called?'✓ called':'not yet'}</span></div>`).join('')}</div>${alive.length>8?`<p class="mute" style="margin:6px 0 0">+${alive.length-8} more standing</p>`:''}`
   :'<p class="mute" style="margin:0">Nobody is in yet. Make a call and you\'re at the top of this list.</p>';
  chip('mini',rows.length?`${alive.length} of ${rows.length}`:'be first')}
function renderTraffic(t,days){const el=$('ad-traffic');if(!el)return;const d7=t.daily.filter(x=>Date.now()-Date.parse(x.day)<7*864e5);
  el.innerHTML=`<div class="kpis">${[[`Visitors, ${days} days`,fmt(t.visitors)],['Visitors today',t.daily[0]&&t.daily[0].day===new Date().toISOString().slice(0,10)?fmt(t.daily[0].visitors):'0'],['Average a day, last 7',d7.length?fmt(d7.reduce((a,x)=>a+x.visitors,0)/7,1):'0']].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('')}</div>
  <div class="split"><div><h3>Sections</h3><table><tbody>${t.sections.map(x=>`<tr><td>${esc(x.section)}</td><td class="num">${fmt(x.visitors)}</td></tr>`).join('')||'<tr><td class="mute">No visits yet</td></tr>'}</tbody></table></div>
  <div><h3>Where they came from</h3><table><tbody>${t.referrers.map(x=>`<tr><td>${esc(x.ref)}</td><td class="num">${fmt(x.visitors)}</td></tr>`).join('')||'<tr><td class="mute">Direct visits only so far</td></tr>'}</tbody></table></div></div>
  <h3>By day</h3><div class="scroll"><table><thead><tr><th>Day</th><th class="num">Visitors</th><th class="num">Section views</th></tr></thead><tbody>${t.daily.map(x=>`<tr><td>${esc(x.day)}</td><td class="num">${fmt(x.visitors)}</td><td class="num">${fmt(x.views)}</td></tr>`).join('')}</tbody></table></div>`}
 async function openPlayer(name){const d=$('pcard');$('pcard-h').textContent=name;$('pcard-body').innerHTML='<p class="mute">Loading…</p>';if(!d.open)d.showModal();
  const {data,error}=PM.sb?await PM.sb.rpc('player_card',{p_username:name}):{error:{message:'Game not connected'}};
  if(error||!data){$('pcard-body').innerHTML=`<p class="mute">${error?esc(pmE(error)):'No player by that name.'}</p>`;return}
  $('pcard-h').innerHTML=fig(data.avatar,44)+esc(data.username)+' '+titleOf(data.avatar);AVC[data.username]=data.avatar;const l=data.last_call,f=data.free_play,n=f.wins+f.losses,kp=a=>`<div class="kpis">${a.map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
  const se=l.season?(l.season.alive?`${hearts(l.season.lives)} Still standing in season ${l.season.id}`:`Out of season ${l.season.id}${l.season.out_round?' on '+lcDay(l.season.out_round):''}`):'Not in the current season.';
  const cell=r=>!r.result?'🔒':(r.result!=='up'&&r.result!=='down')?'⬜':r.direction===r.result?'🟩':'🟥';
  const res=r=>!r.result?'<span class="mute">running</span>':(r.result==='up'||r.result==='down')?(r.direction===r.result?'<span class="b">✓ right</span>':'<span class="s">✗ wrong</span>'):`<span class="mute">${r.result==='flat'?'flat, no life lost':'void'}</span>`;
  $('pcard-body').innerHTML=`<p style="margin:0 0 8px;text-align:center">${fig(data.avatar,120)}</p><p class="mute" style="margin-top:0">${data.items?data.items+' item'+(data.items===1?'':'s')+' collected · ':''}Playing since ${new Date(data.joined+'T12:00:00Z').toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'})}${data.is_admin?' · runs the game':''}</p>
   <h3>Candle Standing</h3><p style="margin:0 0 8px">${se}</p>
   ${kp([['Seasons won',l.wins],['Right calls',`${l.right_calls} of ${l.calls}`],['Accuracy',l.calls?Math.round(l.right_calls/l.calls*100)+'%':'–'],['Current streak',l.streak],['Best streak',l.best_streak],['Seasons played',l.seasons]])}
   ${l.recent.length?`<div class="pgrid" aria-label="Recent calls, oldest first">${l.recent.slice().reverse().map(cell).join('')}</div>
    <div class="scroll" style="margin-top:8px"><table><thead><tr><th>Round</th><th>Call</th><th>Result</th></tr></thead><tbody>${l.recent.map(r=>`<tr><td>${lcDay(r.date)}</td><td>${r.direction==='up'?'▲ higher':'▼ lower'}</td><td>${res(r)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mute">No locked calls yet. Calls show here once their round locks.</p>'}
   ${l.won.length?`<p>🏆 ${l.won.map(w=>esc(w.prize)).join(' · ')}</p>`:''}
   <h3>Free play</h3>
   ${kp([['Tokens',fmt(f.tokens)],['Token rank','#'+f.token_rank],['Win rate',n?Math.round(f.wins/n*100)+'%':'–'],['Monthly prizes',f.month_wins]])}
   ${f.recent.length?`<div class="scroll"><table><thead><tr><th>Call</th><th class="num">Stake</th><th>Result</th></tr></thead><tbody>${f.recent.map(x=>`<tr><td>${esc(x.symbol)} ${x.direction==='up'?'▲':'▼'} ${x.minutes===60?'1h':'24h'}</td><td class="num">${fmt(x.stake)}</td><td class="${x.status==='won'?'b':x.status==='lost'?'s':'mute'}">${x.status==='won'?'won '+fmt(x.payout):esc(x.status)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mute">No settled free-play calls yet.</p>'}`}
 $('pcard').addEventListener('click',e=>{if(e.target===$('pcard'))$('pcard').close()});
 const DIVE=[['overview','Overview','score, alerts, key numbers'],['technicals','Technicals','fibs, MAs, RSI, rainbow chart'],['derivatives','Derivatives','liquidations, funding, options'],['flow','Books & flow','order books, volume spikes'],['onchain','On-chain','whales, exchange wallets, miners'],['dex','DEX','Hyperliquid whales, DEX volume'],['sentiment','Sentiment','Fear & Greed, stablecoins'],['guide','Guide','what every marker means']];
 function renderIntel(){const el=$('lc-intel');if(!el||CUR!=='play')return;const ks=[...$('ovkpis').children],pick=[0,1,3,8].map(i=>ks[i]).filter(Boolean).map(k=>k.outerHTML).join('');
  const al=[...$('alerts').querySelectorAll('.alert')].slice(0,3).map(a=>`<div class="al">${a.innerHTML}</div>`).join('');
  const h=`<div class="intel"><p class="verdict2">${esc($('verdict').textContent)}</p>${pick?`<div class="kpis">${pick}</div>`:''}${al?`<h3 style="margin-top:12px">Latest alerts</h3>${al}`:''}<h3 style="margin-top:12px">Go deeper</h3><div class="dive">${DIVE.map(([hr,t,d])=>`<a href="#${hr}"><b>${t}</b>${d}</a>`).join('')}</div></div>`;
  if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}
 function lcAskAuth(mode){LC.wantAuth=true;if(!PM.me){PM.mode=mode||'signup';PM.acctKey='';renderPmAcct()}if(CUR!=='play'&&CUR!=='me')location.hash='play';placeAcct();const c=$('acctcard');c.open=true;setTimeout(()=>c.scrollIntoView({behavior:'smooth',block:'start'}),60)}
 async function lcFlushPending(){const v=LC.pending,st=LC.st;if(!v||!PM.me||!st||!st.me)return;LC.pending=null;try{localStorage.removeItem('lc.pending')}catch(x){}
  if(st.me.is_admin||!st.season.next_round||(!st.me.entered&&!st.season.entry_open))return;
  const {data,error}=await PM.sb.rpc('survivor_pick',{p_direction:v});
  if(error){LC.msg=pmE(error);LC.msgCls='s'}else{LC.msg=data.joined?`Locked in: ${v==='up'?'higher':'lower'}. You're in Season ${st.season.id}.`:`Call saved: ${v==='up'?'higher':'lower'}.`;LC.msgCls='b'}LC.msgAt=Date.now();
  const r=await PM.sb.rpc('survivor_state');if(!r.error&&r.data)LC.st=r.data;LC.wantAuth=false;if(!error){if(CUR!=='play')location.hash='play';setTimeout(()=>$('lc-hero').scrollIntoView({behavior:'smooth',block:'start'}),80)}}
 function lcRunning(){const st=LC.st;if(!st)return null;const s=st.season;if(!(s.day>0)||s.status!=='open')return null;const d=new Date().toISOString().slice(0,10);if(d<s.starts_on||d>s.ends_on||st.rounds.some(x=>x.date===d))return null;return d}
 function lcLiveHtml(){const d=lcRunning();if(!d)return'';const end=lcWhen(lcAdd(d,1)+'T00:00:00Z'),k=C.d.length?C.d[C.d.length-1]:null,open=k&&new Date(k.t).toISOString().slice(0,10)===d?k.o:null,px=curPx();
  const me=LC.st.me,pick=me&&me.picks?(me.picks.find(x=>x.date===d)||{}).direction:null;
  if(!open||!px)return`<div class="live" id="lc-live"><span class="note">The round in play now settles ${end}.</span></div>`;
  const ch=(px/open-1)*100,dir=Math.abs(ch)<0.01?'flat':ch>0?'up':'down';
  const how=pick?(dir==='flat'?' Flat so far.':pick===dir?' <span class="win">Winning right now.</span>':' <span class="lose">Losing right now.</span>'):'';
  return`<div class="live" id="lc-live"><span class="note">Round in play now · settles ${end}</span><br><b class="${ch>=0?'win':'lose'}">${ch>=0?'▲':'▼'} ${Math.abs(ch).toFixed(2)}%</b> since the open ($${fmt(open)} → $${fmt(px)})${pick?`. You called ${pick==='up'?'▲ higher':'▼ lower'}.`:'.'}${how}<br><span class="note">Live read from Binance. The round settles on the game's CoinGecko price.</span></div>`}
 function lcGrid(){const st=LC.st,me=st&&st.me;if(!me||!me.picks||!me.entered)return'';const mp=Object.fromEntries(me.picks.map(x=>[x.date,x.direction]));
  return st.rounds.map(r=>{const p=mp[r.date];return!p||(r.result!=='up'&&r.result!=='down')?'⬜':p===r.result?'🟩':'🟥'}).join('')}
 function renderEdge(){const el=$('lc-edge');if(!el||CUR!=='play')return;const v=S.score==null?'':($('verdict').textContent.split(':')[0]||'').toLowerCase();
  const it=[[S.score==null?'–':S.score,'Sell pressure'+(v&&v.length<20?' · '+v:''),'#overview'],[S.fng?S.fng.v:'–','Fear & Greed'+(S.fng?' · '+String(S.fng.c).toLowerCase():''),'#sentiment'],
   [S.fundAvg==null?'–':sgn(S.fundAvg,1)+'%','Funding / yr','#derivatives'],[S.exNet==null?'–':sgn(S.exNet,0),'Exchange net BTC 24h','#onchain'],[T.rsiD==null?'–':fmt(T.rsiD,0),'Daily RSI'+(T.rsiD<30?' · oversold':T.rsiD>70?' · overbought':''),'#technicals']];
  const h=`<div class="lab"><span>Before you call: the live read</span><a href="#overview">Open the Watch →</a></div><div class="row">${it.map(([b,l,hr])=>`<a href="${hr}"><b>${b}</b><span>${esc(l)}</span></a>`).join('')}</div>`;
  if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}
 setInterval(()=>{renderEdge();renderIntel();const l=$('lc-live');if(l&&CUR==='play'&&!l.contains(document.activeElement)){const h=lcLiveHtml();if(h)l.outerHTML=h}},3000);
 function lcRemind(){const d=new Date(),day=d.toISOString().slice(0,10).replace(/-/g,''),url=location.href.split('#')[0].split('?')[0]+'#play';
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Candle Standing//Candle Standing//EN','BEGIN:VEVENT','UID:lastcall-daily-'+Date.now()+'@candlestanding.win','DTSTAMP:'+d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART:'+day+'T233000Z','DTEND:'+day+'T234500Z','RRULE:FREQ=DAILY',
   'SUMMARY:Candle Standing: make your Bitcoin call','DESCRIPTION:Calls lock in 30 minutes. '+url,'URL:'+url,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Candle Standing locks in 30 minutes','TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));a.download='last-call-reminder.ics';document.body.appendChild(a);a.click();a.remove();
  $('lc-habmsg').textContent='Open the downloaded file to add a daily reminder 30 minutes before calls lock.'}
 let lcDeferred=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();lcDeferred=e});
 if(matchMedia('(display-mode: standalone)').matches)$('lc-install').hidden=true;
 function lcInstall(){if(lcDeferred){lcDeferred.prompt();lcDeferred=null;return}$('lc-habmsg').textContent=/iPhone|iPad|iPod/.test(navigator.userAgent)?'In Safari, tap Share, then "Add to Home Screen".':'In your browser menu, choose "Install app" or "Add to Home screen".'}
const lcDollars=c=>'$'+fmt((c||0)/100,(c||0)%100?2:0);
const lcDay=d=>new Date(d+'T00:00:00Z').toLocaleDateString([], {weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
const lcAdd=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const lcWhen=t=>new Date(t).toLocaleString([], {weekday:'short',hour:'numeric',minute:'2-digit'});
const lcClock=t=>{const s=Math.max(0,(new Date(t)-Date.now())/1000),p=n=>String(Math.floor(n)).padStart(2,'0');return s>=3600?`${Math.floor(s/3600)}h ${p(s%3600/60)}m ${p(s%60)}s`:`${Math.floor(s/60)}m ${p(s%60)}s`};
async function lcLoad(){if(!PM.sb)return;const {data,error}=await PM.sb.rpc('survivor_state');if(!error&&data){LC.st=data;await lcFlushPending();renderLC()}placeAcct();ldLoad(true)}
async function loadAds(){if(!PM.sb)return;const {data}=await PM.sb.from('ad_slots').select('slot,sponsor,headline,body,cta,url,image_url');LC.ads=Object.fromEntries((data||[]).map(a=>[a.slot,a]));renderAds();if(LC.st)drawCard()}
const adSeen=new IntersectionObserver(es=>{for(const e of es){const sl=e.target.dataset.slot;if(e.isIntersecting&&!LC.viewed.has(sl)&&LC.ads[sl]&&PM.sb){LC.viewed.add(sl);PM.sb.rpc('ad_event',{p_slot:sl,p_kind:'view'})}}},{threshold:.5});
function renderAds(){for(const el of document.querySelectorAll('[data-slot]')){const a=LC.ads[el.dataset.slot];if(!a){el.hidden=true;el.innerHTML='';continue}
 el.innerHTML=`${a.image_url?`<img src="${esc(a.image_url)}" alt="">`:'<span></span>'}<div><span class="sp">Sponsored · ${esc(a.sponsor)}</span><b>${esc(a.headline)}</b>${a.body?`<span class="mute">${esc(a.body)}</span>`:''}</div>${a.url?`<a class="btnlink cta" href="${esc(a.url)}" target="_blank" rel="sponsored noopener" data-adclick="${esc(el.dataset.slot)}">${esc(a.cta||'Learn more')}</a>`:'<span></span>'}`;
 el.hidden=false;adSeen.observe(el)}}
function renderLC(){const st=LC.st;if(!st)return;const s=st.season,me=st.me,r=s.next_round,started=s.day>0;
 const total=(+st.crowd.up||0)+(+st.crowd.down||0),upPct=total?Math.round(st.crowd.up/total*100):50;
 const left=`<div class="potc"><div class="potlab">Season ${s.id} pot${s.sponsor?` · presented by ${esc(s.sponsor)}`:''}</div><div class="pot">${lcDollars(s.pot_cents)}</div>${s.prize_extra?`<div class="extra">${esc(s.prize_extra)}</div>`:''}
  <div class="meta"><span><b>${started?`Day ${Math.min(s.day,14)}`:lcDay(s.starts_on)}</b>${started?'of 14':'first round'}</span><span><b>${st.alive}</b>still standing</span><span><b>${st.entrants}</b>entered</span><span><b>${s.entry_open?'Open':'Closed'}</b>${s.entry_open?'entry till '+lcWhen(s.entry_closes_at):'entry'}</span></div>
  ${st.entrants<st.min_entrants?`<p class="note">The pot pays out once at least ${st.min_entrants} players enter. Until then it rolls over and grows. Bring friends.</p>`:''}
</div>`;
 const q=r?`Will Bitcoin end the ${lcDay(r)} round higher or lower?`:'Settling the final round…';
 const clock=r?`<div><span class="note">Calls lock in</span><div class="clock" id="lc-clock">${lcClock(s.locks_at)}</div><span class="note">${lcWhen(s.locks_at)} your time. The round runs from then to ${lcWhen(new Date(s.locks_at).getTime()+864e5)}: higher means Bitcoin ends above where it started.</span></div>`:'';
 const crowd=`<div><span class="note">Crowd: ${total?`${upPct}% higher · ${100-upPct}% lower (${total} call${total>1?'s':''})`:'no calls yet'}</span><span class="split"><i style="width:${upPct}%"></i></span></div>`;
 const lives=me&&me.entered&&me.alive?`<div><span class="lives" aria-label="${me.lives} lives">${'♥'.repeat(Math.max(0,me.lives))}</span> <span class="note">${me.lives} li${me.lives===1?'fe':'ves'}${me.bonus_lives?` (${me.bonus_lives} from friends)`:''}</span></div>`:'';
 const live=lcLiveHtml();const msg=LC.msg&&Date.now()-LC.msgAt<10000?`<p class="note ${LC.msgCls}" role="status">${esc(LC.msg)}</p>`:'';
 const how=`<ol class="how3"><li><span><b>Call it.</b> Each day, say whether Bitcoin ends the day higher or lower. Free.</span></li><li><span><b>Stay standing.</b> A wrong or missed call costs a life. You start with one, plus one for each friend who joins (up to 2).</span></li><li><span><b>Split the pot.</b> Once ${st.min_entrants||10} players have entered, the last 3 or fewer standing share ${lcDollars(s.pot_cents)}.</span></li></ol>`;
 const shareCall=me&&me.entered&&me.alive&&me.next_pick&&r?`<div class="sharecall"><b>Think your friends would call it differently?</b><br><span class="note">Each friend who joins with your link gives you an extra life (up to 2 a season).</span><div class="actions"><button data-act="lcsharecall">Share my call</button><a class="btnlink" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(lcCallText(me.next_pick,r))}&url=${encodeURIComponent(lcLink())}">Post on X</a></div><span class="note" id="lc-callmsg" role="status"></span></div>`:'';
 let p;
 if(!me){const pd=LC.pending;p=`<div class="q">${q}</div>${clock}${r&&s.entry_open?`${pd?'':how}<div class="picks"><button class="up" data-act="lcpick" data-v="up" aria-pressed="${pd==='up'}">▲ Higher</button><button class="dn" data-act="lcpick" data-v="down" aria-pressed="${pd==='down'}">▼ Lower</button></div>
  ${pd?`<div class="saved">Your call: <b>${pd==='up'?'▲ higher':'▼ lower'}</b>, saved on this device. Create a free account to lock it in before calls lock.<div class="actions" style="margin-top:8px"><button class="big" data-act="lcgo">Lock it in, free</button></div></div>`:`<p class="note">Free to play. Make your call, then create an account to lock it in. <button class="linkb" data-act="lcgo" data-v="login">I have an account</button></p>`}`
  :`<button class="big" data-act="lcgo">Sign up free for the next season</button>`}${live}${crowd}`}
 else if(me.is_admin)p=`<div class="q">${q}</div>${clock}<p class="note">Admins can't enter Candle Standing. This is what players see.</p>${live}${crowd}`;
 else if(me.entered&&!me.alive)p=`<div class="q">You're out${me.out_round?` (round ${lcDay(me.out_round)})`:''}.</div>${me.can_second_chance?`<button class="big" data-act="lcsecond">Use your free second chance</button><p class="note">One per season, open until entry closes ${lcWhen(s.entry_closes_at)}.</p>`:`<p class="note">A new season starts the day after this one ends. Invite friends now so you start the next one with extra lives.</p>`}${msg}<div class="ad" data-slot="survivor_out" hidden></div>${live}${crowd}`;
 else if(!me.entered&&!s.entry_open)p=`<div class="q">Entry for this season has closed.</div><p class="note">The next season starts the day after this one ends, by ${lcDay(lcAdd(s.ends_on,1))} at the latest. Invite friends now so you start with extra lives.</p>${live}${crowd}`;
 else if(!r)p=`<div class="q">${q}</div>${live}${crowd}`;
 else p=`<div class="q">${q}</div>${clock}${me.entered?'':how}<div class="picks"><button class="up" data-act="lcpick" data-v="up" aria-pressed="${me.next_pick==='up'}">▲ Higher</button><button class="dn" data-act="lcpick" data-v="down" aria-pressed="${me.next_pick==='down'}">▼ Lower</button></div>
  <p class="note">${me.next_pick?`Your call: <b>${me.next_pick==='up'?'higher':'lower'}</b>. You can change it until it locks.`:me.entered?'You haven\'t called this round yet. No call costs a life.':'Make your first call to enter this season.'}</p>${msg}${shareCall}${lives}${live}${crowd}`;
 $('lc-hero').innerHTML=left+`<div class="play">${p}</div><div class="ad" data-slot="survivor_presenting" hidden style="grid-column:1/-1"></div>`;

 const myPick=Object.fromEntries(((me&&me.picks)||[]).map(x=>[x.date,x.direction]));
 const resLab={up:'▲ Higher',down:'▼ Lower',flat:'Flat: no lives lost',void:'No price: void'};
 $('lc-rounds').innerHTML=st.rounds.length?st.rounds.slice().reverse().map(x=>{const mp=myPick[x.date],ok=mp&&(x.result==='up'||x.result==='down')?mp===x.result:null;
  return`<tr><td>${lcDay(x.date)}</td><td class="num">${x.open?'$'+fmt(x.open):'–'} → ${x.close?'$'+fmt(x.close):'–'}</td><td class="${x.result==='up'?'b':x.result==='down'?'s':''}">${resLab[x.result]}${x.forgiven?' · everyone missed, forgiven':''}</td><td class="num">${x.players}</td><td class="num">${x.knocked_out}</td><td>${mp?`${mp==='up'?'▲':'▼'} ${ok===true?'<span class="b">✓</span>':ok===false?'<span class="s">✗</span>':''}`:'–'}</td></tr>`}).join('')
  :`<tr><td colspan="6" class="mute">Results appear here after each round. The first round runs ${lcDay(s.starts_on)}.</td></tr>`;
 chip('log',`${st.rounds.length} of 14 rounds`);
 $('lc-hist').innerHTML=(st.history||[]).length?st.history.map(x=>`<tr><td>#${x.id}</td><td>${lcDay(x.starts_on)}</td><td class="num">${lcDollars(x.pot_cents)}${x.prize_extra?' + prize':''}</td><td>${x.status==='paid'?'<span class="b">Paid out</span>':x.status==='rolled'?'Rolled over':'Running'}</td></tr>`).join(''):'<tr><td colspan="4" class="mute">This is the first season.</td></tr>';
 const link=PM.prof?`${location.origin}${location.pathname}?ref=${encodeURIComponent(PM.prof.username)}#play`:null;
 if(!$('lc-invite').contains(document.activeElement))$('lc-invite').innerHTML=link?`<div class="actions"><input id="lc-link" readonly value="${esc(link)}" style="flex:1" aria-label="Your invite link"><button data-act="lccopy" data-v="link">Copy link</button></div><p class="mute">${me&&me.friends?`${me.friends} friend${me.friends>1?'s':''} joined with your link.`:'No friends have joined with your link yet.'}</p>`:'<p class="mute">Log in to get your invite link.</p>';
 chip('inv',me&&me.friends?`${me.friends} friend${me.friends>1?'s':''} joined`:'+1 life per friend');
 renderEdge();renderIntel();const dot=$('m-dot');if(dot)dot.hidden=!(me&&me.entered&&me.alive&&r&&!me.next_pick);
 renderAds();drawCard()}
function lcWrap(x,t,X,Y,w,lh){const ws=t.split(' ');let line='';for(const wd of ws){const tt=line?line+' '+wd:wd;if(x.measureText(tt).width>w&&line){x.fillText(line,X,Y);Y+=lh;line=wd}else line=tt}x.fillText(line,X,Y)}
function lcStory(){const st=LC.st,s=st.season,me=st.me;const right=((me&&me.picks)||[]).filter(p=>st.rounds.some(r=>r.date===p.date&&r.result===p.direction)).length;
 if(me&&me.entered&&me.alive)return started(s)?{head:'Still standing.',sub:`Day ${Math.min(s.day,14)}: ${st.alive} of ${st.entrants} left`}:{head:"I'm in.",sub:`Season ${s.id} starts ${lcDay(s.starts_on)}`};
 if(me&&me.entered)return{head:`${right} right call${right===1?'':'s'}.`,sub:`Knocked out of season ${s.id}`};
 return{head:'Can you call it?',sub:'One Bitcoin call a day. Last one standing wins.'}}
const started=s=>s.day>0;
const LOGO=new Image();LOGO.src='logo@2x.png';LOGO.onload=()=>{if(LC.st)drawCard()};
function drawCard(){const c=$('lc-canvas'),x=c.getContext('2d'),st=LC.st;if(!st)return;const s=st.season,o=lcStory();
 x.fillStyle='#000F25';x.fillRect(0,0,1080,1080);x.fillStyle='#FF8501';x.fillRect(0,0,1080,14);
 x.textBaseline='alphabetic';
 if(LOGO.complete&&LOGO.naturalWidth){const h=200,w=h*LOGO.naturalWidth/LOGO.naturalHeight;x.drawImage(LOGO,64,40,w,h)}else{x.fillStyle='#FF8501';x.font='italic 800 64px Kanit,system-ui,sans-serif';x.fillText('CANDLE STANDING',80,150)}
 x.fillStyle='#9FB0C8';x.font='400 34px Inter,system-ui,sans-serif';x.fillText(`Daily Bitcoin survivor · Season ${s.id}`,80,290);
 x.fillStyle='#F3EEE6';x.font='italic 800 104px Kanit,system-ui,sans-serif';lcWrap(x,o.head.toUpperCase(),80,440,920,112);
 x.fillStyle='#C9D3E3';x.font='400 44px Inter,system-ui,sans-serif';x.fillText(o.sub,80,640);
 x.fillStyle='#FF8501';x.font='italic 800 160px Kanit,system-ui,sans-serif';x.fillText(lcDollars(s.pot_cents),80,840);
 x.fillStyle='#9FB0C8';x.font='400 34px Inter,system-ui,sans-serif';x.fillText((s.prize_extra?'pot '+s.prize_extra:'pot · free to play').slice(0,52),80,895);
 const sp=LC.ads.share_card;if(sp){x.fillStyle='#7F8FA8';x.font='400 28px Inter,system-ui,sans-serif';x.fillText(`Sponsored by ${sp.sponsor}`.slice(0,60),80,965)}
 x.fillStyle='#FFB306';x.font='600 32px Inter,system-ui,sans-serif';x.fillText((location.host+location.pathname).replace(/\/$/,'').slice(0,56),80,1020)}
const lcLink=()=>PM.prof?`${location.origin}${location.pathname}?ref=${encodeURIComponent(PM.prof.username)}#play`:`${location.origin}${location.pathname}#play`;
const lcCallText=(d,r)=>{const st=LC.st,me=st&&st.me,s=st&&st.season,up=d==='up';
 const day=s&&s.day>0&&me&&me.entered&&me.alive?`\nDay ${Math.min(s.day,14)} of 14, still standing ${'❤️'.repeat(Math.max(1,Math.min(3,me.lives||1)))}`:'';
 return`I'm calling $BTC ${up?'HIGHER 📈':'LOWER 📉'} for ${lcDay(r)}.${day}\n\nOne Bitcoin call a day. A wrong call costs a life. Last 3 standing split the ${s?lcDollars(s.pot_cents):''} pot once 10 players are in. Free.\n\n${up?'Bears':'Bulls'}, think I'm wrong? 👇\n#Bitcoin #Crypto`};
function lcPost(){const st=LC.st,o=lcStory(),link=$('lc-link')?$('lc-link').value:location.href.split('#')[0]+'#play';const g=lcGrid(),me=st.me,hearts=me&&me.entered&&me.alive?' '+'♥'.repeat(Math.max(0,me.lives)):'';return`${g?`Candle Standing S${st.season.id} ${g}${hearts}\n`:''}${o.head} ${o.sub}. Candle Standing season ${st.season.id} pot: ${lcDollars(st.season.pot_cents)}${st.season.prize_extra?' '+st.season.prize_extra:''}. One Bitcoin call a day, free to play: ${link}`}
const lcSay=(m,c)=>{LC.msg=m;LC.msgCls=c||'';LC.msgAt=Date.now();renderLC()};
document.addEventListener('click',async e=>{const pl=e.target.closest('[data-player]');if(pl){e.preventDefault();openPlayer(pl.dataset.player);return}
 const ac=e.target.closest('[data-adclick]');if(ac&&PM.sb)PM.sb.rpc('ad_event',{p_slot:ac.dataset.adclick,p_kind:'click'});
 const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const act=b.dataset.act,v=b.dataset.v;
 if(act==='lcgo'){lcAskAuth()}
 else if(act==='lcpick'&&!PM.me){LC.pending=v;try{localStorage.setItem('lc.pending',v)}catch(x){}renderLC();lcAskAuth()}
 else if(act==='lcremind'){lcRemind()}
 else if(act==='ldsort'){LD.sort=v;renderLeaders()}
 else if(act==='wslot'){ITEMS.slot=v;renderWard()}
 else if(act==='wear'){if(b.getAttribute('aria-disabled')==='true'){const i=ITEMS.by[v];const m=$('ward-msg');if(m)m.textContent=i.how==='shop'?`${i.name} will be in the shop soon.`:`Locked: ${i.rule||'giveaway item'}.`;return}ITEMS.draft={...ITEMS.draft,[ITEMS.slot]:v||undefined};if(!v)delete ITEMS.draft[ITEMS.slot];renderWard()}
 else if(act==='wearreset'){ITEMS.draft={...ITEMS.cur};renderWard()}
 else if(act==='wearsave'){const {data,error}=await PM.sb.rpc('equip_avatar',{p:ITEMS.draft});if(error){const m=$('ward-msg');if(m){m.textContent=pmE(error);m.className='s'}return}ITEMS.cur=data;ITEMS.draft={...data};ITEMS.fresh=null;if(PM.prof)AVC[PM.prof.username]=data;renderWard();paintMeTab();ldLoad(true)}
 else if(act==='traffic'){const {data,error}=await PM.sb.rpc('admin_traffic',{p_days:+v||30});if(error){pmASay(pmE(error),'s');return}renderTraffic(data,+v||30)}
 else if(act==='giveitem'){const {error}=await PM.sb.rpc('admin_grant_item',{p_username:$('ad-giveuser').value.trim(),p_item:$('ad-giveitem').value});pmASay(error?pmE(error):'Item given.',error?'s':'b');if(!error)$('ad-giveuser').value=''}
 else if(act==='pclose'){$('pcard').close()}
 else if(act==='lcinstall'){lcInstall()}
 else if(act==='lcpick'){for(const x of document.querySelectorAll('[data-act=lcpick]'))x.disabled=true;const {data,error}=await PM.sb.rpc('survivor_pick',{p_direction:v});
  if(error)lcSay(pmE(error),'s');else{LC.msg=data.joined?`You're in Season ${LC.st.season.id}. Good luck.`:'Call saved.';LC.msgCls='b';LC.msgAt=Date.now();if(data.joined)addAlert('lcjoin',`You joined Candle Standing season ${LC.st.season.id}.`,'b');await lcLoad()}}
 else if(act==='lcsecond'){const {error}=await PM.sb.rpc('survivor_second_chance');if(error)lcSay(pmE(error),'s');else{LC.msg="You're back in. Make your call.";LC.msgCls='b';LC.msgAt=Date.now();await lcLoad()}}
 else if(act==='lcsharecall'){const st=LC.st;if(!st||!st.me||!st.me.next_pick)return;const text=lcCallText(st.me.next_pick,st.season.next_round),url=lcLink(),m=$('lc-callmsg');
  if(navigator.share){try{await navigator.share({text,url});if(m)m.textContent='Shared.'}catch(x){}}
  else{try{await navigator.clipboard.writeText(text+' '+url);if(m)m.textContent='Copied. Paste it anywhere.'}catch(x){if(m)m.textContent=text+' '+url}}}
 else if(act==='lccopy'){const t=v==='link'?$('lc-link').value:lcPost();try{await navigator.clipboard.writeText(t);$('lc-shmsg').textContent=v==='link'?'Invite link copied.':'Post text copied.'}catch(x){$('lc-shmsg').textContent=t}}
 else if(act==='lcshare'||act==='lcdl'){if(!LC.st)return;const blob=await new Promise(r=>$('lc-canvas').toBlob(r,'image/png'));const file=new File([blob],'last-call.png',{type:'image/png'});
  if(LC.ads.share_card&&PM.sb)PM.sb.rpc('ad_event',{p_slot:'share_card',p_kind:'view'});
  if(act==='lcshare'&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],text:lcPost()});$('lc-shmsg').textContent='Shared.'}catch(x){}}
  else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='last-call.png';document.body.appendChild(a);a.click();a.remove();$('lc-shmsg').textContent=act==='lcshare'?'Your device can\'t share images directly, so the image was downloaded. Post it with the copied text.':'Image downloaded.';if(act==='lcshare'){try{await navigator.clipboard.writeText(lcPost())}catch(x){}}}}
 else if(act==='lcprize'){const {error}=await PM.sb.rpc('admin_set_season_prize',{p_prize_extra:$('ad-sprize').value.trim(),p_sponsor:$('ad-ssponsor').value.trim()});pmASay(error?pmE(error):'Season prize saved.',error?'s':'b');await lcLoad()}
 else if(act==='adsave'){const box=document.querySelector(`[data-ad="${CSS.escape(v)}"]`),g=f=>box.querySelector(`[data-f=${f}]`);
  const {error}=await PM.sb.rpc('admin_set_ad',{p_slot:v,p_sponsor:g('sponsor').value.trim(),p_headline:g('headline').value.trim(),p_body:g('body').value.trim(),p_cta:g('cta').value.trim(),p_url:g('url').value.trim(),p_image_url:g('image_url').value.trim(),p_active:g('active').checked});
  pmASay(error?pmE(error):'Sponsor slot saved.',error?'s':'b');if(!error){document.activeElement.blur();await loadAds();pmAdmin()}}});
setInterval(()=>{const c=$('lc-clock');if(c&&LC.st&&LC.st.season.locks_at){if(new Date(LC.st.season.locks_at)<=Date.now()){LC.st.season.locks_at=null;lcLoad()}else c.textContent=lcClock(LC.st.season.locks_at)}},1000);
document.getElementById('main').addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;const act=b.dataset.act,v=b.dataset.v;
 if(act==='asset'){PM.sym=b.dataset.sym;pmSay('');renderPmAssets();renderPmForm()}
 else if(act==='dir'){PM.dir=v;renderPmForm()}
 else if(act==='mins'){PM.mins=+v;renderPmForm()}
 else if(act==='stake'){const t=PM.prof?PM.prof.tokens:1000;PM.stake=v==='max'?Math.min(1000,t):v==='half'?Math.max(10,Math.min(1000,Math.floor(t/2))):+v;renderPmForm()}
 else if(act==='mode'){PM.mode=v;PM.acctKey='';pmASay('');renderPmAcct()}
 else if(act==='logout'){await PM.sb.auth.signOut();PM.mode='login';PM.acctKey='';pmASay('');pmSay('')}
 else if(act==='daily'){await pmDaily()}
 else if(act==='oauth'){const {error}=await PM.sb.auth.signInWithOAuth({provider:v,options:{redirectTo:location.origin+location.pathname}});if(error)pmASay(pmE(error),'s')}
 else if(act==='delete'){if(($('pm-del').value||'').trim()!=='DELETE'){pmASay('Type DELETE in the box to confirm.','s');return}
  const {error}=await PM.sb.rpc('delete_my_account');if(error){pmASay(pmE(error),'s');return}await PM.sb.auth.signOut();PM.mode='login';PM.acctKey='';pmASay('Your account and all its data were deleted.','b')}
 else if(act==='adminref'){pmAdmin()}
 else if(act==='winst'){const {error}=await PM.sb.rpc('admin_set_winner_status',{p_id:+b.dataset.id,p_status:v});if(error)pmASay(pmE(error),'s');pmAdmin()}
 else if(act==='place'){if(PM.stake<10||PM.stake>1000){pmSay('Stake must be between 10 and 1,000 tokens.','s');return}PM.busy=true;renderPmForm();
  const {data,error}=await PM.sb.rpc('place_prediction',{p_symbol:PM.sym,p_direction:PM.dir,p_stake:PM.stake,p_minutes:PM.mins});PM.busy=false;
  if(error)pmSay(pmE(error),'s');else pmSay(`Call placed: ${PM.sym} ${PM.dir} at ${pmFmtP(+data.entry_price)}. Balance ${fmt(data.tokens)}.`,'b');await pmLoad()}});
document.getElementById('main').addEventListener('submit',async e=>{if(e.target.id!=='pm-auth')return;e.preventDefault();const f=new FormData(e.target),sb=PM.sb,back=location.origin+location.pathname;
 if(TURNSTILE_KEY&&PM.mode!=='newpass'&&$('pm-captcha')&&!capTok()){pmASay('Tick “Verify you are human” above, then try again.','s');return}
 try{if(PM.mode==='login'){const{error}=await sb.auth.signInWithPassword({email:f.get('email'),password:f.get('password'),options:{captchaToken:capTok()}});if(error)throw error;pmASay('')}
  else if(PM.mode==='signup'){const{data,error}=await sb.auth.signUp({email:f.get('email'),password:f.get('password'),options:{data:{username:f.get('username')},emailRedirectTo:back,captchaToken:capTok()}});if(error)throw error;
   if(!data.session){PM.mode='login';PM.acctKey='';pmASay('Check your email for a confirmation link, then log in here.','b');renderPmAcct()}}
  else if(PM.mode==='reset'){const{error}=await sb.auth.resetPasswordForEmail(f.get('email'),{redirectTo:back,captchaToken:capTok()});if(error)throw error;pmASay('If that email has an account, a reset link is on its way.','b')}
  else if(PM.mode==='newpass'){const{error}=await sb.auth.updateUser({password:f.get('password')});if(error)throw error;PM.mode='login';PM.acctKey='';pmASay('Password updated.','b');pmLoad()}
 }catch(err){pmASay(pmE(err),'s')}finally{try{if(window.turnstile&&capWidget!=null)turnstile.reset(capWidget)}catch(e){}}});
setInterval(()=>{if(!$('p-free').hidden){renderPmMine();const l=$('pz-left');if(l)l.textContent=pzLeft(PZ.type)}},1000);
$('pm-adq').addEventListener('input',()=>{if(PM.admin)pmAdmin()});
pmInit();

/* ---------- snapshot to paste into Claude ---------- */
function snapshot(){
 const r=(x,d=0)=>x==null||isNaN(x)?null:+(+x).toFixed(d),since=Date.now()-864e5,coin=c=>{const h=liqStats(c,36e5),d=liqStats(c,864e5);return{longs_1h_usd:r(h.L),shorts_1h_usd:r(h.Sh),longs_24h_seen_usd:r(d.L),shorts_24h_seen_usd:r(d.Sh)}};
 return JSON.stringify({taken:new Date().toString(),btc_price:r(S.price||(S.mids&&S.mids.BTC)),score:S.score,components:(S.comps||[]).map(x=>({name:x.k,score:r(x.s),detail:x.det.replace(/<[^>]+>/g,'')})),
  feeds:Object.fromEntries(Object.entries(S.feeds).map(([k,v])=>[k,v.st])),
  liquidations:Object.fromEntries(COINS.map(c=>[c,coin(c)])),
  order_book_imbalance_2pct:S.imb||null,technicals:{rsi_daily:r(T.rsiD,1),rsi_weekly:r(T.rsiW,1),macd_hist:r(T.hist,0),bollinger_pctB:r(T.pb,2),mayer:r(T.mayer,2),pi_cycle:r(T.pi,2),ma200w:r(T.w200),band_20w_21w:[r(T.w20),r(T.w21e)]},funding_by_exchange_pct_yr:Object.fromEntries(Object.entries(S.fund||{}).map(([k,v])=>[k,{funding:r(v.yr,1),oi_btc:r(v.oi)}])),options:S.opt?{put_call_oi:r(S.opt.pc,2),put_call_volume:r(S.opt.pcv,2),dvol:r(S.opt.dvol,1),dvol_7d_high:r(S.opt.dvolMax,1)}:null,coinbase_premium_pct:r(S.prem,3),stablecoins:S.stab?{supply_usd:r(S.stab.now),chg_7d_pct:S.stab.wk?r((S.stab.now/S.stab.wk-1)*100,2):null}:null,btc_dominance:S.glob?r(S.glob.dom,1):null,bottom_signals:S.bottomN,trend_confirmations:S.confN,chart:C.d.length?{close:r(C.d[C.d.length-1].c),ma50:r(C.d[C.d.length-1].m50),ma100:r(C.d[C.d.length-1].m100),ma200:r(C.d[C.d.length-1].m200),cycle_high:C.hi,cycle_low:C.lo,fibs:C.fibs.map(f=>({level:f.n,price:r(f.p)}))}:null,volume_spikes_7d:(S.spikes||[]).slice(0,15).map(b=>({time:new Date(b.t).toISOString(),exchange:b.ex,x_normal:r(b.mult,1),btc:r(b.v),move_pct:r((b.c/b.o-1)*100,2),taker_sell_pct:b.sell==null?null:r(b.sell*100)})),binance_taker_sell_24h_pct:r(S.sell24,1),dex:{hyperliquid_btc_whale_net_1h_usd:r(S.dexNet),spot_dex_24h_usd:S.llama?r(S.llama.total24h):null},funding_pct_per_year:S.perp?r(S.perp.fundYr,2):null,open_interest_btc:S.perp?r(S.perp.oiBtc):null,hash_ribbon:S.min?r(S.min.ribbon,3):null,next_difficulty_pct:S.min?r(S.min.next,2):null,fear_greed:S.fng,rainbow:S.rb||null,
  exchanges:{net_24h_btc:r(S.exNet,1),tracked_balance_btc:r(S.exBal),wallets:S.rich.filter(x=>typeOf(x.a)==='exchange').map(x=>{const f=S.exflow[x.a]||{};return{label:labelOf(x.a).l,balance:r(x.bal),in_24h:r(f.in1,1),out_24h:r(f.out1,1),net_7d:r(f.n7,1),rotated_24h:r(f.int1,0)}})},
  ledger_24h:S.ledger.filter(e=>e.t>=since).slice(0,60).map(e=>({time:new Date(e.t).toISOString(),wallet:labelOf(e.a)?labelOf(e.a).l:e.a,type:typeOf(e.a),change_btc:r(e.d,2),status:e.st})),
  biggest_7d_movers:[...S.rich].filter(x=>x.net7).sort((a,b)=>Math.abs(b.net7)-Math.abs(a.net7)).slice(0,10).map(x=>({wallet:labelOf(x.a)?labelOf(x.a).l:x.a,type:typeOf(x.a),balance:r(x.bal),net_7d:r(x.net7,1)}))},null,1)}
$('snap').addEventListener('click',async()=>{const t=snapshot(),b=$('snap'),o=$('snapout');
 try{await navigator.clipboard.writeText(t);b.textContent='Copied: paste it to Claude';o.hidden=true}catch(e){o.hidden=false;o.value=t;o.select();b.textContent='Select all and copy below'}
 setTimeout(()=>b.textContent='Copy for Claude',4000)});

/* ---------- start ---------- */
renderLedger();renderHistory();
setInterval(()=>{renderLiq();renderBooks()},1000);
setInterval(renderScore,15000);for(const ms of[2500,5000,8000])setTimeout(renderScore,ms);
setInterval(()=>slow().then(loadMiners),5*60*1000);
setInterval(loadOnchain,120000);
showPanel(location.hash.slice(1));renderAlerts();
loadDeriv();loadMiners();slow().then(()=>{loadMiners();loadDeriv()});loadOnchain();loadCM();setInterval(loadCM,3*36e5);
Promise.all([loadChart(),loadWeekly()]).then(renderTech);loadSpikes();loadLlama();loadPremium();loadSentiment();loadTickers();setInterval(loadTickers,20000);coinNote();
/* ================= rainbow chart: original 2014 curve and the 2022 redraw ================= */
const RB={pts:null,view:'both'};
const RB_NAMES=['Basically a Fire Sale','BUY!','Accumulate','Still cheap','HODL!','Is this a bubble?','FOMO intensifies','Sell. Seriously, SELL!','Maximum Bubble Territory'];
const RB_COL=['#2b3fbf','#3a7bd5','#25a59a','#4cb85c','#cfd84a','#f2c443','#f39a44','#e5603c','#b9271a'];
const RB_G=Date.UTC(2009,0,3),rbX=t=>Math.log((t-RB_G)/864e5);
function rbModel(a,b,from,to){const r=RB.pts.filter(p=>p.t>=from&&p.t<=to).map(p=>p.ly-(a*rbX(p.t)+b));const lo=Math.min(...r)-0.03,hi=Math.max(...r)+0.03;return{a,b,lo,hi,w:(hi-lo)/9}}
function rbFit(to){const P=RB.pts.filter(p=>p.t<=to);let n=P.length,sx=0,sy=0,sxx=0,sxy=0;for(const p of P){const x=rbX(p.t);sx+=x;sy+=p.ly;sxx+=x*x;sxy+=x*p.ly}const a=(n*sxy-sx*sy)/(n*sxx-sx*sx);return[a,(sy-a*sx)/n]}
function rbRead(m,t,price){const c=m.a*rbX(t)+m.b,res=Math.log10(price)-c,k=Math.floor((res-m.lo)/m.w);
 return{k,name:k<0?'Below the chart':k>8?'Above the chart':RB_NAMES[k],center:10**c,down:k>=0?10**(c+m.lo+Math.min(k,9)*m.w):10**(c+m.lo),up:k<9?10**(c+m.lo+Math.max(0,k+1)*m.w):null,res}}
async function loadRainbow(){try{const d=await j('https://api.blockchain.info/charts/market-price?timespan=all&format=json&cors=true&sampled=false');
 RB.pts=d.values.filter(v=>v.y>0&&v.x*1000>=Date.UTC(2010,7,17)).map(v=>({t:v.x*1000,p:v.y,ly:Math.log10(v.y)}));
 const T11=Date.UTC(2011,6,1),T14=Date.UTC(2014,9,22),T22=Date.UTC(2022,10,21);
 RB.v1=rbModel(2.9065,-19.493,T11,T14);const[a,b]=rbFit(T22);RB.v2=rbModel(a,b,T11,T22);
 const rs=RB.pts.filter(p=>p.t>=T11).map(p=>[p.ly-(a*rbX(p.t)+b),p.t]),mn=rs.reduce((m,r)=>r[0]<m[0]?r:m),last=rs[rs.length-1];RB.v2low=last[0]<=mn[0]+0.02;RB.v2lowDate=new Date(mn[1]).toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'});renderRainbow()}catch(e){S.errs.add('rainbow (blockchain.com)')}}
function renderRainbow(){if(!RB.pts)return;const px=curPx()||RB.pts[RB.pts.length-1].p,now=Date.now(),r1=rbRead(RB.v1,now,px),r2=rbRead(RB.v2,now,px);
 S.rb={original_2014:{band:r1.name,center:Math.round(r1.center)},redraw_2022:{band:r2.name,center:Math.round(r2.center),next_band_up:r2.up&&Math.round(r2.up),band_floor:Math.round(r2.down)}};
 const f=v=>v==null?'–':'$'+fmt(v),bandc=r=>r.k<0?'s':r.k>8?'s':r.k<=3?'b':r.k>=6?'s':'';
 $('rbkpis').innerHTML=[['Original (2014 curve)',`<span class="${bandc(r1)}">${r1.name}</span>`,`curve centre ${f(r1.center)}`],['2022 redraw',`<span class="${bandc(r2)}">${r2.name}</span>`,`centre ${f(r2.center)}`],
  ...(r2.k<0?[['Back inside the 2022 rainbow at',f(r2.up),`${sgn((r2.up/px-1)*100,1)}% from here`],['Furthest below since 2011?',RB.v2low?'<span class="s">Yes</span>':'No',`lowest vs trend ${RB.v2lowDate||''}`]]:[['Redraw: next band up',r2.up?f(r2.up):'–',r2.up?`${sgn((r2.up/px-1)*100,1)}% away`:''],['Redraw: band floor',f(r2.down),`${sgn((r2.down/px-1)*100,1)}% away`]])].map(([k,v,n])=>`<div class="kpi"><b style="font-size:18px">${v}</b><span>${k}${n?' · '+n:''}</span></div>`).join('');
 chip('rb',`2014: ${r1.k<0?'below':r1.name} · 2022: ${r2.name}`);
 $('rbbtns').innerHTML=[['both','Both'],['v1','Original only'],['v2','2022 redraw only']].map(([k,l])=>`<button data-rb="${k}" aria-pressed="${RB.view===k}">${l}</button>`).join('');
 $('rbleg').innerHTML=RB_NAMES.map((n,i)=>`<span><i style="background:${RB_COL[i]}"></i>${n}</span>`).reverse().join('');
 const s1=$('rb-v1').closest('.split>div'),s2=$('rb-v2').closest('.split>div');s1.hidden=RB.view==='v2';s2.hidden=RB.view==='v1';s1.parentElement.style.gridTemplateColumns=RB.view==='both'?'':'minmax(0,1fr)';
 drawRainbow($('rb-v1'),RB.v1,px);drawRainbow($('rb-v2'),RB.v2,px)}
function drawRainbow(svg,m,px){const W=svg.clientWidth,H=svg.clientHeight;if(!W||!RB.pts)return;
 const t0=Date.UTC(2010,7,17),t1=Date.now()+365*864e5,pl=46,pr=8,pt=8,pb=20,yl=-1.5,yh=Math.max(7,m.a*rbX(t1)+m.b+m.hi+0.2);
 const X=t=>pl+(t-t0)/(t1-t0)*(W-pl-pr),Y=v=>pt+(yh-v)/(yh-yl)*(H-pt-pb),cl=v=>Math.max(yl,Math.min(yh,v));
 const ts=[];for(let t=t0;t<=t1;t+=30*864e5)ts.push(t);ts.push(t1);
 let g='';for(let k=0;k<9;k++){const lo=ts.map(t=>`${X(t).toFixed(1)},${Y(cl(m.a*rbX(t)+m.b+m.lo+k*m.w)).toFixed(1)}`),hi=ts.slice().reverse().map(t=>`${X(t).toFixed(1)},${Y(cl(m.a*rbX(t)+m.b+m.lo+(k+1)*m.w)).toFixed(1)}`);g+=`<polygon points="${lo.concat(hi).join(' ')}" fill="${RB_COL[k]}" opacity=".55"/>`}
 for(let e=-1;e<=Math.floor(yh);e++)if(e%2===0||W>520)g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(e)}" y2="${Y(e)}" stroke="currentColor" opacity=".12"/><text x="${pl-4}" y="${Y(e)+4}" font-size="10" text-anchor="end" fill="currentColor" opacity=".7">${e<0?'$0.1':e===0?'$1':e<3?'$'+10**e:e<6?'$'+10**(e-3)+'K':'$'+10**(e-6)+'M'}</text>`;
 for(let y=2011;y<=new Date(t1).getUTCFullYear();y+=W<520?3:2)g+=`<text x="${X(Date.UTC(y,0,1))}" y="${H-5}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".7">${y}</text>`;
 const step=Math.max(1,Math.floor(RB.pts.length/700));let pts='';for(let i=0;i<RB.pts.length;i+=step)pts+=`${X(RB.pts[i].t).toFixed(1)},${Y(RB.pts[i].ly).toFixed(1)} `;pts+=`${X(Date.now()).toFixed(1)},${Y(Math.log10(px)).toFixed(1)}`;
 g+=`<polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="${X(Date.now())}" cy="${Y(Math.log10(px))}" r="4" fill="currentColor"/>`;
 const T22=Date.UTC(2022,10,21);if(svg.id==='rb-v2')g+=`<line x1="${X(T22)}" x2="${X(T22)}" y1="${pt}" y2="${H-pb}" stroke="currentColor" stroke-dasharray="3 3" opacity=".5"/><text x="${X(T22)-4}" y="${pt+12}" font-size="10" text-anchor="end" fill="currentColor">redrawn here</text>`;
 svg.innerHTML=g}
new ResizeObserver(()=>{if(RB.pts){drawRainbow($('rb-v1'),RB.v1,curPx()||RB.pts[RB.pts.length-1].p);drawRainbow($('rb-v2'),RB.v2,curPx()||RB.pts[RB.pts.length-1].p)}}).observe($('rb-v2'));
$('rbbtns').addEventListener('click',e=>{const b=e.target.closest('[data-rb]');if(!b)return;RB.view=b.dataset.rb;renderRainbow()});
loadRainbow();setInterval(loadRainbow,6*3600e3);setInterval(()=>{if(!$('p-technicals').hidden)renderRainbow()},30000);
setInterval(()=>{Promise.all([loadChart(),loadWeekly()]).then(renderTech);loadSpikes();loadLlama();loadSentiment();loadMiners()},10*60*1000);setInterval(loadDeriv,60000);setInterval(loadPremium,30000);

// ---------- social unlock: a free cosmetic for following and sharing on X ----------
const UNLOCK={code:'x1',post:'2130062104157622417',ends:'Sun, Dec 13, 7 PM ET'},UL_KEY='cs.unlock.'+UNLOCK.code;
const ulDone=()=>{try{return JSON.parse(localStorage.getItem(UL_KEY)||'[]')}catch(e){return[]}};
function ulMark(k){const d=ulDone();if(!d.includes(k)){d.push(k);try{localStorage.setItem(UL_KEY,JSON.stringify(d))}catch(e){}}setTimeout(renderUnlock,400)}
function openUnlock(){const b=$('unlock');if(!b)return;b.hidden=false;document.body.classList.add('ulopen');renderUnlock();setTimeout(()=>{const h=$('ul-h');if(h)h.focus()},50)}
function closeUnlock(quiet){const b=$('unlock');if(!b||b.hidden)return;b.hidden=true;document.body.classList.remove('ulopen');if(!quiet&&location.hash==='#unlock')location.hash='play'}
function renderUnlock(){const b=$('unlock');if(!b||b.hidden)return;const d=ulDone(),me=!!PM.me,name=PM.prof?PM.prof.username:'',P=UNLOCK.post,u=encodeURIComponent;
 const have=ITEMS.owned&&ITEMS.owned.has('a_horn'),look={...(ITEMS.cur||{body:'b_mint',outfit:'o_tee'}),acc:'a_horn',title:'t_signal'};
 const post=P?`https://x.com/CandleStanding/status/${P}`:'https://x.com/CandleStanding';
 const steps=[['acct',me?`Signed in as <b>${esc(name)}</b>`:'Create a free Candle Standing account',me?'':'<button class="pri" data-ula="acct">Create account</button>',me],
  ['follow','Follow @CandleStanding on X',`<a class="btnlink" target="_blank" rel="noopener" data-ul="follow" href="https://x.com/intent/follow?screen_name=CandleStanding">Follow</a>`],
  ['like','Like the drop post',`<a class="btnlink" target="_blank" rel="noopener" data-ul="like" href="${P?`https://x.com/intent/like?tweet_id=${P}`:post}">Like</a>`],
  ['repost','Repost it',`<a class="btnlink" target="_blank" rel="noopener" data-ul="repost" href="${P?`https://x.com/intent/retweet?tweet_id=${P}`:post}">Repost</a>`],
  ['reply','Reply with your username',`<a class="btnlink" target="_blank" rel="noopener" data-ul="reply" href="${P?`https://x.com/intent/post?in_reply_to=${P}&text=${u(`Unlocked mine 📣 My Candle Standing username: ${name||'…'}`)}`:post}">Reply</a>`]];
 const ok=k=>k==='acct'?me:d.includes(k),all=steps.every(([k])=>ok(k)),left=steps.filter(([k])=>!ok(k)).length;
 b.innerHTML=`<div class="ulcard"><button class="ulx" data-ula="close" aria-label="Close">✕</button>
  <p class="ulkick">Free drop · until ${UNLOCK.ends}</p><h2 id="ul-h" tabindex="-1">${have?'Unlocked':'Unlock the Hype Megaphone'}</h2>
  <div class="ulprev">${fig(look,128)}<div><span class="ttl">Signal</span><p class="note">A megaphone for your player figure and the Signal title next to your name. Cosmetic only: it never changes lives, odds or prizes.</p></div></div>
  ${have?`<p>It's yours. Wear it now, then make today's call.</p><div class="actions"><button class="pri" data-ula="wear">Wear it now</button><a class="btnlink" href="#play" data-ula="play">Make today's call</a></div><p class="note" id="ul-msg" role="status"></p>`
  :`<ol class="ulsteps">${steps.map(([k,t,btn])=>`<li class="${ok(k)?'done':''}"><span class="ulck" aria-hidden="true">${ok(k)?'✓':''}</span><span class="ult">${t}</span>${ok(k)?'<span class="note">Done</span>':btn}</li>`).join('')}</ol>
  <button class="pri ulgo" data-ula="claim" ${all?'':'disabled'}>${all?'Claim my megaphone':`${left} step${left===1?'':'s'} to go`}</button><p class="note" id="ul-msg" role="status"></p>`}
  </div>`}
window.renderUnlock=renderUnlock;window.closeUnlock=closeUnlock;
$('unlock').addEventListener('click',async e=>{const l=e.target.closest('[data-ul]');if(l){ulMark(l.dataset.ul);return}
 const t=e.target.closest('[data-ula]');if(e.target===$('unlock')){closeUnlock();return}if(!t)return;const a=t.dataset.ula,m=$('ul-msg');
 if(a==='close')closeUnlock();
 else if(a==='play'){closeUnlock(true)}
 else if(a==='acct'){try{localStorage.setItem('cs.unlock.back','1')}catch(x){}closeUnlock(true);history.replaceState(null,'','#play');lcAskAuth('signup')}
 else if(a==='claim'){t.disabled=true;const {error}=await PM.sb.rpc('claim_unlock',{p_code:UNLOCK.code});if(error){if(m){m.textContent=pmE(error);m.className='note s'}t.disabled=false;return}await loadMyItems();renderUnlock()}
 else if(a==='wear'){t.disabled=true;const {data,error}=await PM.sb.rpc('equip_avatar',{p:{...(ITEMS.cur||{}),acc:'a_horn',title:'t_signal'}});if(error){if(m){m.textContent=pmE(error);m.className='note s'}t.disabled=false;return}
  ITEMS.cur=data;ITEMS.draft={...data};if(PM.prof)AVC[PM.prof.username]=data;renderWard();paintMeTab();if(m){m.textContent='You\'re wearing it. Everyone sees it next to your name.';m.className='note b'}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('unlock').hidden)closeUnlock()});
}
