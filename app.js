{
// ===== 런몬 필드 테스트 =====
const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY = 'runmon-field-v1';
const MULT = {'입문':1,'쉬움':1,'보통':1.15,'어려움':1.3};
const STAGE = ['아기','성장','완전체'];
const ITEM_AT = [.25,.55,.85];
const fresh = () => ({mons:{},items:{},runs:[],coins:0,egg:0,hatched:0,quest:{},badges:[],equip:{},partner:null,days:[]});
let C = [], MON = null, S = load(), R = null, sim = null, toastT = 0, maps = {};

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
const AL='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ+/';
// 옷·액세서리: slot, 그리는 방법. 몸통 옷은 음영(0~3)을 살려 색만 바꾼다
const GEAR={
  '비니':{slot:'head',k:'beanie',c:['#165a4c','#239063','#1ebc73','#91db69']}, '선장 모자':{slot:'head',k:'captain'}, '네온 헤드밴드':{slot:'head',k:'band',c:'#30e1b9'},
  '리본 핀':{slot:'head',k:'bow',c:'#f04f78'}, '수영 고글':{slot:'head',k:'band',c:'#4d9be6'}, '황금 왕관':{slot:'head',k:'crown'}, '별빛 헤일로':{slot:'head',k:'halo'},
  '나비 넥타이':{slot:'neck',k:'tie',c:'#e83b3b'}, '가죽 초커':{slot:'neck',k:'choker',c:'#45293f'}, '야광 밴드':{slot:'neck',k:'choker',c:'#d5e04b'},
  '기타 피크 목걸이':{slot:'neck',k:'pick'}, '스마트워치':{slot:'neck',k:'choker',c:'#323353'}, '방울 목걸이':{slot:'neck',k:'bell'},
  '야구 점퍼':{slot:'body',r:['#6e2727','#b33831','#e83b3b','#f68181'],p:(x,y)=>x%6===0?'#ffffff':0}, '데님 재킷':{slot:'body',r:['#323353','#484a77','#4d65b4','#4d9be6'],p:(x,y)=>(x+y)%5===0?'#8fd3ff':0},
  '후드티':{slot:'body',r:['#3e3546','#625565','#7f708a','#9babb2']}, '하와이안 셔츠':{slot:'body',r:['#0b5e65','#0b8a8f','#0eaf9b','#30e1b9'],p:(x,y)=>(x*3+y*5)%11===0?'#f9c22b':(x*7+y)%13===0?'#f04f78':0},
  '한복 조끼':{slot:'body',r:['#45293f','#753c54','#a24b6f','#cf657f'],p:(x,y)=>y%7===0?'#f9c22b':0}, '앞치마':{slot:'body',r:['#7f708a','#9babb2','#c7dcd0','#ffffff']},
  '망토':{slot:'body',r:['#45293f','#6e2727','#b33831','#e83b3b'],p:(x,y)=>y%9===0?'#f9c22b':0}, '별 망토':{slot:'body',r:['#2e222f','#323353','#484a77','#4d65b4'],p:(x,y)=>(x*5+y*3)%9===0?'#fbff86':0}};
function px(x,col,a,b,w=1,h=1){ x.fillStyle=col; x.fillRect(a,b,w,h); }
function gear(x, grid, an, name){
  const g=GEAR[name]; if(!g||!an) return; const [cx,cy,w]=an.hat||[], [nx,ny]=an.neck||[], O='#2e222f', solid=(a,b)=>grid[b]&&grid[b][a]&&grid[b][a]!=='.';
  if(g.k==='beanie'){ const hw=Math.round(w/2)+1, x0=Math.round(cx)-hw, y0=Math.round(cy)-4; px(x,O,x0+1,y0-1,hw*2-2,1); for(let j=0;j<5;j++) px(x,j===4?g.c[3]:g.c[j<2?2:1],x0+(j===0?1:0),y0+j,hw*2-(j===0?2:0),1); for(let i=x0;i<x0+hw*2;i+=2) px(x,g.c[0],i,y0+4,1,1); px(x,O,x0-1,y0+1,1,4); px(x,O,x0+hw*2,y0+1,1,4); px(x,'#fbff86',Math.round(cx)-1,y0-3,2,2); px(x,O,Math.round(cx)-2,y0-3,1,2); px(x,O,Math.round(cx)+1,y0-3,1,2); }
  else if(g.k==='captain'){ const x0=Math.round(cx)-5, y0=Math.round(cy)-5; px(x,O,x0,y0-1,10,1); px(x,'#ffffff',x0,y0,10,3); px(x,'#c7dcd0',x0,y0+2,10,1); px(x,O,x0-1,y0,1,4); px(x,O,x0+10,y0,1,4); px(x,'#323353',x0-2,y0+3,14,2); px(x,'#f9c22b',x0+4,y0+1,2,1); }
  else if(g.k==='band'){ const y0=Math.round(cy)+1; for(let a=0;a<40;a++){ if(solid(a,y0)) px(x,g.c,a,y0,1,1); if(solid(a,y0+1)) px(x,'#2e222f',a,y0+1,1,1); } px(x,'#ffffff',Math.round(cx)-3,y0,1,1); }
  else if(g.k==='bow'){ const a=Math.round(cx+w/2)-3, b=Math.round(cy)-2; [[0,0],[0,1],[0,2],[1,1],[3,1],[4,0],[4,1],[4,2]].forEach(([i,j])=>px(x,g.c,a+i,b+j)); px(x,'#fbff86',a+2,b+1); px(x,'#c32454',a+1,b+2); px(x,'#c32454',a+3,b+2); }
  else if(g.k==='crown'){ const x0=Math.round(cx)-4, y0=Math.round(cy)-4; [[0,0],[0,1],[0,2],[0,3],[2,1],[2,2],[2,3],[4,0],[4,1],[4,2],[4,3],[6,1],[6,2],[6,3],[8,0],[8,1],[8,2],[8,3],[1,2],[1,3],[3,2],[3,3],[5,2],[5,3],[7,2],[7,3]].forEach(([i,j])=>px(x,j<2?'#fbff86':'#f9c22b',x0+i,y0+j)); px(x,'#e83b3b',x0+4,y0+2); px(x,'#cd683d',x0,y0+4,9,1); }
  else if(g.k==='halo'){ const x0=Math.round(cx)-5, y0=Math.round(cy)-6; px(x,'#fbff86',x0+1,y0,8,1); px(x,'#fbff86',x0+1,y0+2,8,1); px(x,'#fbff86',x0,y0+1,1,1); px(x,'#fbff86',x0+9,y0+1,1,1); }
  else if(g.k==='tie'){ const a=Math.round(nx)-3, b=Math.round(ny)-1; [[0,0],[0,1],[0,2],[1,1],[1,0],[1,2],[5,1],[5,0],[5,2],[4,1],[4,0],[4,2]].forEach(([i,j])=>px(x,g.c,a+i,b+j)); px(x,'#6e2727',a+2,b,2,3); px(x,'#f68181',a,b,1,1); }
  else if(g.k==='choker'||g.k==='bell'||g.k==='pick'){ const y0=Math.round(ny)-1; for(let a=0;a<40;a++) if(solid(a,y0)&&Math.abs(a-nx)<9) px(x,g.k==='choker'?g.c:'#c7dcd0',a,y0,1,1);
    if(g.k==='bell'){ px(x,'#f9c22b',Math.round(nx)-1,y0+1,2,2); px(x,'#fbff86',Math.round(nx)-1,y0+1); } else if(g.k==='pick'){ px(x,'#e83b3b',Math.round(nx)-1,y0+1,3,1); px(x,'#e83b3b',Math.round(nx),y0+2); } else px(x,'#f9c22b',Math.round(nx),y0); }
}
function sprite(c, stage=1, eq, blink){
  if(eq===undefined||eq===null) eq=S.equip[c.id]||{};
  const k=c.id+stage+JSON.stringify(eq)+(blink?'b':''); if(spriteCache[k]) return spriteCache[k];
  const st=MON&&MON.mons[c.id]&&MON.mons[c.id][stage-1];
  if(st){ const cv=document.createElement('canvas'); cv.width=cv.height=40; const x=cv.getContext('2d');
    const body=eq.body&&GEAR[eq.body];
    st.rows.forEach((r,j)=>{ for(let i=0;i<r.length;i++){ const ch=r[i]; if(ch==='.') continue; const t=st.torso[j][i]; let col='#'+MON.pal[AL.indexOf(ch)]; if(body&&t!=='.'){ col=(body.p&&body.p(i,j))||body.r[+t]; } x.fillStyle=col; x.fillRect(i,j,1,1);} });
    if(blink&&st.eyes) st.eyes.forEach(([ex,ey,w,h])=>{ const d=x.getImageData(ex-1,ey+1,1,1).data, sk=d[3]?`rgb(${d[0]},${d[1]},${d[2]})`:'#000'; x.fillStyle=sk; x.fillRect(ex,ey,w,h); x.fillStyle='#2e222f'; x.fillRect(ex,ey+h-2,w,1); });
    if(eq.neck) gear(x,st.rows,st,eq.neck); if(eq.head) gear(x,st.rows,st,eq.head);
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
function monName(c,m){ return (m&&m.shiny?'이로치 ':'')+c.mon+(stageOf(m)>1?' · '+STAGE[stageOf(m)-1]:''); }
function shapeSVG(path,stroke='#FB923C',w=4){ const g=build(path), xs=g.xy.map(p=>p[0]), ys=g.xy.map(p=>p[1]); const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys), s=88/Math.max(x1-x0,y1-y0); const pts=g.xy.map(p=>((p[0]-x0)*s+6+(88-(x1-x0)*s)/2).toFixed(1)+','+((y1-p[1])*s+6+(88-(y1-y0)*s)/2).toFixed(1)).join(' '); return `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/></svg>`; }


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
  {id:'shiny', t:'반짝반짝', d:'이로치 획득', f:()=>Object.values(S.mons).some(m=>m.shiny)},
  {id:'egg', t:'부화 성공', d:'알 첫 부화', f:()=>S.hatched>=1},
  {id:'dawn', t:'새벽 러너', d:'오전 7시 전 달리기', f:()=>S.runs.some(r=>r.hour<7&&r.dist>=300)},
  {id:'night', t:'야간 러너', d:'밤 9시 이후 달리기', f:()=>S.runs.some(r=>r.hour>=21&&r.dist>=300)},
  {id:'dress', t:'패셔니스타', d:'몬스터에게 옷 입히기', f:()=>Object.values(S.equip).some(e=>e&&(e.head||e.neck||e.body))}];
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
  BADGES.forEach(b=>{ if(!S.badges.includes(b.id)&&b.f()){ S.badges.push(b.id); S.coins+=50; out.push(`배지 획득: ${b.t} +50코인`); } });
  return out;
}
const EGG=['....oooo....','..oowwwwoo..','.owwwwwwwso.','.owwssswwso.','owwwwwwwwwso','owwwwwwwwwso','owsswwwwssso','owwwwwwwwwso','owwwwwwwwsso','.owwwwwwsso.','.osswwwssso.','..oosssoo...'];
let eggURL=null; function eggImg(){ if(eggURL) return eggURL; const cv=document.createElement('canvas'); cv.width=cv.height=14; const x=cv.getContext('2d'), P={o:'#2e222f',w:'#fdcbb0',s:'#e6904e'}; EGG.forEach((r,j)=>{ for(let i=0;i<r.length;i++) if(r[i]!=='.'){ x.fillStyle=P[r[i]]; x.fillRect(i+1,j+1,1,1);} }); x.fillStyle='#30e1b9'; [[5,4],[6,4],[8,7],[4,8]].forEach(([a,b])=>x.fillRect(a,b,1,1)); return eggURL=cv.toDataURL(); }
function mood(){ const last=S.runs.find(r=>r.dist>=300); if(!last) return ['처음 만났어요. 같이 달려 볼까요?','']; const d=Math.round((new Date(today())-new Date(last.date))/864e5);
  return d<=0?['오늘 같이 달려서 신났어요!','happy']:d===1?['내일도 같이 달려요!','']:d<=3?[`${d}일째 기다리는 중… 산책이라도 가요`,'sad']:[`${d}일째 시무룩해요. 짧게라도 달려요!`,'sad']; }

