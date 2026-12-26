'use strict';
// Дані: Transitous (MOTIS API), https://transitous.org/api/
const API='https://api.transitous.org/api/';
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);

// [назва, головне місто для пошуку, широта, довгота, код країни, покриття: 0 немає власного джерела, 1 обмежене]
const COUNTRIES=[
['Австрія','Wien',48.21,16.37,'AT'],['Азербайджан','Bakı',40.41,49.87,'AZ',1],['Албанія','Tirana',41.33,19.82,'AL',1],['Андорра','Andorra',42.51,1.52,'AD',1],
['Бельгія','Bruxelles',50.85,4.35,'BE'],['Білорусь','Minsk',53.9,27.56,'BY',1],['Болгарія','Sofia',42.7,23.32,'BG'],['Боснія і Герцеговина','Sarajevo',43.86,18.41,'BA'],
['Ватикан','Roma San Pietro',41.9,12.45,'IT',0],['Велика Британія','London',51.51,-0.13,'GB'],['Вірменія','Yerevan',40.18,44.51,'AM',1],['Греція','Αθήνα',37.98,23.73,'GR'],
['Грузія','Tbilisi',41.72,44.79,'GE',1],['Данія','København',55.68,12.57,'DK'],['Естонія','Tallinn',59.44,24.75,'EE'],['Ірландія','Dublin',53.35,-6.26,'IE'],
['Ісландія','Mjódd',64.15,-21.94,'IS',1],['Іспанія','Madrid',40.42,-3.7,'ES'],['Італія','Roma Termini',41.9,12.5,'IT'],['Кіпр','Solomou',35.17,33.36,'CY'],
['Косово','Pristina',42.66,21.17,'XK',1],['Латвія','Rīga',56.95,24.11,'LV'],['Литва','Vilnius',54.69,25.28,'LT'],['Ліхтенштейн','Vaduz',47.14,9.52,'LI',0],
['Люксембург','Luxembourg',49.61,6.13,'LU'],['Мальта','Valletta',35.9,14.51,'MT',0],['Молдова','Chișinău',47.01,28.86,'MD',1],['Монако','Monaco',43.74,7.42,'MC',1],
['Нідерланди','Amsterdam',52.37,4.9,'NL'],['Німеччина','Berlin',52.52,13.4,'DE'],['Норвегія','Oslo',59.91,10.75,'NO'],['Північна Македонія','Skopje',41.99,21.43,'MK',1],
['Польща','Warszawa',52.23,21.01,'PL'],['Португалія','Lisboa',38.72,-9.14,'PT'],['Росія','Москва',55.76,37.62,'RU',1],['Румунія','București',44.43,26.1,'RO'],
['Сан-Марино','San Marino',43.94,12.45,'SM',0],['Сербія','Beograd Centar',44.79,20.45,'RS'],['Словаччина','Bratislava',48.15,17.11,'SK'],['Словенія','Ljubljana',46.06,14.51,'SI'],
['Туреччина','Ankara',39.93,32.85,'TR',1],['Угорщина','Budapest',47.5,19.04,'HU'],['Україна','Київ-Пасажирський',50.45,30.52,'UA',1],['Фінляндія','Helsinki',60.17,24.94,'FI'],
['Франція','Paris',48.86,2.35,'FR'],['Хорватія','Zagreb',45.81,15.98,'HR'],['Чехія','Praha',50.08,14.44,'CZ'],['Чорногорія','Podgorica',42.44,19.26,'ME',1],
['Швейцарія','Zürich',47.38,8.54,'CH'],['Швеція','Stockholm',59.33,18.06,'SE']];

const RAIL=['HIGHSPEED_RAIL','LONG_DISTANCE','NIGHT_RAIL','REGIONAL_FAST_RAIL','REGIONAL_RAIL','SUBURBAN','RAIL'];
const BUS=['BUS','COACH'];
const MODES={all:null,rail:RAIL,bus:BUS};
const kind=m=>RAIL.includes(m)?'rail':BUS.includes(m)?'bus':'';
const NAMES={TRAM:'Трамвай',SUBWAY:'Метро',FERRY:'Пором',BUS:'Автобус',COACH:'Автобус',WALK:'Пішки',FUNICULAR:'Фунікулер',AIRPLANE:'Літак'};
const label=x=>x.displayName||x.routeShortName||x.tripShortName||NAMES[x.mode]||(kind(x.mode)==='rail'?'Поїзд':'Рейс');

