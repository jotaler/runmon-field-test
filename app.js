{
// ===== 런몬 필드 테스트 =====
const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY = 'runmon-field-v1', V = '?v=22';
const MULT = {'입문':1,'쉬움':1,'보통':1.15,'어려움':1.3};
const jo = (w,a,b) => w+((w.charCodeAt(w.length-1)-0xAC00)%28?a:b); // 받침이 있으면 a
const STAGE = ['아기','성장','완전체'];
const ITEM_AT = [.25,.55,.85];
const fresh = () => ({mons:{},items:{},runs:[],coins:0,egg:0,hatched:0,quest:{},badges:[],equip:{},partner:null,days:[]});
let C = [], S = load(), R = null, sim = null, toastT = 0, maps = {};

function load(){ let d; try { d=Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)||'{}')); } catch(e){ d=fresh(); }
  d.days=[...new Set([...d.days, ...d.runs.filter(r=>r.dist>=300&&r.mode!=='sim').map(r=>r.date)])].sort(); return d; } // 예전 기록의 달린 날도 연속 기록에 넣는다
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }
function toast(t){ const el=$('#toast'); el.textContent=t; el.classList.add('on'); clearTimeout(toastT); toastT=setTimeout(()=>el.classList.remove('on'),2600); }
function say(t){ try { if(!S.voiceOff && 'speechSynthesis' in window){ const u=new SpeechSynthesisUtterance(t); u.lang='ko-KR'; u.rate=1.05; speechSynthesis.cancel(); speechSynthesis.speak(u);} } catch(e){} }
function buzz(p){ try{ navigator.vibrate && navigator.vibrate(p); }catch(e){} }
const fmtT = s => { s=Math.max(0,Math.round(s)); const h=s/3600|0, m=(s%3600)/60|0, x=s%60; return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0'); };
const fmtP = (sec,m) => m<50 ? '-' : (()=>{ const p=sec/(m/1000); return (p/60|0)+"'"+String(Math.round(p%60)).padStart(2,'0')+'"'; })();
const today = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
function weekKey(d=new Date()){ const t=new Date(d.getFullYear(),d.getMonth(),d.getDate()); const day=(t.getDay()+6)%7; t.setDate(t.getDate()-day+3); const y=t.getFullYear(); const f=new Date(y,0,4); return y+'-W'+String(1+Math.round(((t-f)/864e5-3+((f.getDay()+6)%7))/7)).padStart(2,'0'); }
function hot(){ const w=weekKey(), n=[...w].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7); const a=n%C.length, b=(a+1+(n>>>8)%(C.length-1))%C.length; return [C[a].id,C[b].id]; }

// ----- 좌표 계산 -----
const R0 = 6371000, rad = d => d*Math.PI/180;
function hav(a,b){ const dl=rad(b[0]-a[0]), dn=rad(b[1]-a[1]); const h=Math.sin(dl/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dn/2)**2; return 2*R0*Math.asin(Math.sqrt(h)); }
function proj(o){ const k=Math.cos(rad(o[0])); return p => [rad(p[1]-o[1])*R0*k, rad(p[0]-o[0])*R0]; }
function unproj(o){ const k=Math.cos(rad(o[0])); return xy => [o[0]+xy[1]/R0*180/Math.PI, o[1]+xy[0]/(R0*k)*180/Math.PI]; }
function build(path){ // 누적 거리, 체크포인트
  const P=proj(path[0]), xy=path.map(P), cum=[0];
  for(let i=1;i<xy.length;i++) cum.push(cum[i-1]+Math.hypot(xy[i][0]-xy[i-1][0],xy[i][1]-xy[i-1][1]));
  const L=cum[cum.length-1], n=Math.max(8,Math.round(L/200)), cps=[];
  for(let k=1;k<=n;k++){ const d=L*k/n; cps.push({d,xy:at(xy,cum,d)}); }
  return {P,xy,cum,L,cps};
}
function at(xy,cum,d){ let i=1; while(i<cum.length-1&&cum[i]<d) i++; const t=(d-cum[i-1])/((cum[i]-cum[i-1])||1); return [xy[i-1][0]+(xy[i][0]-xy[i-1][0])*t, xy[i-1][1]+(xy[i][1]-xy[i-1][1])*t]; }
function near(g,p){ let best=1e9, along=0; for(let i=1;i<g.xy.length;i++){ const a=g.xy[i-1], b=g.xy[i], dx=b[0]-a[0], dy=b[1]-a[1], l2=dx*dx+dy*dy||1; let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l2; t=Math.max(0,Math.min(1,t)); const q=[a[0]+dx*t,a[1]+dy*t], d=Math.hypot(p[0]-q[0],p[1]-q[1]); if(d<best){ best=d; along=g.cum[i-1]+Math.sqrt(l2)*t; } } return {off:best,along}; }
function segD(p,a,b){ const dx=b[0]-a[0], dy=b[1]-a[1], l2=dx*dx+dy*dy; let t=l2?((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l2:0; t=Math.max(0,Math.min(1,t)); return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t); }
function localPath(c, here, km){ // 코스 모양을 내 위치로 옮기고 줄이기
  const g=build(c.path), s=km*1000/g.L, U=unproj(here);
  return g.xy.map(p=>U([p[0]*s,p[1]*s]));
}

// ----- 도트 몬스터 -----
const spriteCache = {};
function mix(a,b,t){ const h=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)); const A=h(a),B=h(b); return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join(''); }
let ART=null, ATLAS=null, GEARIMG=null; const WEAR={}; // 몬스터 96칸 도트 시트, 머리·목 장비, 옷 입은 모습
const GEAR={'비니':'head','선장 모자':'head','네온 헤드밴드':'head','리본 핀':'head','수영 고글':'head','황금 왕관':'head','별빛 헤일로':'head',
  '나비 넥타이':'neck','가죽 초커':'neck','야광 밴드':'neck','기타 피크 목걸이':'neck','스마트워치':'neck','방울 목걸이':'neck',
  '야구 점퍼':'body','데님 재킷':'body','후드티':'body','하와이안 셔츠':'body','한복 조끼':'body','앞치마':'body','망토':'body','별 망토':'body'};
const pic = src => new Promise(ok=>{ const im=new Image(); im.onload=()=>ok(im); im.onerror=()=>ok(null); im.src=src; });
async function loadWear(id){ if(!ART||!ART.wear.length||WEAR[id]!==undefined) return; WEAR[id]=null; WEAR[id]=await pic('wear/'+id+'.png'+V); for(const k in spriteCache) if(k.startsWith(id)) delete spriteCache[k]; }
function icon(name,size=32){ const i=ART&&ART.items[name]; return i===undefined||!ART?'':`<i class="it" style="width:${size}px;height:${size}px;background-size:auto ${size}px;background-position:-${i*size}px 0" aria-hidden="true"></i>`; }
const rar = c => ART&&ART.mons[c.id]?ART.mons[c.id].rar:1, no = c => String(ART&&ART.mons[c.id]?ART.mons[c.id].no:0).padStart(3,'0');
const RAR=['','일반','희귀','영웅','전설']; const RC=['#9FB2D6','#57D9C3','#D08CFF','#FFCF52'];
const scene = c => `scene/${c.id}.webp`;
function sprite(c, stage=1, eq){
  if(eq===undefined||eq===null) eq=S.equip[c.id]||{};
  const k=c.id+stage+JSON.stringify(eq); if(spriteCache[k]) return spriteCache[k];
  const a=ART&&ART.mons[c.id];
  if(a&&ATLAS){ const N=96, cv=document.createElement('canvas'); cv.width=cv.height=N; const x=cv.getContext('2d'), w=eq.body&&WEAR[c.id], bi=w?ART.wear.indexOf(eq.body):-1;
    if(bi>=0) x.drawImage(w,bi*N,(stage-1)*N,N,N,0,0,N,N); else x.drawImage(ATLAS,(stage-1)*N,(a.no-1)*N,N,N,0,0,N,N);
    const at=a.at&&a.at[stage-1]; if(at&&GEARIMG) ['neck','head'].forEach(sl=>{ const g=eq[sl]&&ART.gear[eq[sl]], p=at[sl]; if(!g||!p) return; // p=[x, y, 폭]
      const zi=ART.sizes.reduce((b,z,i)=>Math.abs(z-p[2]*g.w)<Math.abs(ART.sizes[b]-p[2]*g.w)?i:b,0), z=ART.sizes[zi], M=ART.sizes[ART.sizes.length-1];
      x.drawImage(GEARIMG,g.i*M,zi*M,z,z,Math.round(p[0]-z/2),Math.max(g.h[zi]-z,Math.round(p[1]-z+g.h[zi]*g.dy)),z,z); });
    return spriteCache[k]=cv.toDataURL(); }
  const rows=c.pix, H=rows.length, W=Math.max(...rows.map(r=>r.length)), N=Math.max(W,H)+2, cv=document.createElement('canvas'); cv.width=cv.height=N;
  const x=cv.getContext('2d'), [b,d]=c.col, pal={o:stage===3?'#7C4A03':'#140F1C',d,h:mix(b,'#FFFFFF',.35),b,s:mix(b,d,.45)};
  const ox=(N-W)/2|0, oy=N-H-1;
  rows.forEach((r,j)=>{ for(let i=0;i<r.length;i++){ const ch=r[i]; if(ch==='.') continue; x.fillStyle=pal[ch]||ch; x.fillRect(ox+i,oy+j,1,1);} });
  if(stage===3){ x.fillStyle='#FACC15'; const cx=ox+(W/2|0); [[cx-2,0],[cx,0],[cx+2,0],[cx-2,1],[cx-1,1],[cx,1],[cx+1,1],[cx+2,1]].forEach(([a,bb])=>x.fillRect(a,bb,1,1)); }
  return spriteCache[k]=cv.toDataURL();
}
const stageOf = m => !m ? 1 : (m.comp>=10||levelOf(m.exp)>=12) ? 3 : (m.comp>=3||levelOf(m.exp)>=5) ? 2 : 1;
const levelOf = exp => 1+Math.floor(Math.sqrt(exp/40));
const lvFrac = exp => { const l=levelOf(exp), a=40*(l-1)**2, b=40*l**2; return (exp-a)/(b-a); };
function monName(c,m){ return (m&&m.shiny?'별빛 ':'')+c.mon+(stageOf(m)>1?' · '+STAGE[stageOf(m)-1]:''); }
function shapeSVG(path,stroke='#FB923C',w=4){ const g=build(path), xs=g.xy.map(p=>p[0]), ys=g.xy.map(p=>p[1]); const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys), s=88/Math.max(x1-x0,y1-y0); const pts=g.xy.map(p=>((p[0]-x0)*s+6+(88-(x1-x0)*s)/2).toFixed(1)+','+((y1-p[1])*s+6+(88-(y1-y0)*s)/2).toFixed(1)).join(' '); return `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><polyline points="${pts}" pathLength="1" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/></svg>`; }


// ----- 계속 달릴 이유: 파트너, 연속 기록, 일일 퀘스트, 알, 배지, 코인 -----
const EGG_KM = 3;
const seed = str => [...str].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7);
function dayStreak(){ const set=new Set(S.days); let n=0, d=new Date(); const k=t=>t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');
  if(!set.has(k(d))) d.setDate(d.getDate()-1); while(set.has(k(d))){ n++; d.setDate(d.getDate()-1); } return n; }