// 눈 깜빡임: data-b="코스id|단계" 가 붙은 큰 몬스터 그림만
setInterval(()=>{ document.querySelectorAll('img[data-b]').forEach(im=>{ if(!im.offsetParent||im.style.filter) return; const [id,st]=im.dataset.b.split('|'), c=C.find(x=>x.id===id); if(!c) return; const o=im.src; im.src=sprite(c,+st,null,true); setTimeout(()=>{ if(im.src.length&&!im.style.filter) im.src=o; },160); }); },3400);

// ----- 화면 전환 -----
function show(id){ document.querySelectorAll('#app>section').forEach(s=>s.classList.toggle('hide',s.id!==id)); document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.go===id)); $('#nav').classList.toggle('hide',id==='run'); window.scrollTo(0,0); }
function weekStats(){ const w=weekKey(), wk={}; S.runs.filter(r=>r.complete).forEach(r=>{ const k=weekKey(new Date(r.date+'T12:00')); wk[k]=(wk[k]||0)+1; }); let streak=0, d=new Date(); if((wk[w]||0)<3) d.setDate(d.getDate()-7); while((wk[weekKey(d)]||0)>=3){ streak++; d.setDate(d.getDate()-7); } return {n:wk[w]||0, streak}; }

function top(){ return `<div class="hud"><span class="pill">코인 <b>${S.coins}</b></span><span class="pill fire">연속 <b>${dayStreak()}</b>일</span><span class="pill">배지 <b>${S.badges.length}</b>/${BADGES.length}</span></div>`; }
function home(){
  if(!S.partner||!S.mons[S.partner]) S.partner=Object.keys(S.mons)[0]||null;
  const hz=hot(), ws=weekStats(), got=Object.keys(S.mons).length, qs=qState(), pc=S.partner&&C.find(x=>x.id===S.partner), pm=pc&&S.mons[pc.id], [md,mc]=mood();
  $('#home').innerHTML = `${top()}<h1>런몬</h1><p class="mut">서울 코스 ${C.length}개 · 모은 몬스터 ${got}/${C.length}</p>
  <div class="card hero">${pm?`<button class="pmon ${mc}" data-mon="${pc.id}" aria-label="파트너 보기"><img class="px bob${pm.shiny?' shiny':''}" data-b="${pc.id}|${stageOf(pm)}" alt="" src="${sprite(pc,stageOf(pm))}"></button>
    <div><span class="mut">파트너</span><b>${esc(monName(pc,pm))} · Lv.${levelOf(pm.exp)}</b><div class="lv"><i style="width:${lvFrac(pm.exp)*100}%"></i></div><p class="mut">${esc(md)}</p><p class="mut">어떤 달리기든 1km마다 경험치 +25</p></div>`
    :`<div class="pmon"><img class="px bob" alt="" src="${eggImg()}"></div><div><b>첫 몬스터를 만나 보세요</b><p class="mut">코스를 완주하면 몬스터를 얻고, 그 몬스터가 파트너가 돼요. 파트너는 어떤 달리기를 해도 함께 자라요.</p></div>`}</div>
  <div class="card"><div class="row"><img class="px" alt="" src="${eggImg()}" style="width:42px;height:42px"><div class="sp"><b>알 부화까지 ${Math.max(0,EGG_KM-S.egg).toFixed(1)}km</b><div class="prog" style="margin:4px 0 0"><i style="width:${S.egg/EGG_KM*100}%"></i></div><span class="mut">${EGG_KM}km마다 옷·액세서리·젤리가 나와요 · 지금까지 ${S.hatched}개 부화</span></div></div></div>
  <div class="card"><b>오늘의 퀘스트</b> <span class="mut">${qs.filter(q=>q.got).length}/3 · 자정에 바뀌어요</span>
  ${qs.map(q=>`<div class="q${q.got?' ok':''}"><span>${q.got?'✓':'○'} ${esc(q.t)}</span><span class="mut">${q.u?q.cur.toFixed(1)+'/'+q.goal+'km':q.cur+'/'+q.goal} · ${q.c}코인</span></div>`).join('')}
  <p class="mut">3개 모두 끝내면 레벨업 젤리를 더 줘요.</p></div>
  <button class="btn" data-free="1">자유 달리기 · 아무 길이나</button>
  <p class="mut" style="text-align:center">코스가 멀어도 괜찮아요. 거리만큼 코인, 알, 파트너 경험치, 퀘스트가 쌓여요.</p>
  <div class="card"><div class="row"><div class="sp"><b>이번 주 코스 완주 ${ws.n}/3</b><br><span class="mut">주 3회를 채우면 연속 기록이 이어져요 · 연속 ${ws.streak}주</span></div><span class="tag hot">출몰 ×2</span></div>
  <p class="mut">이번 주 출몰 지역: ${hz.map(i=>esc(C.find(c=>c.id===i).area)).join(', ')} (경험치 2배)</p></div>
  <h2>코스</h2>
  ${C.map((c,i)=>{ const m=S.mons[c.id]; return `${c.gp&&!(C[i-1]||{}).gp?'<h2>격자 도트 시안 · 블록 한 칸이 도트 한 칸</h2>':''}${c.rf&&!c.gp&&!(C[i-1]||{}).rf?'<h2>새 방식 시안 · 길이 먼저, 몬스터는 그 모양으로</h2>':''}<button class="cl" data-c="${c.id}"><div class="thumb">${m?`<img class="px${m.shiny?' shiny':''}" alt="" src="${sprite(c,stageOf(m))}">`:`<img class="px" alt="" style="filter:brightness(0) opacity(.55)" src="${sprite(c,1,{})}">`+'<span class="q">?</span>'}</div>
    <div><b>${esc(c.name)}</b><span class="mut">${esc(c.gu)} · ${c.km}km · ${esc(c.diff)}</span><br>${hz.includes(c.id)?'<span class="tag hot">출몰</span>':''}${m?`<span class="tag ok">Lv.${levelOf(m.exp)} · ${m.comp}회</span>`:'<span class="tag">미획득</span>'}</div><span class="mut">›</span></button>`; }).join('')}`;
}