const st={tab:'board',mode:'all',dir:'dep',from:null,to:null,cursor:null,run:0,live:true};

/* ---------- Час. Усе показуємо в часовому поясі самої зупинки ---------- */
const zone=tz=>{try{new Intl.DateTimeFormat('uk',{timeZone:tz});return tz||undefined}catch{return undefined}};
const parts=(d,tz)=>Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone(tz),year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(p=>[p.type,p.value]));
const hm=(iso,tz)=>{if(!iso)return'';const p=parts(new Date(iso),tz);return`${p.hour}:${p.minute}`};
const day=(iso,tz)=>new Intl.DateTimeFormat('uk',{timeZone:zone(tz),weekday:'long',day:'numeric',month:'long'}).format(new Date(iso));
// місцевий час зупинки -> UTC (два проходи враховують перехід на літній час)
const toUTC=(date,time,tz)=>{
  const want=Date.parse(`${date}T${time}:00Z`);let t=want;
  for(let i=0;i<2;i++){const p=parts(new Date(t),tz);t+=want-Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`)}
  return new Date(t).toISOString()};
const setNow=()=>{const p=parts(new Date(),st.from?.tz);$('date').value=`${p.year}-${p.month}-${p.day}`;$('time').value=`${p.hour}:${p.minute}`;st.live=true};
const when=()=>st.live||!$('date').value||!$('time').value?new Date().toISOString():toUTC($('date').value,$('time').value,st.from?.tz);
const dur=s=>{const m=Math.round(s/60),h=Math.floor(m/60);return h?`${h} год ${m%60} хв`:`${m} хв`};

/* ---------- Запити ---------- */
async function get(path,q){
  const u=new URL(API+path);
  for(const[k,v]of Object.entries(q))if(v!=null&&v!=='')u.searchParams.set(k,v);
  const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);
  try{
    const r=await fetch(u,{signal:c.signal});
    if(!r.ok)throw new Error(r.status===429?'Забагато запитів. Спробуйте за хвилину.':r.status===404?'Для цієї зупинки розкладу немає.':`Сервіс розкладів відповів помилкою ${r.status}. Спробуйте пізніше.`);
    return await r.json();
  }catch(e){
    if(e.name==='AbortError')throw new Error('Сервіс розкладів не відповів вчасно. Спробуйте ще раз.');
    if(e instanceof TypeError)throw new Error('Немає зв’язку із сервісом розкладів. Перевірте інтернет.');
    throw e;
  }finally{clearTimeout(t)}
}

/* ---------- Пошук зупинок ---------- */
const picker=key=>{
  const inp=$(key),box=$(key+'S');let timer,n=0;
  const close=()=>{n++;clearTimeout(timer);box.hidden=true};
  const search=async(only=false)=>{
    const text=inp.value.trim(),me=++n;if(text.length<2)return close();
    const c=COUNTRIES[$('country').value];
    box.hidden=false;box.innerHTML='<li><p>Шукаю…</p></li>';
    try{
      const all=await get('v1/geocode',{text,type:'STOP',numResults:20,place:c&&`${c[2]},${c[3]}`,placeBias:c&&3});
      if(me!==n)return;
      // обрана країна йде першою; при виборі самої країни чужих зупинок не показуємо
      const own=m=>!c||!m.country||m.country===c[4];
      const r=[...all.filter(own),...(only?[]:all.filter(m=>!own(m)))].slice(0,12);
      box.innerHTML=r.length?r.map((m,i)=>{
        const a=(m.areas||[]).filter(x=>x.default||x.unique||x.adminLevel===2||x.adminLevel===4).map(x=>x.name).filter((x,k,l)=>x!==m.name&&l.indexOf(x)===k);
        const k=[...new Set((m.modes||[]).map(kind))],t=[k.includes('rail')&&'поїзди',k.includes('bus')&&'автобуси'].filter(Boolean).join(' і ');
        return`<li><button type="button" data-i="${i}">${esc(m.name)}<small>${esc([...a,m.country,t].filter(Boolean).join(', '))}</small></button></li>`}).join('')
        :'<li><p>Нічого не знайдено. Спробуйте назву місцевою мовою.</p></li>';
      box.onclick=e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();
        st[key]=r[b.dataset.i];inp.value=st[key].name;close();if(st.live)setNow();
        if(st.tab==='board'||(st.from&&st.to))load()};
    }catch(e){if(me===n)box.innerHTML=`<li><p>${esc(e.message)}</p></li>`}
  };
  inp.addEventListener('input',()=>{st[key]=null;clearTimeout(timer);timer=setTimeout(()=>search(),350)});
  inp.addEventListener('keydown',e=>{if(e.key==='Escape')close();if(e.key==='ArrowDown'){e.preventDefault();box.querySelector('button')?.focus()}});
  document.addEventListener('pointerdown',e=>{if(!inp.closest('.pick').contains(e.target))close()});
  return{search};
};
const pick={from:picker('from'),to:picker('to')};

/* ---------- Табло ---------- */
const lateBy=(real,plan)=>real&&plan?Math.round((Date.parse(real)-Date.parse(plan))/60000):0;
let lastDay='';
function boardRow(s){
  const arr=st.dir==='arr',p=s.place,tz=p.tz||st.from.tz;
  const plan=arr?p.scheduledArrival||p.arrival:p.scheduledDeparture||p.departure,real=arr?p.arrival:p.departure;
  const off=s.cancelled||s.tripCancelled,late=s.realTime&&!off?lateBy(real,plan):0,d=day(plan,tz);
  const head=d!==lastDay?`<p><b>${esc(d)}</b></p>`:'';lastDay=d;
  const at=p.name!==st.from.name?p.name:'';
  const goal=arr?s.tripFrom?.name:s.headsign||s.tripTo?.name;
  const trk=p.track||p.scheduledTrack;
  return`${head}<button type="button" class="row${off?' off':''}" data-trip="${esc(s.tripId)}" aria-expanded="false"><time>${hm(plan,tz)}</time><span><span class="tag ${kind(s.mode)}">${esc(label(s))}</span><b>${esc(goal)}</b><small>${esc([at,s.agencyName].filter(Boolean).join(', '))}</small>${off?'<span class="late">Скасовано</span>':late>0?`<span class="late">Запізнення ${late} хв</span>`:''}</span><span class="trk">${trk?`Колія ${esc(trk)}`:''}</span></button>`;
}
$('out').addEventListener('click',async e=>{
  const b=e.target.closest('.row');if(!b)return;
  const open=b.nextElementSibling;
  if(open?.classList.contains('stops')){open.remove();b.setAttribute('aria-expanded','false');return}
  b.setAttribute('aria-expanded','true');
  const ul=document.createElement('ul');ul.className='stops';ul.textContent='Завантажую зупинки…';b.after(ul);
  try{
    const t=await get('v6/trip',{tripId:b.dataset.trip,detailedLegs:false});
    ul.innerHTML=t.legs.flatMap(l=>[l.from,...(l.intermediateStops||[]),l.to]).map(p=>`<li><time>${hm(p.scheduledDeparture||p.departure||p.scheduledArrival||p.arrival,p.tz)}</time><span>${esc(p.name)}</span></li>`).join('');
  }catch(x){ul.textContent=x.message}
});

/* ---------- Маршрут ---------- */
const legHTML=l=>{
  if(l.mode==='WALK')return l.duration<60?'':`<div class="leg">Пішки ${dur(l.duration)}</div>`;
  const trk=l.from.track||l.from.scheduledTrack,late=l.realTime?lateBy(l.startTime,l.scheduledStartTime):0;
  return`<div class="leg"><span class="tag ${kind(l.mode)}">${esc(label(l))}</span>${esc(l.agencyName)}${l.cancelled?'<span class="late">Скасовано</span>':late>0?`<span class="late">Запізнення ${late} хв</span>`:''}<br><b>${hm(l.scheduledStartTime,l.from.tz)}</b> ${esc(l.from.name)}${trk?`, колія ${esc(trk)}`:''}<br><b>${hm(l.scheduledEndTime,l.to.tz)}</b> ${esc(l.to.name)}</div>`};
function tripHTML(it){
  const ride=it.legs.filter(l=>l.mode!=='WALK');if(!ride.length)return'';
  const a=ride[0],z=ride.at(-1),d=day(a.scheduledStartTime,a.from.tz);
  const head=d!==lastDay?`<p><b>${esc(d)}</b></p>`:'';lastDay=d;
  return`${head}<details class="trip"><summary><b>${hm(a.scheduledStartTime,a.from.tz)} – ${hm(z.scheduledEndTime,z.to.tz)}</b> ${dur((Date.parse(z.scheduledEndTime)-Date.parse(a.scheduledStartTime))/1000)}, ${it.transfers?`пересадок: ${it.transfers}`:'без пересадок'}<br>${ride.map(l=>`<span class="tag ${kind(l.mode)}">${esc(label(l))}</span>`).join('')}</summary>${it.legs.map(legHTML).join('')}</details>`;
}

/* ---------- Завантаження ---------- */
let query=null;
async function load(more=false){
  const me=++st.run;
  if(!more){
    $('out').innerHTML='';$('more').hidden=true;lastDay='';query=null;
    const board=st.tab==='board';
    if(!st.from||(!board&&!st.to)){$('title').textContent='';$('msg').textContent=board?'Оберіть зупинку зі списку підказок.':'Оберіть зі списку підказок, звідки й куди їдете.';return}
    $('title').textContent=board?st.from.name:`${st.from.name} – ${st.to.name}`;
    const modes=MODES[st.mode]?.join(',');
    query=board?['v6/stoptimes',{stopId:st.from.id,time:when(),arriveBy:st.dir==='arr',direction:'LATER',n:25,radius:250,mode:modes,withAlerts:false}]
      :['v6/plan',{fromPlace:st.from.id,toPlace:st.to.id,time:when(),transitModes:modes,detailedLegs:false,searchWindow:7200}];
  }
  if(!query)return;
  $('msg').textContent='Завантажую розклад…';$('more').disabled=true;
  try{
    const r=await get(query[0],more?{...query[1],pageCursor:st.cursor}:query[1]);
    if(me!==st.run)return;
    const list=r.stopTimes||r.itineraries||[];
    $('out').insertAdjacentHTML('beforeend',list.map(r.stopTimes?boardRow:tripHTML).join(''));
    st.cursor=r.nextPageCursor;$('more').hidden=!st.cursor;
    $('msg').textContent=$('out').children.length?(st.tab==='board'?'Натисніть рейс, щоб побачити всі зупинки. Показано також зупинки поруч, до 250 м. Час місцевий.':'Натисніть варіант, щоб побачити пересадки. Час місцевий.')
      :'На цей час рейсів не знайдено. Змініть дату чи транспорт, або цього перевізника немає у відкритих даних.';
  }catch(e){if(me===st.run)$('msg').textContent=e.message}
  finally{if(me===st.run)$('more').disabled=false}
}

/* ---------- Керування ---------- */
const press=(box,on)=>{for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',b===on)};
const tab=t=>{st.tab=t;press($('tabB').parentNode,t==='board'?$('tabB'):$('tabP'));
  $('toBox').hidden=t==='board';$('dirs').hidden=t!=='board';$('fromL').textContent=t==='board'?'Станція або зупинка':'Звідки';$('go').textContent=t==='board'?'Показати розклад':'Знайти маршрут';load()};
$('tabB').onclick=()=>tab('board');$('tabP').onclick=()=>tab('plan');
for(const[id,key]of[['modes','mode'],['dirs','dir']])$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;st[key]=b.dataset.v;press($(id),b);load()});
$('country').innerHTML='<option value="">Уся Європа</option>'+COUNTRIES.map((c,i)=>`<option value="${i}">${c[0]}</option>`).join('');
$('country').onchange=()=>{
  const c=COUNTRIES[$('country').value];
  $('note').textContent=!c?'':c[5]===0?'Власних відкритих розкладів цієї країни немає. Можливі лише рейси із сусідніх країн.':c[5]===1?'Відкритих розкладів мало: багатьох поїздів або автобусів тут не буде.':'';
  if(c){st.from=null;$('from').value=c[1];pick.from.search(true)}
};
$('date').onchange=$('time').onchange=()=>{st.live=false};
$('now').onclick=()=>{setNow();load()};
$('form').onsubmit=e=>{e.preventDefault();load()};
$('more').onclick=()=>load(true);
setNow();

// Додаток на головному екрані: див. sw.js
if('serviceWorker'in navigator&&location.protocol==='https:'||location.hostname==='localhost')navigator.serviceWorker?.register('sw.js').catch(()=>{});