const kmOf = r => r.mode==='sim' ? 0 : r.dist/1000; // 가상 달리기는 연속 기록·알·퀘스트·거리 배지에 안 들어감
const QPOOL = [
  {id:'km1', t:'오늘 1km 달리기', c:30, f:rs=>[rs.reduce((a,r)=>a+kmOf(r),0),1], u:'km'},
  {id:'km3', t:'오늘 3km 달리기', c:70, f:rs=>[rs.reduce((a,r)=>a+kmOf(r),0),3], u:'km'},
  {id:'course', t:'코스 1개 완주하기', c:50, f:rs=>[rs.filter(r=>r.complete).length,1]},
  {id:'cp', t:'체크포인트 15개 지나기', c:40, f:rs=>[rs.reduce((a,r)=>a+(+String(r.cps||'0').split('/')[0]||0),0),15]},
  {id:'msn', t:'도망치는 몬스터 미션 성공', c:50, f:rs=>[rs.filter(r=>r.msn).length,1]},
  {id:'two', t:'달리기 2번 하기', c:40, f:rs=>[rs.filter(r=>r.dist>=300).length,2]},
  {id:'hot', t:'출몰 지역 코스 완주', c:80, f:rs=>[rs.filter(r=>r.complete&&r.hot).length,1]},
  {id:'early', t:'오전 9시 전에 달리기', c:50, f:rs=>[rs.filter(r=>r.hour<9&&r.dist>=300).length,1]},
  {id:'pb', t:'아무 코스나 최고 기록 깨기', c:60, f:rs=>[rs.filter(r=>r.pb).length,1]}];
function todayQ(){ const n=seed(today()), km=QPOOL[n%2], rest=QPOOL.slice(2), a=rest[(n>>>3)%rest.length], b=rest.filter(q=>q!==a)[(n>>>7)%(rest.length-1)]; return [km,a,b]; }
function qState(){ if(S.quest.date!==today()) S.quest={date:today(),got:[]}; const rs=S.runs.filter(r=>r.date===today()&&r.mode!=='sim'); return todayQ().map(q=>{ const [cur,goal]=q.f(rs); return {...q,cur:Math.min(cur,goal),goal,done:cur>=goal,got:S.quest.got.includes(q.id)}; }); }
const totalKm = () => S.runs.reduce((a,r)=>a+kmOf(r),0);
const BADGES = [
  {id:'first', t:'첫 완주', d:'코스를 처음 완주', f:()=>S.runs.some(r=>r.complete)},
  {id:'mon3', t:'수집가', d:'몬스터 3종', f:()=>Object.keys(S.mons).length>=3},
  {id:'mon5', t:'도감 박사', d:'몬스터 5종', f:()=>Object.keys(S.mons).length>=5},
  {id:'mon10', t:'서울 정복자', d:'몬스터 10종', f:()=>Object.keys(S.mons).length>=10},
  {id:'km10', t:'10km 클럽', d:'누적 10km', f:()=>totalKm()>=10},
  {id:'km42', t:'풀코스 거리', d:'누적 42.195km', f:()=>totalKm()>=42.195},
  {id:'km100', t:'100km 레전드', d:'누적 100km', f:()=>totalKm()>=100},
  {id:'st3', t:'3일 연속', d:'3일 연속 달리기', f:()=>dayStreak()>=3},
  {id:'st7', t:'일주일 연속', d:'7일 연속 달리기', f:()=>dayStreak()>=7},
  {id:'evo2', t:'첫 진화', d:'성장 단계 도달', f:()=>Object.values(S.mons).some(m=>stageOf(m)>=2)},
  {id:'evo3', t:'완전체', d:'완전체 도달', f:()=>Object.values(S.mons).some(m=>stageOf(m)>=3)},
  {id:'shiny', t:'반짝반짝', d:'별빛 몬스터 획득', f:()=>Object.values(S.mons).some(m=>m.shiny)},
  {id:'egg', t:'부화 성공', d:'알 첫 부화', f:()=>S.hatched>=1},
  {id:'dawn', t:'새벽 러너', d:'오전 7시 전 달리기', f:()=>S.runs.some(r=>r.hour<7&&r.dist>=300)},
  {id:'night', t:'야간 러너', d:'밤 9시 이후 달리기', f:()=>S.runs.some(r=>r.hour>=21&&r.dist>=300)},
  {id:'dress', t:'패셔니스타', d:'몬스터에게 옷 입히기', f:()=>Object.values(S.equip).some(e=>e&&(e.head||e.neck||e.body))}];
const SETS = [{t:'강남 네온단',ids:['S001','S057','R03','G01','G03']},{t:'한강 물결단',ids:['S003','R01','S023']},{t:'밤거리 악단',ids:['S015','R02','S040','S005']},{t:'숲과 언덕단',ids:['S016','S017','S031','R04','G02']}];
SETS.forEach((x,i)=>BADGES.push({id:'set'+i,t:x.t,d:`${x.ids.length}종 모두 모으기`,c:200,f:()=>x.ids.every(k=>S.mons[k])}));
const RARE = ['황금 왕관','별빛 헤일로','별 망토','방울 목걸이'];
function hatch(){ const n=Math.random(), pool=Object.keys(GEAR).filter(k=>!RARE.includes(k));
  let got; if(n<.25){ got=RARE[Math.random()*RARE.length|0]; } else if(n<.6){ got=pool[Math.random()*pool.length|0]; } else if(n<.85){ got='레벨업 젤리'; S.items[got]=(S.items[got]||0)+1; } else { S.coins+=100; S.hatched++; return '런 코인 100개'; }
  S.items[got]=(S.items[got]||0)+1; S.hatched++; return got; }
// 모든 달리기(완주 아니어도) 뒤에 부르는 보상 정산. 보상 줄 목록을 돌려준다
function award(run){
  const out=[], km=kmOf(run);
  if(run.dist>=300 && run.mode!=='sim' && !S.days.includes(run.date)){ S.days.push(run.date); if(S.days.length>400) S.days=S.days.slice(-400); }
  const sk=run.mode==='sim'?run.dist/2000:km; // 가상은 코인·파트너만 절반
  const coin=Math.floor(sk*10); if(coin){ S.coins+=coin; out.push(`런 코인 +${coin} (1km당 10${run.mode==='sim'?', 가상 ½':''})`); }
  const pm=S.partner&&S.mons[S.partner]; if(pm&&sk>=.1){ const g=Math.round(sk*25), c=C.find(x=>x.id===S.partner); const st0=stageOf(pm); pm.exp+=g; out.push(`파트너 ${c?c.mon:''} 경험치 +${g}`); if(stageOf(pm)>st0) out.push(`파트너가 ${STAGE[stageOf(pm)-1]} 모습으로 진화했어요!`); }
  S.egg+=km; while(S.egg>=EGG_KM){ S.egg-=EGG_KM; out.push(`알이 부화했어요! → ${hatch()}`); }
  qState().forEach(q=>{ if(q.done&&!q.got){ S.quest.got.push(q.id); S.coins+=q.c; out.push(`퀘스트 완료: ${q.t} +${q.c}코인`); } });
  if(S.quest.got.length===3 && !S.quest.bonus){ S.quest.bonus=1; S.items['레벨업 젤리']=(S.items['레벨업 젤리']||0)+1; out.push('오늘 퀘스트 전부 완료! 레벨업 젤리 +1'); }
  const ds=dayStreak(); if(ds>=2&&run.dist>=300) out.push(`${ds}일 연속 달리는 중`);
  if(run.mode==='sim'&&run.dist) out.push('가상 달리기는 연속 기록·알·퀘스트에 들어가지 않아요');
  BADGES.forEach(b=>{ if(!S.badges.includes(b.id)&&b.f()){ const bc=b.c||50; S.badges.push(b.id); S.coins+=bc; out.push(`배지 획득: ${b.t} +${bc}코인`); } });
  return out;
}
function mood(){ const last=S.runs.find(r=>r.dist>=300); if(!last) return ['처음 만났어요. 같이 달려 볼까요?','']; const d=Math.round((new Date(today())-new Date(last.date))/864e5);
  return d<=0?['오늘 같이 달려서 신났어요!','happy']:d===1?['내일도 같이 달려요!','']:d<=3?[`${d}일째 기다리는 중… 산책이라도 가요`,'sad']:[`${d}일째 시무룩해요. 짧게라도 달려요!`,'sad']; }

// ----- 화면 전환 -----
function show(id){ document.querySelectorAll('#app>section').forEach(s=>s.classList.toggle('hide',s.id!==id)); document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.go===id)); $('#nav').classList.toggle('hide',id==='run'); window.scrollTo(0,0); }
function weekStats(){ const w=weekKey(), wk={}; S.runs.filter(r=>r.complete).forEach(r=>{ const k=weekKey(new Date(r.date+'T12:00')); wk[k]=(wk[k]||0)+1; }); let streak=0, d=new Date(); if((wk[w]||0)<3) d.setDate(d.getDate()-7); while((wk[weekKey(d)]||0)>=3){ streak++; d.setDate(d.getDate()-7); } return {n:wk[w]||0, streak}; }

const NAVI={home:'M5 1h2v1h1v1h1v1h1v1h1v6H7V8H5v3H1V5h1V4h1V3h1V2h1z',courses:'M2 1h3v1h1v3H5v1H2V5H1V2h1zM3 7h1v2h4V8H6V7H5h4v1h1v3H3zM8 2h3v3H8z',dex:'M1 1h5v10H1zM7 2h4v9H7zM2 3v3h3V3z',bag:'M4 0h4v1h1v2h2v8H1V3h2V1h1zM5 2v1h2V2zM4 5v2h4V5z',chat:'M1 1h10v8H6v1H5v1H3V9H1zM3 4v2h1V4zM5 4v2h2V4zM8 4v2h1V4z'};
document.querySelectorAll('nav button').forEach(b=>b.insertAdjacentHTML('afterbegin',`<svg viewBox="0 0 12 12" width="24" height="24" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="${NAVI[b.dataset.go]}"/></svg>`));
function top(){ return `<div class="hud"><span class="pill">${icon('런 코인',20)}<b>${S.coins}</b><span class="vh">코인</span></span><span class="pill">${icon('연속',20)}<b>${dayStreak()}일</b><span class="vh">연속</span></span></div>`; }
const gems = n => `<span class="gems" aria-label="${RAR[n]}">${'<i></i>'.repeat(n)}</span>`;
const mimg = (c,m,st,cls='') => `<img class="px ${cls}${m&&m.shiny?' shiny':''}${m?'':' sil'}" alt="" src="${sprite(c,st||stageOf(m),m?undefined:{})}">`;
// 수집 카드: 희귀도가 테두리 색, 지역 풍경이 배경. 못 잡은 몬스터는 실루엣
function tcard(c,m,big,st){ const r=rar(c); return `<div class="tc r${r}${big?' big':''}${m?'':' lock'}${m&&m.shiny?' star':''}"><div class="tcin"><img class="px sc" alt="" src="${scene(c)}" loading="lazy">${mimg(c,m,st,'mo')}<div class="holo"></div>
  <div class="tct"><span>${no(c)}</span>${gems(r)}</div><div class="tcb"><b>${m?esc(c.mon):'???'}</b><span>${m?'Lv.'+levelOf(m.exp):esc(c.area.replace(/역? 일대/,''))}</span></div></div></div>`; }
function evoLine(m){ const st=stageOf(m); if(st===3) return '완전체 달성'; const nc=st===1?3:10, nl=st===1?640:4840; return `${STAGE[st]}까지 완주 ${Math.max(1,nc-m.comp)}번 또는 경험치 ${nl-m.exp}`; }
const evoFrac = m => { const st=stageOf(m); return st===3?1:Math.max(m.comp/(st===1?3:10), m.exp/(st===1?640:4840)); };