// ----- 몬스터 화면: 진화 단계, 옷 입히기, 젤리, 파트너 -----
function mon(id){
  const c=C.find(x=>x.id===id), m=S.mons[id]; if(!m) return course(id);
  const eq=S.equip[id]||(S.equip[id]={}), st=stageOf(m), own=k=>(S.items[k]||0)>0;
  const slot=(sl,lab)=>`<p class="mut">${lab}</p><div class="chips"><button class="chip${!eq[sl]?' on':''}" data-eq="${sl}|">없음</button>${Object.keys(GEAR).filter(k=>GEAR[k].slot===sl&&own(k)).map(k=>`<button class="chip${eq[sl]===k?' on':''}" data-eq="${sl}|${esc(k)}">${esc(k)}</button>`).join('')||'<span class="mut">&nbsp;아직 없어요</span>'}</div>`;
  const need=[`처음 완주`,`완주 3회 또는 Lv.5`,`완주 10회 또는 Lv.12`];
  $('#mon').innerHTML=`<button class="btn g s" data-go="dex" style="width:auto">‹ 도감</button>
  <div class="mon st${st}"><img class="px bob${m.shiny?' shiny':''}" data-b="${id}|${st}" alt="${esc(c.mon)}" src="${sprite(c,st)}"></div>
  <h1>${esc(monName(c,m))}</h1><p class="mut">${esc(c.type)} 타입 · ${esc(c.area)} · 완주 ${m.comp}회${m.best?` · 최고 ${fmtT(m.best)}`:''}</p>
  <div class="card"><b>Lv.${levelOf(m.exp)}</b> <span class="mut">경험치 ${m.exp}</span><div class="lv"><i style="width:${lvFrac(m.exp)*100}%"></i></div>
  <div class="bar"><button class="btn g s" id="feed" ${own('레벨업 젤리')?'':'disabled'}>젤리 먹이기 (${S.items['레벨업 젤리']||0}개) +100</button><button class="btn g s" id="ptn" ${S.partner===id?'disabled':''}>${S.partner===id?'지금 파트너':'파트너로 정하기'}</button></div></div>
  <h2>진화</h2><div class="evo">${[1,2,3].map(k=>`<div class="card${k<=st?'':' lock'}"><img class="px" alt="" src="${sprite(c,k,k<=st?eq:{})}" style="${k<=st?'':'filter:brightness(0) opacity(.6)'}"><b>${STAGE[k-1]}</b><span class="mut">${k<=st?'달성':need[k-1]}</span></div>`).join('')}</div>
  <h2>꾸미기</h2><div class="card">${slot('head','머리')}${slot('neck','목')}${slot('body','옷')}<p class="mut">아이템은 코스 완주, 알 부화, 상점에서 얻어요. 하나 있으면 모든 몬스터에게 입힐 수 있어요.</p></div>
  <button class="btn g" data-c="${id}">이 코스 보기</button>`;
  show('mon');
  $('#feed').onclick=()=>{ if(!own('레벨업 젤리')) return; S.items['레벨업 젤리']--; const s0=stageOf(m); m.exp+=100; const nb=award({dist:0,date:today(),mode:'seoul'}).filter(t=>t.startsWith('배지')); save(); if(stageOf(m)===s0) toast('냠냠! 경험치 +100'+(nb[0]?' · '+nb[0]:'')); mon(id); if(stageOf(m)>s0) evoFx($('#mon .mon img'), c, s0, stageOf(m)); };
  $('#ptn').onclick=()=>{ S.partner=id; save(); toast(`${c.mon}가 파트너가 됐어요`); mon(id); };
  document.querySelectorAll('[data-eq]').forEach(b=>b.onclick=()=>{ const [sl,k]=b.dataset.eq.split('|'); eq[sl]=k||undefined; const nb=award({dist:0,date:today(),mode:'seoul'}).filter(t=>t.startsWith('배지')); save(); if(nb[0]) toast(nb[0]); mon(id); });
}

