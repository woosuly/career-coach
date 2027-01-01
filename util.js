/* 커리어 코치 · 공통 함수 (상태 기본값, 날짜·공휴일, 진도 계산) */
const uid=()=>Math.random().toString(36).slice(2,9);
const mkItem=x=>({id:uid(),title:x.title,summary:x.summary||[],task:x.task||'',video:x.video||'',links:x.links||[],min:x.min||40,done:false,doneAt:null,memo:''});
// 미리 넣어 둔 과정: 테마 이름으로 찾아 빈 달에 채운다
const PRE={[JAN_THEME]:{items:JAN_ITEMS,bank:JAN_Q,key:JAN_KEY},[FEB_THEME]:{items:FEB_ITEMS,bank:FEB_Q,key:FEB_KEY},[MAR_THEME]:{items:MAR_ITEMS,bank:MAR_Q,key:MAR_KEY}};
function fillPre(m){const p=PRE[m.theme];if(!p||m.items.length)return;m.items=p.items.map(mkItem);m.bank=p.bank;m.key=p.key}
function def(){const s={
 v:2,rev:REV,theme:'light',tab:'home',cur:0,view:null,
 months:THEMES.map(([ym,theme,goal])=>({ym,theme,goal,anchor:null,items:[],key:null,bank:null,attempts:[],closed:false})),
 acts:[],pauses:[],
 set:{provider:'claude',keys:{claude:'',openai:'',gemini:''},models:{claude:'claude-sonnet-5-5',openai:'gpt-5',gemini:'gemini-3.6-flash'}},
 chat:[]
};s.months.forEach(fillPre);return s}
/* ======================= 날짜 ======================= */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const P=s=>new Date(s+'T00:00:00');
const today=()=>ymd(new Date());
const fmt=s=>{const d=P(s);return `${d.getMonth()+1}/${d.getDate()}(${'일월화수목금토'[d.getDay()]})`};
const HOLI=['2026-12-25','2027-01-01','2027-02-06','2027-02-07','2027-02-08','2027-02-09','2027-03-01','2027-05-01','2027-05-03','2027-05-05','2027-05-13','2027-06-06','2027-07-17','2027-07-19','2027-08-15','2027-08-16','2027-09-14','2027-09-15','2027-09-16','2027-10-03','2027-10-04','2027-10-09','2027-10-11','2027-12-25','2027-12-27'];
const isOff=d=>d.getDay()===0||d.getDay()===6||HOLI.includes(ymd(d))||(S&&S.offdays||'').includes(ymd(d));
function toWd(d){while(isOff(d))d.setDate(d.getDate()+1);return d}
function addWd(s,n){const d=toWd(P(s));while(n>0){d.setDate(d.getDate()+1);if(!isOff(d))n--}return ymd(d)}
const isPaused=()=>S.pauses.some(p=>!p.end);
const totalPause=()=>S.pauses.reduce((a,p)=>a+Math.max(0,((p.end?Date.parse(p.end):Date.now())-Date.parse(p.start))/DAY),0);
const M=i=>S.months[i];
const vi=()=>S.view==null?S.cur:Math.min(S.view,S.months.length-1);
const planDate=(m,k)=>m.anchor?addWd(m.anchor,k):null;
const examDate=m=>m.anchor?addWd(m.anchor,m.items.length):null;
const doneCnt=m=>m.items.filter(x=>x.done).length;
// '27.1.1 개편: 학습·시험 기록은 그대로 두고, 시작하지 않은 '27년 달(완료 일차·응시 없음)의 테마·커리큘럼을 새 계획으로 바꾸고 밀린 일정을 오늘 기준으로 다시 잡는다
// '2027-01-01b': 2월↔3월, 7월↔8월 순서 변경, 1~3월 커리큘럼 재작성 반영
const REV='2027-01-01b';
function rebase(m){if(!m||!m.items.length||!m.anchor)return;const k=nextItem(m);if(k<0||planDate(m,k)>=today())return;const d=toWd(P(today()));let n=k;while(n>0){d.setDate(d.getDate()-1);if(!isOff(d))n--}m.anchor=ymd(d)}
function reviseMonths(){if((S.rev||'')>=REV)return;const free=m=>!m.items.some(x=>x.done)&&!m.attempts.length&&!m.closed;
 const plan=THEMES.map(t=>t.slice());
 // 이미 만든 달의 테마가 새 계획 뒤쪽에도 있으면 두 달을 맞바꿔 중복을 막는다
 S.months.slice(0,THEMES.length).forEach((m,i)=>{if(i<2||free(m))return;const j=plan.findIndex(t=>t[1]===m.theme);if(j>=2&&j!==i&&free(S.months[j])){[plan[i],plan[j]]=[[plan[i][0],plan[j][1],plan[j][2]],[plan[j][0],plan[i][1],plan[i][2]]]}});
 S.months.forEach((m,i)=>{if(i<2||i>=THEMES.length||m.ym!==THEMES[i][0]||!free(m))return;m.theme=plan[i][1];m.goal=plan[i][2];m.items=[];m.bank=null;m.key=null;fillPre(m)});
 if(!S.pauses.some(p=>!p.end))rebase(S.months[S.cur]);S.rev=REV}
// '27.1.1 새 시작: '26.11부터 쌓인 이전 기록이면 시작 화면(백업 → 초기화)을 먼저 보여준다
const needNew=()=>!!(S&&S.months&&S.months[0]&&S.months[0].ym==="'26.11");
const nextItem=m=>m.items.findIndex(x=>!x.done);
const lateCnt=m=>m.anchor?m.items.filter((x,k)=>!x.done&&planDate(m,k)<today()).length:0;
const best=m=>m.attempts.length?Math.max(...m.attempts.map(a=>a.score)):null;
const verdict=s=>s>=80?{n:'수료',c:'good'}:s>=60?{n:'보완 후 재응시',c:'warn'}:{n:'재학습',c:'bad'};
const yearOf=i=>YEARS.findIndex(y=>i>=y.from&&i<=y.to);