function home(){
  if(!S.partner||!S.mons[S.partner]) S.partner=Object.keys(S.mons)[0]||null;
  const hz=hot().map(i=>C.find(c=>c.id===i)), ws=weekStats(), qs=qState(), pc=S.partner&&C.find(x=>x.id===S.partner), pm=pc&&S.mons[pc.id], [md,mc]=mood(), left=C.filter(c=>!S.mons[c.id]), sc=pc||C.find(c=>c.id==='S023')||C[0];
  $('#home').innerHTML = `<div class="stage ${mc}"><img class="px sc" alt="" src="${scene(sc)}">${top()}
    ${pm?`<p class="say">${esc(md)}</p><button class="who" data-mon="${pc.id}" aria-label="${esc(c_name(pc,pm))} 자세히 보기">${mimg(pc,pm,0,'breathe')}</button>
    <div class="plate"><div class="row"><b class="sp">${esc(monName(pc,pm))}</b><b class="num">Lv.${levelOf(pm.exp)}</b></div><div class="lv"><i style="width:${evoFrac(pm)*100}%"></i></div><span>${evoLine(pm)}</span></div>`
    :`<div class="who egg">${icon('알',144)}</div><div class="plate"><b>첫 몬스터를 만나러 가요</b><span>코스를 완주하면 그 동네 몬스터를 얻고, 파트너로 함께 자라요.</span></div>`}</div>
  <div class="cta"><button class="btn" data-free="1">지금 달리기</button><button class="btn g" data-go="courses">몬스터 잡으러 가기</button></div>
  <p class="mut mid">지금 달리기는 아무 길이나 좋아요. 거리만큼 보상이 쌓여요.</p>
  <section class="panel"><div class="row">${icon('알',48)}<div class="sp"><div class="row"><b class="sp">알 부화</b><span class="num">${S.egg.toFixed(1)} / ${EGG_KM}km</span></div><div class="lv egg"><i style="width:${S.egg/EGG_KM*100}%"></i></div></div></div></section>
  <section class="panel"><div class="row"><h2 class="sp">오늘의 퀘스트</h2><span class="num">${qs.filter(q=>q.got).length} / 3</span></div>
  ${qs.map(q=>`<div class="q${q.got?' ok':''}"><span class="ck" aria-hidden="true"></span><div class="sp"><span>${esc(q.t)}</span><div class="lv"><i style="width:${q.cur/q.goal*100}%"></i></div></div><span class="rw">${icon('런 코인',20)}${q.c}</span></div>`).join('')}
  <div class="q last">${icon('레벨업 젤리',32)}<span class="sp mut">셋 다 끝내면 레벨업 젤리</span></div></section>
  ${left.length?`<div class="row hd"><h2 class="sp">아직 못 만난 몬스터</h2><button class="lnk" data-go="dex">${C.length-left.length} / ${C.length} 모음</button></div>
  <div class="rail">${left.slice().sort((a,b)=>hot().includes(b.id)-hot().includes(a.id)||a.km-b.km).slice(0,8).map(c=>`<button class="bare" data-c="${c.id}" aria-label="${esc(c.name)} 코스">${tcard(c,null)}<span class="mut">${c.km}km${hot().includes(c.id)?' · <b class="hotx">2배</b>':''}</span></button>`).join('')}</div>`:''}
  <section class="panel week"><div class="sp"><b>이번 주 코스 완주</b><span class="mut">연속 ${ws.streak}주 · 출몰 지역은 ${[...new Set(hz.map(c=>c.area.replace(/역? 일대/,'')))].map(esc).join(', ')} (경험치 2배)</span></div><div class="dots" aria-label="${ws.n}/3">${[0,1,2].map(i=>`<i class="${ws.n>i?'on':''}"></i>`).join('')}</div></section><button class="btn g s" data-go="log">달리기 기록 보기</button>`;
}
const c_name = (c,m) => monName(c,m);

let cf='all';
function courses(){
  const hz=hot(), L=C.filter(c=>cf==='new'?!S.mons[c.id]:cf==='hot'?hz.includes(c.id):true); if(cf==='short') L.sort((a,b)=>a.km-b.km);
  $('#courses').innerHTML=`<h1>코스</h1><p class="mut">서울 길을 따라 달리면 그 길에 사는 몬스터를 만나요.</p>
  <div class="chips">${[['all','전체'],['new','못 만난 몬스터'],['short','짧은 순'],['hot','경험치 2배']].map(([k,t])=>`<button class="chip${cf===k?' on':''}" data-cf="${k}" aria-pressed="${cf===k}">${t}</button>`).join('')}</div>
  ${L.map(c=>{ const m=S.mons[c.id]; return `<button class="cl r${rar(c)}" data-c="${c.id}"><img class="px sc" alt="" loading="lazy" src="${scene(c)}">${mimg(c,m,0,'mo')}<div class="ci"><b>${esc(m?c.mon:'???')}</b><span>${esc(c.area.replace(' 일대',''))}</span><span class="num">${c.km}km · ${esc(c.diff)}${m?` · 완주 ${m.comp}`:''}</span></div><div class="cs">${shapeSVG(c.path,'#fff',5)}${hz.includes(c.id)?'<b class="hotx">2배</b>':''}</div></button>`; }).join('')}`;
  document.querySelectorAll('[data-cf]').forEach(b=>b.onclick=()=>{ cf=b.dataset.cf; courses(); });
  show('courses');
}

// ----- 몬스터 화면: 카드, 진화 단계, 옷 입히기, 젤리, 파트너 -----
function mon(id, view, slotv='head'){
  const c=C.find(x=>x.id===id), m=S.mons[id]; if(!m) return course(id);
  if(WEAR[id]===undefined&&ART&&ART.wear.length) loadWear(id).then(()=>{ if(!$('#mon').classList.contains('hide')&&mon.cur===id&&S.equip[id].body) mon(id,view,slotv); });
  mon.cur=id; const eq=S.equip[id]||(S.equip[id]={}), st=stageOf(m), v=view||st, own=k=>(S.items[k]||0)>0, jelly=S.items['레벨업 젤리']||0;
  const gs=Object.keys(GEAR).filter(k=>GEAR[k]===slotv), need=['','완주 3회 또는 Lv.5','완주 10회 또는 Lv.12'];
  $('#mon').innerHTML=`<div class="row"><button class="back" data-go="dex" aria-label="도감으로">‹</button><h1 class="sp">${esc(monName(c,m))}</h1>${S.partner===id?'<span class="pill">파트너</span>':''}</div>
  <div class="hold">${tcard(c,m,1,v)}</div>
  <div class="evo" role="group" aria-label="진화 모습">${[1,2,3].map(k=>`<button class="${k===v?'on':''}" ${k>st?'disabled':''} data-v="${k}">${mimg(c,k<=st?m:null,k)}<b>${STAGE[k-1]}</b><span>${k<=st?(k===st?'지금':'지난 모습'):need[k-1]}</span></button>`).join('')}</div>
  <p class="lore">${esc(ART&&ART.mons[id]?ART.mons[id].lore:'')}</p>
  <section class="panel"><div class="row"><b class="sp">Lv.${levelOf(m.exp)}</b><span class="num">경험치 ${m.exp}</span></div><div class="lv"><i style="width:${lvFrac(m.exp)*100}%"></i></div><span class="mut">${evoLine(m)}</span>
  <div class="bar"><button class="btn g s" id="feed" ${jelly?'':'disabled'}>${icon('레벨업 젤리',24)} 젤리 주기 (${jelly})</button><button class="btn g s" id="ptn" ${S.partner===id?'disabled':''}>${S.partner===id?'함께 달리는 중':'파트너로 정하기'}</button></div></section>
  <div class="row hd"><h2 class="sp">꾸미기</h2><div class="seg">${[['head','머리'],['neck','목'],['body','옷']].map(([k,t])=>`<button data-sl="${k}" class="${k===slotv?'on':''}" aria-pressed="${k===slotv}">${t}</button>`).join('')}</div></div>
  <div class="ward"><button class="${eq[slotv]?'':'on'}" data-eq=""><span class="none"></span><span>없음</span></button>${gs.map(k=>`<button class="${eq[slotv]===k?'on':''}" data-eq="${esc(k)}" ${own(k)?'':'disabled'}>${icon(k,48)}<span>${esc(k)}</span></button>`).join('')}</div>
  <p class="mut">흐린 아이템은 코스 완주, 알 부화, 상점에서 얻어요.</p>
  <div class="facts"><div><b>${m.comp}회</b><span>완주</span></div><div><b>${m.best?fmtT(m.best):'-'}</b><span>최고 기록</span></div><div><b>${esc(c.type)}</b><span>타입</span></div></div>
  <button class="btn g" data-c="${id}">이 코스 보기</button>`;
  show('mon'); tilt($('#mon .tc'));
  document.querySelectorAll('#mon [data-v]').forEach(b=>b.onclick=()=>mon(id,+b.dataset.v,slotv)); document.querySelectorAll('#mon [data-sl]').forEach(b=>b.onclick=()=>{ const y=scrollY; mon(id,view,b.dataset.sl); scrollTo(0,y); });
  $('#feed').onclick=()=>{ if(!own('레벨업 젤리')) return; S.items['레벨업 젤리']--; const s0=stageOf(m); m.exp+=100; const nb=award({dist:0,date:today(),mode:'seoul'}).filter(t=>t.startsWith('배지')); save(); if(stageOf(m)===s0) toast('냠냠! 경험치 +100'+(nb[0]?' · '+nb[0]:'')); mon(id,0,slotv); if(stageOf(m)>s0) evoFx($('#mon .tc .mo'), c, s0, stageOf(m)); };
  $('#ptn').onclick=()=>{ S.partner=id; save(); toast(`이제 ${jo(c.mon,'과','와')} 함께 달려요`); mon(id,view,slotv); };
  document.querySelectorAll('#mon [data-eq]').forEach(b=>b.onclick=()=>{ eq[slotv]=b.dataset.eq||undefined; const nb=award({dist:0,date:today(),mode:'seoul'}).filter(t=>t.startsWith('배지')); save(); if(nb[0]) toast(nb[0]); const y=scrollY; mon(id,view,slotv); scrollTo(0,Math.min(y,120)); });
}
// 카드를 손가락으로 기울이면 빛이 따라 움직인다
function tilt(el){ if(!el) return; const set=(x,y)=>{ el.style.setProperty('--x',x); el.style.setProperty('--y',y); };
  el.onpointermove=e=>{ const b=el.getBoundingClientRect(); set(((e.clientX-b.left)/b.width*2-1).toFixed(2),((e.clientY-b.top)/b.height*2-1).toFixed(2)); }; el.onpointerleave=el.onpointerup=el.onpointercancel=()=>set(0,0);
}
window.addEventListener('deviceorientation',e=>{ const el=document.querySelector('section:not(.hide) .tc.big, #cap.on .tc.big'); if(!el||e.gamma==null) return; el.style.setProperty('--x',Math.max(-1,Math.min(1,e.gamma/25)).toFixed(2)); el.style.setProperty('--y',Math.max(-1,Math.min(1,(e.beta-45)/25)).toFixed(2)); });

// ----- 가방·상점 -----
function shopToday(){ const n=seed('shop'+today()), ks=Object.keys(GEAR); const a=[]; for(let i=0;a.length<3;i++){ const k=ks[(n>>>i*3)%ks.length]||ks[i%ks.length]; if(!a.includes(k)) a.push(k); } return a; }
const price = k => k==='레벨업 젤리'?60:RARE.includes(k)?300:150;
function bag(){
  const items=Object.entries(S.items).filter(([k,v])=>v>0), sh=['레벨업 젤리',...shopToday()];
  $('#bag').innerHTML=`<div class="row"><h1 class="sp">가방</h1>${top()}</div><button class="lnk" data-go="log">달리기 기록과 백업</button>
  <h2>오늘의 상점</h2><div class="shop">${sh.map(k=>`<button data-buy="${esc(k)}" class="${RARE.includes(k)?'rare':''}" ${S.coins<price(k)?'disabled':''}>${icon(k,96)}<b>${esc(k)}</b><span class="mut">${GEAR[k]?({head:'머리',neck:'목',body:'옷'})[GEAR[k]]:'경험치 +100'}${S.items[k]?` · ${S.items[k]}개 있음`:''}</span><span class="rw">${icon('런 코인',20)}${price(k)}</span></button>`).join('')}</div><p class="mut">자정마다 물건이 바뀌어요.</p>
  <h2>가진 아이템</h2>${items.length?`<div class="ward">${items.map(([k,v])=>`<div>${icon(k,48)}<span>${esc(k)}${v>1?' ×'+v:''}</span></div>`).join('')}</div>`:`<section class="panel row">${icon('알',48)}<span class="sp mut">아직 비어 있어요. ${EGG_KM}km를 달려 첫 알을 부화시켜 보세요.</span></section>`}
  <h2>배지 ${S.badges.length} / ${BADGES.length}</h2><div class="badges">${BADGES.map(b=>`<div class="badge${S.badges.includes(b.id)?' on':''}"><b>${esc(b.t)}</b><span>${esc(b.d)}</span></div>`).join('')}</div>`;
  show('bag');
  document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{ const k=b.dataset.buy, p=price(k); if(S.coins<p) return; S.coins-=p; S.items[k]=(S.items[k]||0)+1; save(); toast(`${k} 구매 완료`); bag(); });
}