// ----- 가방·상점 -----
function shopToday(){ const n=seed('shop'+today()), ks=Object.keys(GEAR); const a=[]; for(let i=0;a.length<3;i++){ const k=ks[(n>>>i*3)%ks.length]||ks[i%ks.length]; if(!a.includes(k)) a.push(k); } return a; }
const price = k => k==='레벨업 젤리'?60:RARE.includes(k)?300:150;
function bag(){
  const items=Object.entries(S.items).filter(([k,v])=>v>0), sh=['레벨업 젤리',...shopToday()];
  $('#bag').innerHTML=`${top()}<h1>가방</h1>
  <h2>오늘의 상점</h2><p class="mut">자정마다 물건이 바뀌어요. 코인은 달린 거리, 퀘스트, 배지로 모아요.</p>
  <div class="card">${sh.map(k=>`<div class="q"><span>${esc(k)}${RARE.includes(k)?' <span class="tag hot">희귀</span>':''}${GEAR[k]?` <span class="mut">${({head:'머리',neck:'목',body:'옷'})[GEAR[k].slot]}</span>`:' <span class="mut">경험치 +100</span>'}</span><button class="btn s buy" data-buy="${esc(k)}" ${S.coins<price(k)?'disabled':''}>${price(k)}코인</button></div>`).join('')}</div>
  <h2>가진 아이템</h2><div class="card">${items.length?items.map(([k,v])=>`<span class="tag">${esc(k)} ×${v}</span>`).join(' '):'<span class="mut">아직 아이템이 없어요. 완주하거나 알을 부화시켜 보세요.</span>'}<p class="mut">옷과 액세서리는 도감에서 몬스터를 누르면 입힐 수 있어요.</p></div>
  <h2>배지</h2><div class="badges">${BADGES.map(b=>`<div class="badge${S.badges.includes(b.id)?' on':''}"><b>${esc(b.t)}</b><span>${esc(b.d)}</span></div>`).join('')}</div>`;
  show('bag');
  document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{ const k=b.dataset.buy, p=price(k); if(S.coins<p) return; S.coins-=p; S.items[k]=(S.items[k]||0)+1; save(); toast(`${k}을(를) 샀어요`); bag(); });
}

// ----- 자유 달리기: 코스 없이 거리만 잰다 -----
let F=null;
function freeRun(){
  F={t0:null,last:null,dist:0,pts:[],done:false,kmSaid:0};
  $('#run').innerHTML=`<div class="row"><b class="sp">자유 달리기</b><span class="mut" id="gps">GPS 대기</span></div>
  <div class="mon"><img class="px bob" alt="" src="${S.partner&&S.mons[S.partner]?sprite(C.find(x=>x.id===S.partner),stageOf(S.mons[S.partner])):eggImg()}"></div>
  <div class="stats"><div><b id="sT">0:00</b><span>시간</span></div><div><b id="sD">0.00</b><span>km</span></div><div><b id="sP">-</b><span>평균 페이스</span></div></div>
  <p class="mut" id="fq">알 부화까지 ${Math.max(0,EGG_KM-S.egg).toFixed(1)}km</p>
  <div class="bar"><button class="btn g" id="vo">${S.voiceOff?'음성 켜기':'음성 끄기'}</button><button class="btn r" id="stop">달리기 끝내기</button></div>
  <p class="mut">화면을 켜 둔 채로 달려 주세요.</p>`;
  show('run'); wake(); say('자유 달리기를 시작해요');
  $('#vo').onclick=e=>{ S.voiceOff=!S.voiceOff; save(); e.target.textContent=S.voiceOff?'음성 켜기':'음성 끄기'; };
  $('#stop').onclick=()=>freeEnd();
  if(navigator.geolocation) F.watch=navigator.geolocation.watchPosition(p=>freePos([p.coords.latitude,p.coords.longitude],p.coords.accuracy,Date.now()), e=>{ $('#gps').textContent=e.code===1?'위치 권한 꺼짐':'GPS 찾는 중'; if(e.code===1) toast(geoErr(e)); }, {enableHighAccuracy:true,maximumAge:0,timeout:30000});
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
  $('#result').innerHTML=`<h1>자유 달리기 끝!</h1><div class="stats"><div><b>${fmtT(run.dur)}</b><span>시간</span></div><div><b>${(run.dist/1000).toFixed(2)}</b><span>km</span></div><div><b>${fmtP(run.dur,run.dist)}</b><span>페이스</span></div></div>
  <div class="card rew"><b>받은 보상</b>${rew.length?rew.map(t=>`<p>${esc(t)}</p>`).join(''):'<p class="mut">300m 넘게 달리면 연속 기록과 보상이 쌓여요.</p>'}<p class="mut">알 ${S.egg.toFixed(1)}/${EGG_KM}km · 코인 ${S.coins}</p></div>
  <div class="bar"><button class="btn g" data-go="home">홈</button><button class="btn g" data-go="bag">가방</button></div>${run.pts.length>1?'<button class="btn g s" style="margin-top:10px" data-gpx="'+run.id+'">이번 기록 GPX 파일로 저장</button>':''}`;
  show('result'); say('수고했어요'); buzz([100,50,100]);
}