// ----- 획득 연출: 달린 길 → 실루엣 → 빛 → 카드. 3초 안에 끝나고 누르면 건너뛴다 -----
function capture(c,m){
  const el=$('#cap'), r=rar(c), quick=matchMedia('(prefers-reduced-motion:reduce)').matches;
  el.className='on r'+r+(quick?' skip':''); el.innerHTML=`<div class="cpath">${shapeSVG(c.path,'currentColor',3)}</div><img class="px csil" alt="" src="${sprite(c,1,{})}"><div class="cflash"></div>${Array.from({length:8+r*8},(_,i)=>{ const a=i*2.4, d=120+i*37%140; return `<i class="pt" style="--dx:${Math.cos(a)*d|0}px;--dy:${Math.sin(a)*d|0}px"></i>`; }).join('')}
  <div class="ccard">${tcard(c,m,1)}<h1>${m.shiny?'별빛 몬스터를 만났어요!':'새 몬스터를 만났어요!'}</h1><p>${RAR[r]} · ${esc(c.mon)}</p><button class="btn" id="capok">도감에 넣기</button></div>`;
  tilt(el.querySelector('.tc')); if(!quick) chime(r); const t=setTimeout(()=>el.classList.add('skip'),2900);
  el.onclick=e=>{ if(e.target.id==='capok'){ el.className=''; el.innerHTML=''; } else { clearTimeout(t); el.classList.add('skip'); } };
  if(quick) $('#capok').focus();
}
function chime(r){ try{ const A=new (window.AudioContext||window.webkitAudioContext)(), n=[523,659,784,1047,1319,1568].slice(0,3+Math.min(3,r)); n.forEach((f,i)=>{ const o=A.createOscillator(), g=A.createGain(), t=A.currentTime+1.7+i*.09; o.type='square'; o.frequency.value=f; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.06,t+.01); g.gain.exponentialRampToValueAtTime(.0001,t+.35); o.connect(g).connect(A.destination); o.start(t); o.stop(t+.4); }); setTimeout(()=>A.close(),3500); }catch(e){} }

// ----- 자유 달리기: 코스 없이 거리만 잰다 -----
let F=null;
function freeRun(){
  F={t0:null,last:null,dist:0,pts:[],done:false,kmSaid:0};
  $('#run').innerHTML=`<div class="row"><b class="sp">자유 달리기</b><span class="mut" id="gps">GPS 대기</span></div>
  <div class="stage runst"><img class="px sc" alt="" src="${scene(C.find(x=>x.id===S.partner)||C[0])}"><img class="px who trot" alt="" src="${sprite(C.find(x=>x.id===S.partner)||C[0],S.mons[S.partner]?stageOf(S.mons[S.partner]):1)}" ${S.mons[S.partner]?'':'hidden'}></div>
  <div class="stats"><div><b id="sT">0:00</b><span>시간</span></div><div><b id="sD">0.00</b><span>km</span></div><div><b id="sP">-</b><span>평균 페이스</span></div></div>
  <p class="mut" id="fq">알 부화까지 ${Math.max(0,EGG_KM-S.egg).toFixed(1)}km</p>
  <div class="bar"><button class="btn g" id="vo">${S.voiceOff?'음성 켜기':'음성 끄기'}</button><button class="btn r" id="stop">달리기 끝내기</button></div>
  <p class="mut">화면을 켜 둔 채로 달려 주세요.</p>`;
  show('run'); wake(); say('자유 달리기를 시작해요');
  $('#vo').onclick=e=>{ S.voiceOff=!S.voiceOff; save(); e.target.textContent=S.voiceOff?'음성 켜기':'음성 끄기'; };
  $('#stop').onclick=()=>freeEnd();
  if(navigator.geolocation) F.watch=navigator.geolocation.watchPosition(p=>freePos([p.coords.latitude,p.coords.longitude],p.coords.accuracy,p.timestamp||Date.now()), e=>{ $('#gps').textContent=e.code===1?'위치 권한 꺼짐':'GPS 찾는 중'; if(e.code===1) toast(geoErr(e)); }, {enableHighAccuracy:true,maximumAge:0,timeout:30000});
  else toast('이 브라우저는 위치를 쓸 수 없어요');
  F.tick=setInterval(()=>{ if(F&&F.t0) $('#sT').textContent=fmtT((Date.now()-F.t0)/1000); },500);
}
function freePos(ll,acc,t){
  if(!F||F.done) return; $('#gps').textContent=acc<=20?'GPS 좋음':acc<=40?'GPS 보통':'GPS 약함'; if(acc>50) return;
  if(!F.t0){ F.t0=t; F.last={ll,t}; F.pts.push([ll[0],ll[1],t]); say('출발!'); return; }
  const dd=hav(F.last.ll,ll), dt=(t-F.last.t)/1000; if(dt>0&&dd/dt>9) return; if(dd<3&&dt<10) return;
  F.dist+=dd; F.last={ll,t}; F.pts.push([ll[0],ll[1],t]);
  $('#sD').textContent=(F.dist/1000).toFixed(2); $('#sP').textContent=fmtP((t-F.t0)/1000,F.dist); $('#fq').textContent=`알 부화까지 ${Math.max(0,EGG_KM-S.egg-F.dist/1000).toFixed(2)}km`;
  const km=Math.floor(F.dist/1000); if(km>F.kmSaid){ F.kmSaid=km; say(`${km}킬로미터. 평균 페이스 ${fmtP((t-F.t0)/1000,F.dist).replace("'",'분 ').replace('"','초')}`); }
}
function freeEnd(){
  if(!F||F.done) return; F.done=true; if(F.watch!=null) navigator.geolocation.clearWatch(F.watch); clearInterval(F.tick); try{ wl&&wl.release(); }catch(e){}
  const run={id:Date.now(),course:null,mode:'free',date:today(),dur:F.t0?Math.round((F.last.t-F.t0)/1000):0,dist:Math.round(F.dist),complete:false,cps:'0/0',pts:F.pts,hour:new Date().getHours()};
  F=null; S.runs.unshift(run); if(S.runs.length>200) S.runs.length=200; const rew=award(run); save();
  $('#result').innerHTML=`<h1>수고했어요!</h1><div class="facts"><div><b>${fmtT(run.dur)}</b><span>시간</span></div><div><b>${(run.dist/1000).toFixed(2)}</b><span>km</span></div><div><b>${fmtP(run.dur,run.dist)}</b><span>페이스</span></div></div>
  ${rewards(rew)||'<section class="panel mut">300m 넘게 달리면 연속 기록과 보상이 쌓여요.</section>'}
  <div class="bar"><button class="btn g" data-go="home">홈</button><button class="btn g" data-go="bag">가방</button></div>${run.pts.length>1?'<button class="btn g s" style="margin-top:10px" data-gpx="'+run.id+'">이번 기록 GPX 파일로 저장</button>':''}`;
  show('result'); say('수고했어요'); buzz([100,50,100]);
}

let here = null, watchHere = null;
function course(id){
  const c=C.find(x=>x.id===id), m=S.mons[c.id];
  $('#course').innerHTML = `<div class="row"><button class="back" data-back aria-label="코스 목록으로">‹</button><h1 class="sp">${esc(c.area.replace(' 일대',''))}</h1><span class="num">${c.km}km · ${esc(c.diff)}</span></div>
  <div class="meet r${rar(c)}"><img class="px sc" alt="" src="${scene(c)}">${mimg(c,m,0,'mo')}<div><b>${m?esc(monName(c,m)):'???'}</b>${gems(rar(c))}<span>${m?`Lv.${levelOf(m.exp)} · 완주 ${m.comp}회${m.best?` · 최고 ${fmtT(m.best)}`:''}`:'완주하면 만날 수 있어요'}</span></div></div>
  <div class="map" id="mapC"></div>
  <button class="btn" data-start="seoul">이 코스 달리기</button>
  <p id="toStart" class="mut mid">출발점까지 거리를 확인하는 중…</p>
  <section class="panel"><b>길에서 주울 수 있어요</b><div class="ward three">${c.items.map(k=>`<div>${icon(k,48)}<span>${esc(k)}</span></div>`).join('')}</div></section>
  ${c.pen?'<p class="mut">실선은 그림이 남는 구간, 점선은 이동만 하는 구간이에요.</p>':''}
  <details class="panel"><summary>서울이 멀다면, 우리 동네에서 달리기</summary><p class="mut">코스 모양을 지금 위치로 옮겨 동네 길에 맞춰요. 모양은 조금 달라질 수 있고 경험치는 절반이에요.</p>
  <label for="lkm">거리 <b id="lkmv">1.0</b>km</label><input id="lkm" type="range" min="0.6" max="3" step="0.1" value="1">
  <button class="btn g" data-start="local">우리 동네에서 시작</button></details>
  <details class="panel"><summary>테스트용 가상 달리기</summary><p class="mut">GPS 없이 코스를 빠르게 재생해요. 연속 기록, 알, 퀘스트에는 들어가지 않아요.</p>
  <label for="spd">재생 속도 <b id="spdv">30</b>배</label><input id="spd" type="range" min="5" max="120" step="5" value="30">
  <button class="btn g" data-start="sim">가상 달리기 시작</button></details>`;
  show('course');
  drawMap('mapC', c.path, null, c);
  $('#lkm').oninput = e => $('#lkmv').textContent = e.target.value;
  $('#spd').oninput = e => $('#spdv').textContent = e.target.value;
  const upd = () => { if(!here) return; const d=hav(here,c.path[0]); $('#toStart') && ($('#toStart').textContent = d<1000?`출발점까지 ${Math.round(d)}m`:`출발점까지 ${(d/1000).toFixed(1)}km · 서울 코스는 출발점 근처(80m 안)에서 시작해야 해요`); };
  if(navigator.geolocation){ if(watchHere!=null) navigator.geolocation.clearWatch(watchHere); watchHere = navigator.geolocation.watchPosition(p=>{ here=[p.coords.latitude,p.coords.longitude]; upd(); }, e=>{ $('#toStart') && ($('#toStart').textContent = geoErr(e)); }, {enableHighAccuracy:true,maximumAge:5000,timeout:20000}); } else $('#toStart').textContent='이 브라우저는 위치를 쓸 수 없어요. 가상 달리기만 할 수 있어요.';
  course.cur = c;
}
function geoErr(e){ return e.code===1 ? '위치 권한이 꺼져 있어요. 브라우저 설정에서 위치를 허용해 주세요. (Claude 안에서 열면 위치가 막혀 있어 가상 달리기만 돼요.)' : '위치를 찾는 중이에요. 하늘이 트인 곳에서 잠시 기다려 주세요.'; }