let here = null, watchHere = null;
function course(id){
  const c=C.find(x=>x.id===id), m=S.mons[c.id];
  $('#course').innerHTML = `<button class="btn g s" data-back style="width:auto">‹ 코스 목록</button>
  <h1>${esc(c.name)}</h1><p class="mut">${esc(c.area)} · ${c.km}km · 일치도 ${c.match}% · ${esc(c.type)} 타입</p>
  <div class="map" id="mapC"></div>
  <div class="card"><div class="row"><img class="px${m&&m.shiny?' shiny':''}" style="width:64px;height:64px;${m?'':'filter:brightness(0)'}" alt="" src="${sprite(c,stageOf(m))}"><div class="sp"><b>${m?esc(monName(c,m)):'??? (완주하면 획득)'}</b><br><span class="mut">${m?`Lv.${levelOf(m.exp)} · 완주 ${m.comp}회 · 최고 ${fmtT(m.best)}`:'완주 3회(또는 Lv.5)면 성장, 10회(또는 Lv.12)면 완전체로 진화해요'}</span></div></div>
  <p class="mut">코스 아이템: ${c.items.map(esc).join(', ')} (완주하면 받아요)</p></div>
  ${c.pen?'<p class="mut">주황 실선은 그림이 남는 구간, 점선은 이동만 하는 구간이에요. 노란 점은 별자리 별이에요.</p>':''}
  <button class="btn g s" id="pv">완주 연출 미리 보기</button><div id="pvOut"></div>
  <p id="toStart" class="mut">출발점까지 거리를 확인하는 중…</p>
  <button class="btn" data-start="seoul">서울 코스 달리기 시작</button>
  <h2>서울이 아니라면</h2>
  <div class="card"><b>내 동네 테스트</b><p class="mut">코스 모양을 지금 위치로 옮기고 줄인 뒤, 동네 인도·골목·공원길에 맞춰요. 모양은 조금 달라질 수 있고 판정은 조금 느슨해요.</p>
  <label class="mut" for="lkm">거리 <b id="lkmv">1.0</b>km</label><input id="lkm" type="range" min="0.6" max="3" step="0.1" value="1">
  <button class="btn g" data-start="local">내 위치에서 테스트 시작</button></div>
  <div class="card"><b>가상 달리기</b><p class="mut">GPS 없이 코스를 빠르게 재생해 완주 판정과 보상을 확인해요. 기록에는 '가상'으로 남아요.</p>
  <label class="mut" for="spd">재생 속도 <b id="spdv">30</b>배</label><input id="spd" type="range" min="5" max="120" step="5" value="30">
  <button class="btn g" data-start="sim">가상 달리기 시작</button></div>`;
  show('course');
  drawMap('mapC', c.path, null, c);
  $('#pv').onclick = () => { $('#pvOut').innerHTML='<div class="card" id="artBox"></div>'; artShow($('#artBox'), c, S.mons[c.id]); };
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
  <p class="mut">화면이 꺼지면 위치 기록이 멈출 수 있어요. 달리는 동안 화면을 켜 두세요.</p>`;
  show('run');
  const m=drawMap('mapR', path, true, mode==='sim'||mode==='seoul'?c:(path.length===c.path.length?c:null));
  if(m){ R.me=L.circleMarker(path[0],{radius:7,color:'#07050F',weight:3,fillColor:'#FACC15',fillOpacity:1}).addTo(m); R.trail=L.polyline([], {color:'#4ADE80',weight:4}).addTo(m); R.cpL=g.cps.map(p=>L.circleMarker(unproj(path[0])(p.xy),{radius:4,color:'#B6AED8',weight:1,fillOpacity:.5}).addTo(m)); R.map=m; }
  $('#stop').onclick=()=>finish(false);
  $('#vo').onclick=e=>{ S.voiceOff=!S.voiceOff; save(); e.target.textContent=S.voiceOff?'음성 켜기':'음성 끄기'; };
  wake();
  if(mode==='sim') simRun(+$('#spd').value);
  else if(navigator.geolocation){ R.watch=navigator.geolocation.watchPosition(p=>onPos([p.coords.latitude,p.coords.longitude],p.coords.accuracy,Date.now()), e=>{ $('#gps').textContent=e.code===1?'위치 권한 꺼짐':'GPS 찾는 중'; if(e.code===1) toast(geoErr(e)); }, {enableHighAccuracy:true,maximumAge:0,timeout:30000}); }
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
  if(!M && f>=.4){ const avg=(t-R.t0)/1000/Math.max(R.dist,1); R.mission={d0:R.dist,t0:t,avg,len:R.mode==='local'?200:300}; $('#msn').textContent=`미션: 도망치는 ${R.c.mon}! 다음 ${R.mission.len}m를 지금보다 빠르게 달려요`; say(`미션! ${R.c.mon}가 도망쳐요. 다음 ${R.mission.len}미터를 지금보다 빠르게!`); buzz([100,60,100]); return; }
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

function result(r){
  const {c,run,ok,m}=r;
  $('#result').innerHTML = ok ? `<h1>${r.first?'새 몬스터 획득!':r.evo?'진화했어요!':'완주!'}</h1><p class="mut">${esc(c.name)} · ${run.mode==='sim'?'가상 달리기':run.mode==='local'?'내 동네 테스트':'서울 코스'}</p>
    <div class="mon st${stageOf(m)}"><img class="px pop${m.shiny?' shiny':''}" data-b="${c.id}|${stageOf(m)}" alt="${esc(c.mon)}" src="${sprite(c,stageOf(m))}"></div>
    <h2>${esc(monName(c,m))} · Lv.${levelOf(m.exp)}</h2><div class="card" id="artBox"></div>
    ${r.shinyNow?'<p style="color:var(--gold)">희귀한 이로치가 나타났어요!</p>':''}${r.lvUp?'<p style="color:var(--acc)">레벨이 올랐어요!</p>':''}
    <div class="stats"><div><b>${fmtT(run.dur)}</b><span>시간${r.pb?' · 최고':''}</span></div><div><b>${(run.dist/1000).toFixed(2)}</b><span>km</span></div><div><b>${fmtP(run.dur,run.dist)}</b><span>페이스</span></div></div>
    <div class="card"><b>경험치 +${r.gain}</b><p class="mut">${r.why.map(esc).join(' · ')}</p><div class="lv"><i style="width:${lvFrac(m.exp)*100}%"></i></div>
    <p class="mut">완주 ${m.comp}회 · ${stageOf(m)===1?`${3-m.comp}번 더 완주하면 성장`:stageOf(m)===2?`${Math.max(0,10-m.comp)}번 더 완주하거나 Lv.12면 완전체`:'완전체 달성'}${run.seg?` · 1km 구간 ${fmtT(run.seg)}`:''}</p>
    ${r.items.length?`<p>받은 아이템: ${r.items.map(esc).join(', ')}</p>`:''}</div>
    <button class="btn" id="mk">완주 카드 만들기</button><div id="cardOut"></div>`
  : `<h1>달리기를 멈췄어요</h1><p class="mut">${esc(c.name)} · 체크포인트 ${run.cps} · ${(run.dist/1000).toFixed(2)}km · ${fmtT(run.dur)}</p>
    <div class="card"><p>${r.part?`절반 넘게 달려서 ${esc(c.mon)}에게 경험치 +${r.part}를 줬어요.`:'완주해야 몬스터를 얻을 수 있어요. 다음에 다시 도전해요!'}</p></div>`;
  if(r.rew&&r.rew.length) $('#result').innerHTML += `<div class="card rew"><b>받은 보상</b>${r.rew.map(t=>`<p>${esc(t)}</p>`).join('')}<p class="mut">알 ${S.egg.toFixed(1)}/${EGG_KM}km · 코인 ${S.coins}</p></div>`;
  $('#result').innerHTML += `<div class="bar"><button class="btn g" data-c="${c.id}">이 코스 다시</button><button class="btn g" data-go="home">코스 목록</button></div>${run.pts.length>1?'<button class="btn g s" style="margin-top:10px" data-gpx="'+run.id+'">이번 기록 GPX 파일로 저장</button>':''}`;
  show('result');
  if(ok) artShow($('#artBox'), c, m, run.pts);
  if(ok&&r.evo) evoFx($('#result .mon img'), c, r.st0, stageOf(m));
  if(ok){ say(r.first?`${c.mon}를 얻었어요!`:'완주! 수고했어요'); buzz([100,50,100,50,300]); $('#mk').onclick=()=>shareCard(r); }
}

// 진화 연출: 흰 실루엣으로 옛 모습과 새 모습이 점점 빠르게 바뀌다가 번쩍
function evoFx(img, c, a, b){
  if(!img) return; const A=sprite(c,a), B=sprite(c,b), box=img.parentElement; img.classList.remove('pop','bob'); img.style.filter='brightness(0) invert(1)';
  say('어? 몸이 빛나기 시작했어요!'); let t=0, k=0; const go=()=>{ k++; img.src=k%2?B:A; t+=Math.max(45,320-k*18); if(t<2600) setTimeout(go,Math.max(45,320-k*18)); else { img.src=B; box.classList.add('flash'); setTimeout(()=>{ img.style.filter=''; img.dataset.b=c.id+'|'+b; img.classList.add('pop'); box.classList.remove('flash'); say(`${c.mon}가 ${STAGE[b-1]} 모습으로 진화했어요!`); toast(`진화했어요! ${STAGE[b-1]} 모습이 됐어요`); buzz([80,40,80,40,400]); },350); } };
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

function shareCard(r){
  const {c,run,m}=r, cv=document.createElement('canvas'); cv.width=1080; cv.height=1350; const x=cv.getContext('2d');
  const gr=x.createLinearGradient(0,0,0,1350); gr.addColorStop(0,'#1E1B4B'); gr.addColorStop(.6,'#3B0764'); gr.addColorStop(1,'#9D174D'); x.fillStyle=gr; x.fillRect(0,0,1080,1350);
  for(let i=0;i<90;i++){ x.fillStyle=i%7?'#FFFFFF55':'#FACC15'; const s=i%5?4:8; x.fillRect((i*397)%1080,(i*211)%700,s,s); }
  const g=build(run.mode==='seoul'||!r.run.pts.length?c.path:c.path), xs=g.xy.map(p=>p[0]), ys=g.xy.map(p=>p[1]), x0=Math.min(...xs), y1=Math.max(...ys), sc=560/Math.max(Math.max(...xs)-x0,y1-Math.min(...ys));
  x.strokeStyle='#FB923C'; x.lineWidth=16; x.lineJoin='round'; x.beginPath(); g.xy.forEach((p,i)=>{ const X=80+(p[0]-x0)*sc, Y=180+(y1-p[1])*sc; i?x.lineTo(X,Y):x.moveTo(X,Y); }); x.stroke();
  const img=new Image(); img.onload=()=>{ x.imageSmoothingEnabled=false; if(m.shiny) x.filter='hue-rotate(150deg) saturate(1.5)'; x.drawImage(img,600,520,420,420); x.filter='none';
    x.fillStyle='#FACC15'; x.font='bold 54px Galmuri11, sans-serif'; x.fillText('런몬 RUNMON',80,110);
    x.fillStyle='#FFFFFF'; x.font='bold 72px Galmuri11, sans-serif'; x.fillText(c.name,80,1030);
    x.font='44px Galmuri11, sans-serif'; x.fillStyle='#F5F3FF'; x.fillText(`${monName(c,m)} · Lv.${levelOf(m.exp)}`,80,1100);
    x.font='bold 60px Galmuri11, sans-serif'; x.fillStyle='#4ADE80'; x.fillText(`${(run.dist/1000).toFixed(2)}km  ${fmtT(run.dur)}  ${fmtP(run.dur,run.dist)}`,80,1200);
    x.font='36px Galmuri11, sans-serif'; x.fillStyle='#B6AED8'; x.fillText(`${run.date} · 완주 ${m.comp}회${run.mode!=='seoul'?' · 테스트':''}`,80,1270);
    const url=cv.toDataURL('image/png'); $('#cardOut').innerHTML=`<img class="cardimg" alt="완주 카드" src="${url}"><p class="mut">이미지를 길게 눌러 저장하거나 아래 버튼을 눌러요.</p><a class="btn g s" download="runmon-${c.id}-${run.date}.png" href="${url}">카드 이미지 저장</a>`; };
  img.src=sprite(c,stageOf(m));
}
function gpx(id){
  const r=S.runs.find(x=>x.id==id); if(!r) return; const c=C.find(x=>x.id===r.course);
  const s=`<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="RunMon field test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc(c?c.name:'자유 달리기')}</name><trkseg>${r.pts.map(p=>`<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`).join('')}</trkseg></trk></gpx>`;
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([s],{type:'application/gpx+xml'})); a.download=`runmon-${c?c.id:'free'}-${r.date}.gpx`; document.body.appendChild(a); a.click(); a.remove();
  toast('GPX 파일을 저장했어요');
}