const TILES=[ // 앞의 것이 안 뜨면 다음으로 바꾼다
  {u:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',o:{attribution:'© OpenStreetMap'},dim:true},
  {u:'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',o:{subdomains:'abcd',attribution:'© OpenStreetMap © CARTO'}}];
let tileIx=0;
function addTiles(m, box){
  const t=TILES[Math.min(tileIx,TILES.length-1)]; let bad=0, good=0;
  const layer=L.tileLayer(t.u,Object.assign({maxZoom:19},t.o)).addTo(m);
  box.classList.toggle('dim',!!t.dim);
  layer.on('tileload',()=>{ good++; const n=box.querySelector('.tnote'); n&&n.remove(); });
  setTimeout(()=>{ if(!good && !box.querySelector('.tnote') && document.body.contains(box)){ const n=document.createElement('div'); n.className='tnote'; n.textContent='배경 지도를 불러오지 못했어요. VPN이나 광고 차단을 끄고 새로고침해 보세요. 코스 선과 GPS 기록은 그대로 동작해요.'; box.appendChild(n); } },7000);
  layer.on('tileerror',()=>{ if(++bad>=3 && !good && tileIx<TILES.length-1){ tileIx++; m.removeLayer(layer); addTiles(m,box); } });
}
function drawMap(el, path, run, c){
  const box=document.getElementById(el); if(!box) return null;
  if(maps[el]){ maps[el].remove(); delete maps[el]; }
  if(!window.L){ box.innerHTML=shapeSVG(path); return null; }
  const m=L.map(box,{zoomControl:false,attributionControl:true}); maps[el]=m;
  addTiles(m, box);
  const pen=c&&c.pen&&c.pen.length===path.length-1?c.pen:null;
  const line=L.polyline(path,{opacity:0}).addTo(m);
  if(pen){ let st=0; for(let i=1;i<=pen.length;i++){ if(i===pen.length||pen[i]!==pen[st]){ const seg=path.slice(st,i+1); L.polyline(seg,pen[st]?{color:'#FB923C',weight:5,opacity:.95}:{color:'#B6AED8',weight:3,opacity:.7,dashArray:'4 8'}).addTo(m); st=i; } } }
  else L.polyline(path,{color:'#FB923C',weight:5,opacity:.9}).addTo(m);
  if(c&&c.stars&&!run&&path===c.path) c.stars.forEach(p=>L.circleMarker(p,{radius:4,color:'#FACC15',weight:1,fillColor:'#FEF9C3',fillOpacity:1}).addTo(m));
  L.circleMarker(path[0],{radius:8,color:'#07050F',weight:3,fillColor:'#4ADE80',fillOpacity:1}).addTo(m).bindTooltip('출발·도착');
  m.fitBounds(line.getBounds(),{padding:[20,20]});
  setTimeout(()=>{ m.invalidateSize(); m.fitBounds(line.getBounds(),{padding:[20,20]}); },250);
  return m;
}

// ----- 달리기 -----
async function snapFoot(path){ // 옮긴 모양을 보행 경로(인도·골목·공원길)에 맞춘다. 실패하면 null
  const g=build(path), U=unproj(path[0]), n=Math.min(14,Math.max(8,Math.round(g.L/120)));
  const wps=[path[0]]; for(let k=1;k<n;k++) wps.push(U(at(g.xy,g.cum,g.L*k/n))); wps.push(path[0]);
  const url='https://routing.openstreetmap.de/routed-foot/route/v1/driving/'+wps.map(p=>p[1].toFixed(6)+','+p[0].toFixed(6)).join(';')+'?overview=full&geometries=geojson&continue_straight=false';
  const ac=new AbortController(), to=setTimeout(()=>ac.abort(),9000);
  try{ const r=await fetch(url,{signal:ac.signal}); const j=await r.json(); clearTimeout(to); if(j.code!=='Ok'||!j.routes[0]) return null;
    const out=j.routes[0].geometry.coordinates.map(q=>[q[1],q[0]]); const L=build(out).L; if(L>g.L*1.8) return null; return out; }
  catch(e){ clearTimeout(to); return null; }
}
async function start(mode){
  const c=course.cur; let path=c.path;
  if(mode==='local'){ if(!here){ toast('아직 내 위치를 못 찾았어요. 잠시 후 다시 눌러 주세요.'); return; }
    path=localPath(c,here,+$('#lkm').value); toast('코스를 동네 보행로에 맞추는 중이에요…');
    const sn=await snapFoot(path); if(sn){ path=sn; toast('보행로에 맞춘 코스예요 · '+(build(sn).L/1000).toFixed(1)+'km'); } else toast('보행로에 맞추지 못해 모양 그대로 보여 줘요. 길을 따라 대략 달려 주세요.'); }
  if(mode==='seoul' && here && hav(here,c.path[0])>80 && !confirm2()) return;
  const g=build(path);
  R={c,mode,path,g,t0:null,last:null,dist:0,pts:[],passed:new Set(),kmSaid:0,seg:{},mission:null,items:[],acc:null,off:0,done:false,
     rad: mode==='local'?45:32, need: mode==='local'?.75:.85};
  if(watchHere!=null){ navigator.geolocation.clearWatch(watchHere); watchHere=null; }
  $('#run').innerHTML = `<div class="row"><b class="sp">${esc(c.name)}${mode==='local'?' · 내 동네 '+(g.L/1000).toFixed(1)+'km':mode==='sim'?' · 가상':''}</b><span class="mut" id="gps">GPS 대기</span></div>
  <div class="warn" id="offw">코스에서 벗어났어요. 주황 선 쪽으로 돌아가 주세요.</div>
  <div class="map" id="mapR"></div>
  <div class="stats"><div><b id="sT">0:00</b><span>시간</span></div><div><b id="sD">0.00</b><span>km</span></div><div><b id="sP">-</b><span>평균 페이스</span></div></div>
  <div class="prog"><i id="pg" style="width:0"></i></div><p class="mut" id="pgt">체크포인트 0/${g.cps.length} · 완주하려면 ${Math.ceil(g.cps.length*R.need)}개 이상 지나고 출발점으로 돌아오세요</p>
  <p class="mut" id="msn"></p>
  <div class="bar"><button class="btn g" id="vo">${S.voiceOff?'음성 켜기':'음성 끄기'}</button><button class="btn r" id="stop">그만 달리기</button></div>
  <p class="mut">${window.__RUNMON_APP?'화면을 꺼도 알림창에 \'런몬 달리는 중\'이 떠 있는 동안 계속 기록돼요.':'화면이 꺼지면 위치 기록이 멈출 수 있어요. 달리는 동안 화면을 켜 두세요.'}</p>`;
  show('run');
  const m=drawMap('mapR', path, true, mode==='sim'||mode==='seoul'?c:(path.length===c.path.length?c:null));
  if(m){ R.me=L.circleMarker(path[0],{radius:7,color:'#07050F',weight:3,fillColor:'#FACC15',fillOpacity:1}).addTo(m); R.trail=L.polyline([], {color:'#4ADE80',weight:4}).addTo(m); R.cpL=g.cps.map(p=>L.circleMarker(unproj(path[0])(p.xy),{radius:4,color:'#B6AED8',weight:1,fillOpacity:.5}).addTo(m)); R.map=m; }
  $('#stop').onclick=()=>finish(false);
  $('#vo').onclick=e=>{ S.voiceOff=!S.voiceOff; save(); e.target.textContent=S.voiceOff?'음성 켜기':'음성 끄기'; };
  wake();
  if(mode==='sim') simRun(+$('#spd').value);
  else if(navigator.geolocation){ R.watch=navigator.geolocation.watchPosition(p=>onPos([p.coords.latitude,p.coords.longitude],p.coords.accuracy,p.timestamp||Date.now()), e=>{ $('#gps').textContent=e.code===1?'위치 권한 꺼짐':'GPS 찾는 중'; if(e.code===1) toast(geoErr(e)); }, {enableHighAccuracy:true,maximumAge:0,timeout:30000}); }
  R.tick=setInterval(()=>{ if(R&&R.t0) $('#sT').textContent=fmtT((now()-R.t0)/1000); },500);
  say(mode==='sim'?'가상 달리기를 시작해요':'달리기를 시작해요. 출발점을 지나면 기록이 시작돼요');
}
function confirm2(){ toast('출발점에서 80m 넘게 떨어져 있어요. 출발점으로 가거나 내 동네 테스트를 써 주세요.'); return false; }
const now = () => sim ? sim.t : Date.now();
let wl=null; async function wake(){ try{ if('wakeLock' in navigator) wl=await navigator.wakeLock.request('screen'); }catch(e){} }
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&R&&!R.done) wake(); });

function onPos(ll,acc,t){
  if(!R||R.done) return;
  $('#gps').textContent = acc<=20?'GPS 좋음':acc<=40?'GPS 보통':'GPS 약함 ('+Math.round(acc)+'m)';
  if(R.me) R.me.setLatLng(ll);
  if(acc>50) return;
  const xy=R.g.P(ll);
  if(!R.t0){ if(R.mode!=='sim' && Math.hypot(xy[0],xy[1])>Math.max(60,R.rad*1.5)){ $('#pgt').textContent='출발점(초록 점)으로 가면 기록이 시작돼요'; return; } R.t0=t; R.last={xy,t}; R.pts.push([ll[0],ll[1],t]); say('출발!'); return; }
  const dd=Math.hypot(xy[0]-R.last.xy[0],xy[1]-R.last.xy[1]), dt=(t-R.last.t)/1000;
  if(dt>0 && dd/dt>9) return; // 순간 튐 무시
  if(dd<3 && dt<10) return;
  const pv=R.last.xy; R.dist+=dd; R.last={xy,t}; R.pts.push([ll[0],ll[1],t]); if(R.trail) R.trail.addLatLng(ll);
  const {off,along}=near(R.g,xy), rr=Math.max(R.rad,Math.min(50,acc));
  $('#offw').classList.toggle('on', off>(R.mode==='local'?90:60)); if(off>(R.mode==='local'?90:60)&&!R.offB){ buzz([200,100,200]); R.offB=1; } if(off<40) R.offB=0;
  R.g.cps.forEach((cp,i)=>{ if(!R.passed.has(i) && segD(cp.xy,pv,xy)<rr){ R.passed.add(i); if(R.cpL) R.cpL[i].setStyle({fillColor:'#4ADE80',color:'#4ADE80',fillOpacity:1}); onCp(i,t); } });
  const n=R.g.cps.length, k=R.passed.size;
  $('#pg').style.width=(k/n*100)+'%'; $('#pgt').textContent=`체크포인트 ${k}/${n} · 코스 ${Math.round(along)}m 지점`;
  $('#sD').textContent=(R.dist/1000).toFixed(2); $('#sP').textContent=fmtP((t-R.t0)/1000,R.dist);
  const km=Math.floor(R.dist/1000); if(km>R.kmSaid){ R.kmSaid=km; say(`${km}킬로미터. 평균 페이스 ${fmtP((t-R.t0)/1000,R.dist).replace("'",'분 ').replace('"','초')}`); }
  mission(t, k/n);
  if(k>=Math.ceil(n*R.need) && Math.hypot(xy[0],xy[1])<Math.max(40,R.rad) && R.dist>R.g.L*.6) finish(true);
}
function onCp(i,t){
  const n=R.g.cps.length, d=R.g.cps[i].d;
  ITEM_AT.forEach((f,j)=>{ if(!R.items.includes(j) && Math.abs(d/R.g.L-f)<=.5/n+1e-6){ R.items.push(j); toast(`${R.c.items[j]} 발견! 완주하면 받아요`); buzz(80); } });
  const segA=R.g.L*.25, segB=Math.min(R.g.L*.25+1000*(R.g.L/(R.c.km*1000)),R.g.L*.95); // 1km 구간 (줄인 코스는 비율대로)
  if(R.seg.a==null && d>=segA-R.g.L/n/2 && d<=segA+R.g.L/n/2){ R.seg.a=t; }
  if(R.seg.a!=null && R.seg.b==null && d>=segB-R.g.L/n/2 && d<=segB+R.g.L/n/2){ R.seg.b=t; say('구간 기록 '+fmtT((t-R.seg.a)/1000).replace(':','분 ')+'초'); }
}
function mission(t,f){
  const M=R.mission;
  if(!M && f>=.4){ const avg=(t-R.t0)/1000/Math.max(R.dist,1); R.mission={d0:R.dist,t0:t,avg,len:R.mode==='local'?200:300}; $('#msn').textContent=`미션: 도망치는 ${R.c.mon}! 다음 ${R.mission.len}m를 지금보다 빠르게 달려요`; say(`미션! ${jo(R.c.mon,'이','가')} 도망쳐요. 다음 ${R.mission.len}미터를 지금보다 빠르게!`); buzz([100,60,100]); return; }
  if(M && M.ok==null && R.dist-M.d0>=M.len){ const p=(t-M.t0)/1000/(R.dist-M.d0); M.ok=p<M.avg; $('#msn').textContent=M.ok?'미션 성공! 경험치 +30':'미션 실패. 괜찮아요, 계속 달려요'; say(M.ok?'미션 성공!':'아쉽게 놓쳤어요'); }
}
function simRun(x){
  const g=R.g, U=unproj(R.path[0]), v=3.1; let d=-15;
  sim={t:Date.now()};
  sim.h=setInterval(()=>{ if(!R||R.done){ clearInterval(sim.h); sim=null; return; } const k=Math.max(1,Math.ceil(v*.25*x/12)); for(let s=0;s<k&&R&&!R.done;s++){ sim.t+=250*x/k; d+=v*.25*x/k; const p=at(g.xy,g.cum,Math.min(Math.max(d,0),g.L)); onPos(U([p[0]+(Math.random()-.5)*6,p[1]+(Math.random()-.5)*6]),8,sim.t); } if(R&&!R.done&&d>g.L+60) finish(false); },250);
}

function finish(ok){
  if(!R||R.done) return; R.done=true;
  if(R.watch!=null) navigator.geolocation.clearWatch(R.watch); clearInterval(R.tick); if(sim){ clearInterval(sim.h); }
  try{ wl&&wl.release(); }catch(e){}
  const t1=R.last?R.last.t:now(), dur=R.t0?(t1-R.t0)/1000:0, c=R.c;
  const run={id:Date.now(),course:c.id,mode:R.mode,date:today(),dur:Math.round(dur),dist:Math.round(R.dist),complete:ok,cps:R.passed.size+'/'+R.g.cps.length,seg:R.seg.b?Math.round((R.seg.b-R.seg.a)/1000):null,pts:R.pts.length>1500?R.pts.filter((p,i)=>i%2===0):R.pts,hour:new Date().getHours(),msn:!!(R.mission&&R.mission.ok),hot:hot().includes(c.id)};
  sim=null;
  let res={run,c,ok};
  if(ok){
    const m=S.mons[c.id]||(S.mons[c.id]={exp:0,comp:0,best:null,seg:null,shiny:false,first:today()});
    const first=m.comp===0, pb=!first && dur<m.best, st0=stageOf(m); run.pb=pb; if(!S.partner||!S.mons[S.partner]) S.partner=c.id;
    let gain=Math.round(100*(MULT[c.diff]||1)); const why=[`완주 +${gain}`];
    if(R.mission&&R.mission.ok){ gain+=30; why.push('미션 +30'); }
    if(pb){ gain+=20; why.push('최고 기록 +20'); }
    if(hot().includes(c.id)){ why.push('출몰 지역 ×2'); gain*=2; }
    if(R.mode!=='seoul'){ gain=Math.round(gain/2); why.push(R.mode==='sim'?'가상 ½':'내 동네 ½'); }
    const lv0=levelOf(m.exp); m.exp+=gain; m.comp++; if(m.best==null||dur<m.best) m.best=Math.round(dur); if(run.seg&&(m.seg==null||run.seg<m.seg)) m.seg=run.seg;
    const shinyNow=!m.shiny && Math.random()<(first?.02:pb?.1:0); if(shinyNow) m.shiny=true;
    R.items.forEach(j=>S.items[c.items[j]]=(S.items[c.items[j]]||0)+1);
    res=Object.assign(res,{m,first,pb,gain,why,lvUp:levelOf(m.exp)>lv0,evo:stageOf(m)>st0,st0,shinyNow,items:R.items.map(j=>c.items[j])});
  } else if(R.passed.size/R.g.cps.length>=.5 && S.mons[c.id]){ S.mons[c.id].exp+=15; res.part=15; }
  S.runs.unshift(run); if(S.runs.length>200) S.runs.length=200; res.rew=award(run); save();
  R=null; result(res);
}

// 보상 목록: 문장 속 아이템 이름으로 아이콘을 고른다
function rewards(L){ return L.length?`<section class="panel rew"><h2>받은 보상</h2>${L.map(t=>{ const k=Object.keys(ART?ART.items:{}).find(k=>k.length>1&&t.includes(k))||(t.includes('알이')?'알':t.includes('연속')?'연속':t.includes('코인')?'런 코인':'레벨업 젤리'); const pc=t.includes('경험치')&&C.find(c=>t.includes(c.mon)&&S.mons[c.id]); return `<div class="row">${pc?mimg(pc,S.mons[pc.id],0,'ri'):icon(k,32)}<span class="sp">${esc(t)}</span></div>`; }).join('')}</section>`:''; }
function result(r){
  const {c,run,ok,m}=r;
  const rw=[...(ok?[`${c.mon} 경험치 +${r.gain}`,...r.items.map(k=>`${k} 획득`)]:r.part?[`${c.mon} 경험치 +${r.part}`]:[]),...(r.rew||[])];
  $('#result').innerHTML = `<h1>${!ok?'여기까지 달렸어요':r.evo?'진화했어요!':r.pb?'최고 기록!':'완주!'}</h1><p class="mut">${esc(c.area.replace(' 일대',''))}${run.mode==='sim'?' · 가상 달리기':run.mode==='local'?' · 우리 동네':''}${ok?'':` · 체크포인트 ${run.cps}`}</p>
  ${ok?`<div class="hold">${tcard(c,m,1)}</div><div class="center"><b>${esc(monName(c,m))} Lv.${levelOf(m.exp)}</b><div class="lv"><i style="width:${lvFrac(m.exp)*100}%"></i></div><span class="mut">${evoLine(m)}</span></div>`:r.part?'':'<section class="panel">완주하면 이 동네 몬스터를 만날 수 있어요. 달린 거리만큼의 보상은 그대로 받아요.</section>'}
  <div class="facts"><div><b>${fmtT(run.dur)}</b><span>시간</span></div><div><b>${(run.dist/1000).toFixed(2)}</b><span>km</span></div><div><b>${fmtP(run.dur,run.dist)}</b><span>페이스</span></div></div>
  ${rewards(rw)}${ok?'<button class="btn" id="mk">자랑 카드 만들기</button><div id="cardOut"></div><div class="panel" id="artBox"></div>':''}
  ${ok?`<button class="btn g" data-room="${c.id}">코스방에서 이야기하기</button>`:''}<div class="bar"><button class="btn g" data-c="${c.id}">이 코스 다시</button><button class="btn g" data-go="home">홈으로</button></div>${run.pts.length>1?'<button class="lnk mid" data-gpx="'+run.id+'">이번 기록 GPX로 저장</button>':''}`;
  show('result');
  if(ok) artShow($('#artBox'), c, m, run.pts);
  if(ok) tilt($('#result .tc')); if(ok&&(r.first||r.shinyNow)) capture(c,m); else if(ok&&r.evo) evoFx($('#result .tc .mo'), c, r.st0, stageOf(m));
  if(ok){ say(r.first?`${jo(c.mon,'을','를')} 얻었어요!`:'완주! 수고했어요'); buzz([100,50,100,50,300]); $('#mk').onclick=()=>shareCard(r); }
}

// 진화 연출: 흰 실루엣으로 옛 모습과 새 모습이 점점 빠르게 바뀌다가 번쩍
function evoFx(img, c, a, b){
  if(!img) return; const A=sprite(c,a), B=sprite(c,b), box=img.parentElement; img.classList.remove('pop','bob'); img.style.filter='brightness(0) invert(1)';
  say('어? 몸이 빛나기 시작했어요!'); let t=0, k=0; const go=()=>{ k++; img.src=k%2?B:A; t+=Math.max(45,320-k*18); if(t<2600) setTimeout(go,Math.max(45,320-k*18)); else { img.src=B; box.classList.add('flash'); setTimeout(()=>{ img.style.filter=''; img.classList.add('pop'); box.classList.remove('flash'); say(`${jo(c.mon,'이','가')} ${STAGE[b-1]} 모습으로 진화했어요!`); toast(`진화했어요! ${STAGE[b-1]} 모습이 됐어요`); buzz([80,40,80,40,400]); },350); } };
  img.src=A; setTimeout(go,500);
}

// ----- 완주 연출: 경로가 몬스터로 변신 / 별자리 -----
function artShow(box, c, m, pts){
  box.innerHTML=`<canvas class="px" width="640" height="640" style="width:100%;max-width:420px;display:block;margin:0 auto;background:#0B0820"></canvas>
  <div class="bar"><button class="btn g s" data-art="morph">경로가 몬스터로</button><button class="btn g s" data-art="star">별자리로 보기</button></div>`;
  const cv=box.querySelector('canvas'), x=cv.getContext('2d');
  const P=proj(c.path[0]), xy=c.path.map(P), xs=xy.map(p=>p[0]), ys=xy.map(p=>p[1]);
  const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys), sc=500/Math.max(x1-x0,y1-y0), ox=(640-(x1-x0)*sc)/2, oy=(640-(y1-y0)*sc)/2;
  const T=p=>{ const q=P(p); return [ox+(q[0]-x0)*sc, oy+(y1-q[1])*sc]; };
  const pen=c.pen&&c.pen.length===c.path.length-1?c.pen:c.path.slice(1).map(()=>1);
  const img=new Image(); img.src=sprite(c,stageOf(m));
  let raf=0;
  function bg(){ x.fillStyle='#0B0820'; x.fillRect(0,0,640,640); for(let i=0;i<60;i++){ x.fillStyle=i%6?'#ffffff33':'#FACC1599'; x.fillRect((i*389)%640,(i*233)%640,3,3);} }
  function morph(){ cancelAnimationFrame(raf); const t0=performance.now(), N=c.path.length-1;
    const step=now=>{ const t=(now-t0)/1000; bg();
      const k=Math.min(N,Math.floor(N*Math.min(1,t/1.8)));
      x.lineCap='round'; x.lineJoin='round';
      for(let i=0;i<k;i++){ const a=T(c.path[i]), b=T(c.path[i+1]); x.strokeStyle=pen[i]?'#FB923C':'#B6AED855'; x.lineWidth=pen[i]?10:3; x.beginPath(); x.moveTo(a[0],a[1]); x.lineTo(b[0],b[1]); x.stroke(); }
      if(t>1.9){ const f=Math.min(1,(t-1.9)/0.8); x.globalAlpha=f*.55; x.fillStyle=c.col[0]; x.beginPath(); c.path.forEach((p,i)=>{ const q=T(p); i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]); }); x.closePath(); x.fill(); x.globalAlpha=1; }
      if(t>2.6){ const f=Math.min(1,(t-2.6)/0.9); x.globalAlpha=f; x.imageSmoothingEnabled=false; if(m&&m.shiny) x.filter='hue-rotate(150deg) saturate(1.5)'; const S2=(x1-x0)*sc, H2=(y1-y0)*sc, Z=Math.max(S2,H2); x.drawImage(img,320-Z/2,320-Z/2,Z,Z); x.filter='none'; x.globalAlpha=1; }
      if(t>3.4){ x.fillStyle='#FACC15'; x.font='bold 34px Galmuri11, sans-serif'; x.textAlign='center'; x.fillText(c.mon,320,620); x.textAlign='start'; }
      if(t<3.6) raf=requestAnimationFrame(step); };
    raf=requestAnimationFrame(step); }
  function star(){ cancelAnimationFrame(raf);
    let st=c.stars; if(!st||st.length<3){ const g=build(c.path), U=unproj(c.path[0]); st=Array.from({length:12},(_,i)=>U(at(g.xy,g.cum,g.L*i/12))); }
    const pts2=st.map(T), lines=c.lines&&c.lines.length?c.lines:pts2.map((_,i)=>[i,(i+1)%pts2.length]); const t0=performance.now();
    const step=now=>{ const t=(now-t0)/1000; x.fillStyle='#050314'; x.fillRect(0,0,640,640);
      for(let i=0;i<120;i++){ x.fillStyle=`rgba(255,255,255,${.15+.15*Math.sin(t*2+i)})`; x.fillRect((i*397)%640,(i*211)%640,2,2); }
      const k=Math.min(lines.length,Math.floor(lines.length*Math.min(1,t/2)));
      x.strokeStyle='#A5B4FCcc'; x.lineWidth=3; lines.slice(0,k).forEach(([a,b])=>{ x.beginPath(); x.moveTo(pts2[a][0],pts2[a][1]); x.lineTo(pts2[b][0],pts2[b][1]); x.stroke(); });
      pts2.forEach((p,i)=>{ const r=6+2*Math.sin(t*4+i); x.fillStyle='#FEF9C3'; x.beginPath(); x.arc(p[0],p[1],r,0,7); x.fill(); x.fillStyle='#FACC1555'; x.beginPath(); x.arc(p[0],p[1],r*2.4,0,7); x.fill(); });
      if(t>2.2){ x.fillStyle='#FACC15'; x.font='bold 34px Galmuri11, sans-serif'; x.textAlign='center'; x.fillText(c.mon+' 자리',320,620); x.textAlign='start'; }
      if(t<6) raf=requestAnimationFrame(step); };
    raf=requestAnimationFrame(step); }
  box.querySelector('[data-art=morph]').onclick=morph; box.querySelector('[data-art=star]').onclick=star;
  img.onload=morph; if(img.complete) morph();
}