function dex(){
  $('#dex').innerHTML=`<h1>도감</h1><p class="mut">${Object.keys(S.mons).length}/${C.length} 획득 · 완주 3회 또는 Lv.5면 성장, 완주 10회 또는 Lv.12면 완전체 · 몬스터를 누르면 옷을 입힐 수 있어요</p>
  <div class="dex">${C.map(c=>{ const m=S.mons[c.id]; return `<button class="card" ${m?'data-mon':'data-c'}="${c.id}"><img class="px${m&&m.shiny?' shiny':''}" alt="" src="${m?sprite(c,stageOf(m)):sprite(c,1,{})}" style="${m?'':'filter:brightness(0) opacity(.6)'}"><br><b>${m?esc(monName(c,m)):'???'}</b><br><span class="mut">${esc(c.area)}</span>${m?`<div class="lv"><i style="width:${lvFrac(m.exp)*100}%"></i></div><span class="mut">Lv.${levelOf(m.exp)} · ${m.comp}회${m.seg?` · 구간 ${fmtT(m.seg)}`:''}</span>`:''}</button>`; }).join('')}</div>
`;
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

document.addEventListener('click',e=>{
  const t=e.target.closest('[data-go],[data-c],[data-back],[data-start],[data-gpx],[data-mon],[data-free]'); if(!t) return;
  if(t.dataset.go){ if(watchHere!=null){ navigator.geolocation.clearWatch(watchHere); watchHere=null; } ({home:()=>{home();show('home');},dex,log,bag})[t.dataset.go](); }
  else if(t.dataset.mon) mon(t.dataset.mon);
  else if(t.dataset.free) freeRun();
  else if(t.dataset.c) course(t.dataset.c);
  else if(t.hasAttribute('data-back')){ if(watchHere!=null){ navigator.geolocation.clearWatch(watchHere); watchHere=null; } home(); show('home'); }
  else if(t.dataset.start) start(t.dataset.start);
  else if(t.dataset.gpx) gpx(t.dataset.gpx);
});
window.addEventListener('beforeunload',e=>{ if((R&&!R.done)||(F&&!F.done)){ e.preventDefault(); e.returnValue=''; } });

window.__runmon={get run(){return R;}, sprite:(id,st,eq,bl)=>sprite(C.find(c=>c.id===id),st,eq,bl), ids:()=>C.map(c=>c.id)};
const V='?v=12', J=u=>fetch(u+V).then(r=>r.ok?r.json():[]).catch(()=>[]);
Promise.all([fetch('courses.json'+V).then(r=>r.json()), J('routefirst.json'), J('gridpix.json'), fetch('monsters.json'+V).then(r=>r.ok?r.json():null).catch(()=>null)]).then(([d,rf,gp,mn])=>{ MON=mn;  rf.forEach(x=>x.rf=true); gp.forEach(x=>{x.rf=true;x.gp=true;}); C=gp.concat(d,rf); award({dist:0,date:today(),mode:'seoul'}); save(); home(); }).catch(()=>{ $('#home').innerHTML='<h1>런몬 필드 테스트</h1><p>코스 데이터를 불러오지 못했어요. 새로고침해 주세요.</p>'; });
}