async function shareCard(r){
  const {c,run,m}=r, cv=document.createElement('canvas'); cv.width=1080; cv.height=1350; const x=cv.getContext('2d'), rc=RC[rar(c)-1];
  const [bg,mo]=await Promise.all([pic(scene(c)),pic(sprite(c,stageOf(m)))]); x.imageSmoothingEnabled=false;
  x.fillStyle=rc; x.fillRect(0,0,1080,1350); x.fillStyle='#0B0E1B'; x.fillRect(20,20,1040,1310);
  x.save(); x.beginPath(); x.rect(20,20,1040,1000); x.clip(); if(bg) x.drawImage(bg,-36,-132,1152,1152);
  x.fillStyle='#0B0E1B66'; x.fillRect(20,20,1040,1000);
  const g=build(c.path), xs=g.xy.map(p=>p[0]), ys=g.xy.map(p=>p[1]), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys), sc=Math.min(800/(x1-x0),560/(y1-y0)), ox=540-(x1-x0)*sc/2;
  x.lineJoin=x.lineCap='round'; [['#0B0E1B',34],[rc,18]].forEach(([k,w])=>{ x.strokeStyle=k; x.lineWidth=w; x.beginPath(); g.xy.forEach((p,i)=>{ const X=ox+(p[0]-x0)*sc, Y=150+(y1-p[1])*sc; i?x.lineTo(X,Y):x.moveTo(X,Y); }); x.stroke(); });
  if(m.shiny) x.filter='hue-rotate(150deg) saturate(1.5)'; if(mo) x.drawImage(mo,252,462,576,576); x.restore();
  const T=(t,X,Y,f,k,al='left')=>{ x.font=f+' Galmuri11, sans-serif'; x.fillStyle=k; x.textAlign=al; x.fillText(t,X,Y); };
  T('런몬',60,96,'bold 48px','#FFFFFF'); T('No.'+no(c),1020,96,'44px','#FFFFFF','right');
  T(monName(c,m),60,1110,'bold 64px','#FFFFFF'); T('Lv.'+levelOf(m.exp),1020,1110,'bold 56px',rc,'right');
  T(`${(run.dist/1000).toFixed(2)}km  ${fmtT(run.dur)}  ${fmtP(run.dur,run.dist)}`,60,1204,'bold 56px','#FFB347');
  T(`${c.area.replace(' 일대','')} · ${run.date} · 완주 ${m.comp}회${run.mode!=='seoul'?' · 테스트':''}`,60,1280,'36px','#C9D0E6');
  const url=cv.toDataURL('image/png'); $('#cardOut').innerHTML=`<img class="cardimg" alt="완주 카드" src="${url}"><p class="mut">이미지를 길게 눌러 저장하거나 아래 버튼을 눌러요.</p><a class="btn g s" download="runmon-${c.id}-${run.date}.png" href="${url}">카드 이미지 저장</a>`;
}
function gpx(id){
  const r=S.runs.find(x=>x.id==id); if(!r) return; const c=C.find(x=>x.id===r.course);
  const s=`<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="RunMon field test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc(c?c.name:'자유 달리기')}</name><trkseg>${r.pts.map(p=>`<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`).join('')}</trkseg></trk></gpx>`;
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([s],{type:'application/gpx+xml'})); a.download=`runmon-${c?c.id:'free'}-${r.date}.gpx`; document.body.appendChild(a); a.click(); a.remove();
  toast('GPX 파일을 저장했어요');
}

function dex(){
  const got=C.filter(c=>S.mons[c.id]).length, L=C.slice().sort((a,b)=>no(a)-no(b));
  $('#dex').innerHTML=`<div class="row"><h1 class="sp">도감</h1><b class="num big">${got} / ${C.length}</b></div><div class="segs" aria-hidden="true">${L.map(c=>`<i class="${S.mons[c.id]?'on r'+rar(c):''}"></i>`).join('')}</div>
  <div class="grid3">${L.map(c=>{ const m=S.mons[c.id]; return `<button class="bare" ${m?'data-mon':'data-c'}="${c.id}" aria-label="${m?esc(monName(c,m)):'못 만난 몬스터, '+esc(c.area)}">${tcard(c,m)}</button>`; }).join('')}</div>
  <h2>모음</h2><p class="mut">한 모음을 다 채우면 200코인을 받아요.</p>${SETS.map(x=>{ const n=x.ids.filter(k=>S.mons[k]).length; return `<section class="panel set"><div class="row"><b class="sp">${x.t}</b><span class="num">${n===x.ids.length?'완성':n+' / '+x.ids.length}</span></div><div class="row">${x.ids.map(k=>{ const c=C.find(y=>y.id===k); return c?mimg(c,S.mons[k],S.mons[k]?0:1):''; }).join('')}</div></section>`; }).join('')}
  <p class="mut">희귀도 ${[1,2,3,4].map(r=>`<span class="rk r${r}">${gems(r)} ${RAR[r]}</span>`).join(' ')}</p>`;
  show('dex');
}
function log(){
  $('#log').innerHTML=`<h1>기록</h1><p class="mut">이 휴대폰 브라우저에만 저장돼요. 기기를 바꾸면 아래 백업을 써 주세요.</p>
  ${S.runs.length?`<div class="card"><table><thead><tr><th>날짜</th><th>코스</th><th>거리</th><th>시간</th><th>결과</th><th></th></tr></thead><tbody>${S.runs.map(r=>{ const c=C.find(x=>x.id===r.course); return `<tr><td>${esc(r.date.slice(5))}</td><td>${esc(c?c.area.replace(' 일대',''):r.mode==='free'?'자유':r.course)}${r.mode==='sim'||r.mode==='local'?` <span class="tag">${r.mode==='sim'?'가상':'동네'}</span>`:''}</td><td>${(r.dist/1000).toFixed(2)}</td><td>${fmtT(r.dur)}</td><td>${r.complete?'완주':esc(r.cps)}</td><td>${r.pts&&r.pts.length>1?`<button class="tag" data-gpx="${r.id}">GPX</button>`:''}</td></tr>`; }).join('')}</tbody></table></div>`:'<div class="card mut">아직 기록이 없어요.</div>'}
  <h2>백업</h2><div class="card"><button class="btn g s" id="cp">백업 코드 복사</button><p class="mut">다른 기기에서 아래 칸에 붙여 넣고 불러오기를 누르면 돼요.</p><textarea id="imp" aria-label="백업 코드 붙여넣기"></textarea><div class="bar"><button class="btn g s" id="ld">불러오기</button><button class="btn r s" id="rs">기록 모두 지우기</button></div></div>
  <p class="mut">지도 © OpenStreetMap 기여자, © CARTO · 글꼴 갈무리(OFL)</p>`;
  show('log');
  $('#cp').onclick=async()=>{ try{ await navigator.clipboard.writeText(JSON.stringify({...S,runs:S.runs.map(r=>({...r,pts:[]}))})); toast('백업 코드를 복사했어요'); }catch(e){ $('#imp').value=JSON.stringify({...S,runs:S.runs.map(r=>({...r,pts:[]}))}); toast('아래 칸의 코드를 직접 복사해 주세요'); } };
  $('#ld').onclick=()=>{ try{ const d=JSON.parse($('#imp').value); if(!d.mons) throw 0; S=Object.assign(fresh(),d); save(); toast('불러왔어요'); home(); show('home'); }catch(e){ toast('백업 코드가 올바르지 않아요'); } };
  let armed=0; $('#rs').onclick=e=>{ if(!armed){ armed=1; e.target.textContent='한 번 더 누르면 지워져요'; return; } S=fresh(); save(); toast('모두 지웠어요'); log(); };
}

// ----- 채팅: 서울 전체방과 코스방. chat.json에 서버 주소가 없으면 체험판(이 화면에만 보임) -----
let CH={url:'',key:''}, ch={room:null,list:[],h:0,sig:''}, chAuth=null;
const CK='runmon-chat-v1', cs=(()=>{ try{ return Object.assign({nick:'',block:[]},JSON.parse(localStorage.getItem(CK)||'{}')); }catch(e){ return {nick:'',block:[]}; } })();
const csave=()=>{ try{ localStorage.setItem(CK,JSON.stringify(cs)); }catch(e){} };
const ago=m=>new Date(Date.now()-m*6e4).toISOString();
const DEMO=[{id:1,room:'seoul',uid:'a',nick:'한강러너',mon:'R01',lv:12,body:'오늘 여의도 바람이 시원해요. 달리기 딱 좋아요',at:ago(42)},{id:2,room:'seoul',uid:'b',nick:'새벽요정',mon:'S031',lv:5,body:'',km:3.31,sec:1122,at:ago(31)},{id:3,room:'seoul',uid:'b',nick:'새벽요정',mon:'S031',lv:5,body:'꼬꼬불이 드디어 컸어요!',at:ago(30)},{id:4,room:'S031',uid:'b',nick:'새벽요정',mon:'S031',lv:5,body:'아침 7시쯤이 제일 한산해요',at:ago(90)},{id:5,room:'R01',uid:'a',nick:'한강러너',mon:'R01',lv:12,body:'반환점 근처에 급수대 있어요',at:ago(200)}];
async function chTok(){
  if(cs.tok&&cs.exp>Date.now()+6e4) return cs.tok;
  return chAuth||(chAuth=(async()=>{
    const go=(p,b)=>fetch(CH.url+'/auth/v1/'+p,{method:'POST',headers:{apikey:CH.key,'Content-Type':'application/json'},body:JSON.stringify(b)});
    let r=cs.ref&&await go('token?grant_type=refresh_token',{refresh_token:cs.ref}); if(r&&!r.ok&&(r.status>=500||r.status===429)) throw new Error('auth'); // 잠깐의 장애로 새 계정을 만들지 않는다
    if(!r||!r.ok) r=await go('signup',{}); if(!r.ok) throw new Error('auth');
    const d=await r.json(); Object.assign(cs,{tok:d.access_token,ref:d.refresh_token,exp:Date.now()+d.expires_in*1000,uid:d.user.id}); csave(); return cs.tok;
  })().finally(()=>{ chAuth=null; }));
}
async function chApi(method,path,body){
  const r=await fetch(CH.url+'/rest/v1/'+path,{method,headers:{apikey:CH.key,Authorization:'Bearer '+await chTok(),'Content-Type':'application/json',Prefer:'return=minimal'},body:body?JSON.stringify(body):undefined});
  if(r.status===401) cs.exp=0; if(!r.ok){ const e=await r.json().catch(()=>({})); throw Object.assign(new Error(e.message||'net'),{code:e.code}); } return method==='GET'?r.json():null;
}
const chGet=q=>CH.url?chApi('GET','messages?select=id,room,uid,nick,mon,lv,body,km,sec,at&order=id.desc&limit=80'+(q?'&room=eq.'+q:'')):Promise.resolve(DEMO.filter(m=>!q||m.room===q).slice().reverse());
const chMe=()=>CH.url?cs.uid:'me', when=t=>{ const m=(Date.now()-new Date(t))/6e4|0; return m<1?'방금':m<60?m+'분 전':m<1440?(m/60|0)+'시간 전':(m/1440|0)+'일 전'; };
const chFail=e=>toast(e.message==='too fast'?'조금 천천히 보내 주세요':'보내지 못했어요. 잠시 뒤 다시 해 주세요');
const chNote=()=>CH.url?'':'<p class="panel note">체험용 화면이에요. 예시 대화이고, 쓴 글은 다른 사람에게 보내지지 않아요.</p>';
const roomName=id=>id==='seoul'?'서울 전체':(c=>c?c.area.replace(' 일대',''):id)(C.find(x=>x.id===id));
function chStop(){ clearInterval(ch.h); ch.room=null; }
async function chat(){
  chStop(); show('chat'); const at=ch.n=(ch.n||0)+1, order=[...C].sort((a,b)=>!!S.mons[b.id]-!!S.mons[a.id]||no(a)-no(b));
  const draw=L=>{ const last=id=>{ const m=L.find(m=>m.room===id&&!cs.block.includes(m.uid)); return m?`${esc(m.nick)}: ${m.km?`${(+m.km).toFixed(2)}km 완주 기록`:esc(m.body)}`:'첫 이야기를 남겨 보세요'; };
    $('#chat').innerHTML=`<h1>채팅</h1><p class="mut">같은 길을 달리는 사람들과 이야기해요.</p>${chNote()}
    <button class="rm all" data-room="seoul"><img class="px sc" alt="" src="scene/S016.webp"><span><b>서울 전체</b><span>${last('seoul')}</span></span></button>
    <h2>코스방</h2>${order.map(c=>`<button class="rm" data-room="${c.id}">${mimg(c,S.mons[c.id],S.mons[c.id]?0:1)}<span><b>${esc(roomName(c.id))}</b><span>${last(c.id)}</span></span><span class="num">${c.km}km</span></button>`).join('')}
    ${cs.block.length?`<button class="lnk mid" id="unb">차단 ${cs.block.length}명 모두 풀기</button>`:''}`;
    if($('#unb')) $('#unb').onclick=()=>{ cs.block=[]; csave(); chat(); }; };
  draw([]); try{ const L=await chGet(); if(at===ch.n&&!ch.room&&!$('#chat').classList.contains('hide')) draw(L); }catch(e){ toast('채팅 서버에 연결하지 못했어요'); }
}
function room(id){
  chStop(); ch.n=(ch.n||0)+1; ch.room=id; ch.sig=''; ch.open=null; const c=C.find(x=>x.id===id);
  $('#chat').innerHTML=`<div class="chr"><div class="row"><button class="back" data-go="chat" aria-label="채팅 목록으로">‹</button><h1 class="sp">${esc(roomName(id))}</h1>${c?`<button class="lnk" data-c="${id}">코스 보기</button>`:''}</div>${chNote()}
  <div class="feed" id="feed2" role="log" aria-label="대화"><p class="mut mid">불러오는 중</p></div><div id="comp"></div></div>`;
  show('chat'); composer(); pull(true); ch.h=setInterval(()=>{ if(!document.hidden) pull(); },5000); // shortcut: 5초마다 다시 읽기, 동시 접속이 수백 명이 되면 실시간 연결로 바꾸기
}
async function pull(first){
  const id=ch.room; if($('#chat').classList.contains('hide')) return chStop();
  try{ const L=(await chGet(id)).reverse(); if(ch.room===id){ ch.list=L; feed(first); } }catch(e){ if(first&&ch.room===id) $('#feed2').innerHTML='<p class="mut mid">대화를 불러오지 못했어요. 잠시 뒤 다시 시도할게요.</p>'; }
}
function feed(force){
  const f=$('#feed2'), L=ch.list.filter(m=>!cs.block.includes(m.uid)), sig=L.map(m=>m.id).join()+ch.open; if(!f||(!force&&sig===ch.sig)) return; ch.sig=sig;
  const end=force||f.scrollHeight-f.scrollTop-f.clientHeight<80, me=chMe();
  f.innerHTML=L.length?L.map((m,i)=>{ const mine=m.uid===me, c=C.find(x=>x.id===m.mon), same=i&&L[i-1].uid===m.uid&&!L[i-1].km, st=m.lv>=12?3:m.lv>=5?2:1, rc=m.km&&C.find(x=>x.id===m.room)||c;
    return `<div class="ms${mine?' me':''}${same?' same':''}">${mine?'':`<span class="av">${c&&!same?`<img class="px" alt="" src="${sprite(c,st,{})}">`:''}</span>`}<div>${same?'':`<p class="who2">${mine?'':`<b>${esc(m.nick)}</b> `}${c&&m.lv?`${esc(c.mon)} Lv.${+m.lv} · `:''}${when(m.at)}</p>`}
    <button class="bub${m.km?' rec':''}" data-m="${+m.id}" aria-expanded="${ch.open===m.id}">${m.km?`${rc?`<img class="px sc" alt="" src="${scene(rc)}"><img class="px mo" alt="" src="${sprite(c||rc,st,{})}">`:''}<span><b>${(+m.km).toFixed(2)}km 완주</b><span>${fmtT(+m.sec)} · ${fmtP(+m.sec,m.km*1000)}</span></span>`:esc(m.body)}</button>
    ${ch.open===m.id?`<div class="act">${mine?'<button data-act="del">삭제</button>':'<button data-act="rep">신고</button><button data-act="blk">이 사람 차단</button>'}</div>`:''}</div></div>`; }).join(''):'<p class="mut mid">아직 대화가 없어요. 첫 인사를 남겨 보세요.</p>';
  if(end) f.scrollTop=f.scrollHeight;
  f.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{ ch.open=ch.open===+b.dataset.m?null:+b.dataset.m; const y=f.scrollTop; feed(); f.scrollTop=y; });
  f.querySelectorAll('[data-act]').forEach(b=>b.onclick=async()=>{ const m=ch.list.find(x=>x.id===ch.open); if(!m) return; const k=b.dataset.act; b.disabled=true;
    try{ if(k==='blk'){ cs.block.push(m.uid); csave(); toast(`${m.nick} 님의 글을 숨겼어요`); }
      else if(k==='del'){ if(CH.url) await chApi('DELETE','messages?id=eq.'+m.id); else DEMO.splice(DEMO.indexOf(m),1); ch.list=ch.list.filter(x=>x!==m); }
      else { if(CH.url) await chApi('POST','reports',{msg:m.id}).catch(e=>{ if(e.code!=='23505') throw e; }); ch.list=ch.list.filter(x=>x!==m); toast('신고했어요. 3명이 신고하면 모두에게 숨겨져요'); }
      ch.open=null; feed(); }catch(e){ b.disabled=false; chFail(e); } });
}
function composer(){
  const el=$('#comp');
  if(!cs.nick){ el.innerHTML=`<form class="cmp"><label class="vh" for="nk">별명</label><input id="nk" maxlength="12" autocomplete="off" placeholder="별명 (2~12자)"><button class="btn s">정하기</button></form><p class="mut">전화번호나 집 위치처럼 나를 알 수 있는 정보는 쓰지 마세요.</p>`;
    el.querySelector('form').onsubmit=e=>{ e.preventDefault(); const v=$('#nk').value.trim(); if(v.length<2) return toast('별명을 2자 이상 써 주세요'); cs.nick=v; csave(); composer(); $('#tx').focus(); }; return; }
  el.innerHTML=`<div id="pk"></div><form class="cmp"><button type="button" class="btn g s" id="rec">기록</button><label class="vh" for="tx">메시지</label><input id="tx" maxlength="200" autocomplete="off" enterkeyhint="send" placeholder="메시지"><button class="btn s">보내기</button></form>`;
  el.querySelector('form').onsubmit=async e=>{ e.preventDefault(); const i=$('#tx'), v=i.value.trim(); if(!v) return; i.value=''; if(!await send({body:v})&&!i.value) i.value=v; };
  $('#rec').onclick=()=>{ const p=$('#pk'); if(p.innerHTML){ p.innerHTML=''; return; } const L=S.runs.filter(r=>r.complete&&r.mode==='seoul'&&(ch.room==='seoul'||r.course===ch.room)).slice(0,3);
    p.innerHTML=L.length?`<div class="panel">${L.map((r,i)=>`<button class="lnk" data-r="${i}">${esc(roomName(r.course))} ${(r.dist/1000).toFixed(2)}km · ${fmtT(r.dur)}</button>`).join('')}</div>`:'<p class="panel mut">코스를 실제로 완주하면 기록을 공유할 수 있어요.</p>';
    p.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{ const r=L[b.dataset.r]; p.innerHTML=''; send({body:'',km:+(r.dist/1000).toFixed(2),sec:r.dur,mon:r.course}); }); };
}
async function send(x){
  const k=x.mon||S.partner, m=S.mons[k], row={room:ch.room,nick:cs.nick,...(m?{mon:k,lv:levelOf(m.exp)}:{}),...x};
  try{ if(CH.url) await chApi('POST','messages',row); else DEMO.push({...row,id:Date.now(),uid:'me',at:new Date().toISOString()}); await pull(true); return true; }catch(e){ chFail(e); return false; }
}

document.addEventListener('click',e=>{
  const t=e.target.closest('[data-go],[data-c],[data-back],[data-start],[data-gpx],[data-mon],[data-free],[data-room]'); if(!t) return;
  if(t.dataset.go){ if(watchHere!=null){ navigator.geolocation.clearWatch(watchHere); watchHere=null; } ({home:()=>{home();show('home');},courses,dex,log,bag,chat})[t.dataset.go](); }
  else if(t.dataset.room) room(t.dataset.room);
  else if(t.dataset.mon) mon(t.dataset.mon);
  else if(t.dataset.free) freeRun();
  else if(t.dataset.c) course(t.dataset.c);
  else if(t.hasAttribute('data-back')){ if(watchHere!=null){ navigator.geolocation.clearWatch(watchHere); watchHere=null; } courses(); }
  else if(t.dataset.start) start(t.dataset.start);
  else if(t.dataset.gpx) gpx(t.dataset.gpx);
});
window.addEventListener('beforeunload',e=>{ if((R&&!R.done)||(F&&!F.done)){ e.preventDefault(); e.returnValue=''; } });

window.__runmon={get run(){return R;}, sprite:(id,st,eq)=>sprite(C.find(c=>c.id===id),st,eq), capture:id=>capture(C.find(c=>c.id===id),{exp:0,comp:1}), wear:loadWear, ids:()=>C.map(c=>c.id)};
const J=u=>fetch(u+V).then(r=>r.ok?r.json():[]).catch(()=>[]);
Promise.all([fetch('courses.json'+V).then(r=>r.json()), J('routefirst.json'), J('gridpix.json'), fetch('art.json'+V).then(r=>r.ok?r.json():null).catch(()=>null), pic('mon.png'+V), pic('gear.png'+V), fetch('chat.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>CH)]).then(async ([d,rf,gp,ar,at,gi,cc])=>{ CH=cc; ART=ar; ATLAS=at; GEARIMG=gi; await Promise.all(Object.keys(S.equip).filter(k=>S.equip[k].body).map(loadWear));  rf.forEach(x=>x.rf=true); gp.forEach(x=>{x.rf=true;x.gp=true;}); C=gp.concat(d,rf); award({dist:0,date:today(),mode:'seoul'}); save(); home(); }).catch(()=>{ $('#home').innerHTML='<h1>런몬 필드 테스트</h1><p>코스 데이터를 불러오지 못했어요. 새로고침해 주세요.</p>'; });
}
