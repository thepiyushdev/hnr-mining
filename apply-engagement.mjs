// Safe, idempotent in-place installer. Edits ONLY src/pages/Home.jsx and src/pages/Tasks.jsx, with backups in .hnr-backup/.
// Never touches Admin.jsx, useAds.jsx, ui.jsx (Ticker), tg.js, supabase.js, or your Daily Check-in code.
// Every step needs a UNIQUE anchor; if your file differs, that step is skipped with an exact manual hint — nothing is guessed.
import fs from 'fs';
const R=p=>fs.existsSync(p)?fs.readFileSync(p,'utf8'):null,out=[];
const ok=m=>out.push('  OK    '+m),skip=m=>out.push('  skip  '+m+' (already applied)'),fail=(m,h)=>out.push('  FAIL  '+m+'\n        -> '+h);
fs.mkdirSync('.hnr-backup',{recursive:true});
const need=['src/engage.css','src/lib/engage.js','src/components/Confetti.jsx','src/components/WelcomePass.jsx','src/components/LiveMined.jsx','src/components/EligibilityStrip.jsx','src/components/AdChest.jsx','src/components/LuckySpin.jsx'].filter(f=>!fs.existsSync(f));
if(need.length){console.log('Missing new files (unzip into project root first):\n  '+need.join('\n  '));process.exit(1)}
function patch(path,steps){
  let s=R(path);if(s==null){out.push(`! ${path} not found`);return}
  const orig=s;out.push(path);
  for(const st of steps){
    if(st.marker&&s.includes(st.marker)){skip(st.name);continue}
    if(st.prepend){s=st.prepend+s;ok(st.name);continue}
    const i=s.indexOf(st.find);
    if(i<0||s.indexOf(st.find,i+1)>=0){fail(st.name,st.hint);continue}
    s=s.slice(0,i)+st.replace+s.slice(i+st.find.length);ok(st.name);
  }
  if(s!==orig){fs.copyFileSync(path,'.hnr-backup/'+path.replace(/\//g,'__'));fs.writeFileSync(path,s)}
}
patch('src/pages/Home.jsx',[
 {name:'imports',marker:'WelcomePass',prepend:"import {ConfettiLayer,confettiBurst} from '../components/Confetti.jsx';\nimport WelcomePass from '../components/WelcomePass.jsx';\nimport EligibilityStrip from '../components/EligibilityStrip.jsx';\nimport {LiveMined,LiveRate} from '../components/LiveMined.jsx';\n"},
 {name:'startPass handler',marker:'const startPass',find:'const onCore=',
  replace:"const FIRST_SESSION_AD=false; // true = show the rewarded 'start' ad before a first-timer's very first session\n  const startPass=()=>{const run=async()=>{const {error}=await sb.rpc('start_mining');if(error){toast('error','Action failed',error.message);return load()}await load();toast('success','Mining started','Your 3-hour countdown is live',{quiet:true});sfx.start();confettiBurst()};FIRST_SESSION_AD?triggerRewardedAd('start',run):run()};\n  const onCore=",
  hint:"add near onCore: const startPass=()=>triggerRewardedAd('start',async()=>{ /* rpc start_mining, load(), toast, sfx.start(), confettiBurst() */ });"},
 {name:'Welcome Pass + confetti layer',marker:'<WelcomePass',find:'return <div className="p-4 space-y-3.5">{AdModal}',replace:'return <div className="p-4 space-y-3.5">{AdModal}<ConfettiLayer/><WelcomePass s={s} onStart={startPass}/>',hint:'right after {AdModal} in Home\'s returned JSX add: <ConfettiLayer/><WelcomePass s={s} onStart={startPass}/>'},
 {name:'Eligibility mini-strip',marker:'<EligibilityStrip',find:'<CommunityMilestone/>',replace:'<EligibilityStrip go={go} refreshKey={s.points}/>\n    <CommunityMilestone/>',hint:'above <CommunityMilestone/> add: <EligibilityStrip go={go} refreshKey={s.points}/>  (Home must receive the go prop)'},
 {name:'LIVE rate badge',marker:'<LiveRate',find:'<Pill c="sky"><Zap size={10}/><span className="num">{t2(rate)}</span> pts/hr</Pill>',replace:'<LiveRate rate={rate} running={running}/>',hint:'replace the "pts/hr" Pill under the reactor with: <LiveRate rate={rate} running={running}/>'},
 {name:'Live ticking mined counter',marker:'<LiveMined',find:'<p className="num text-xl font-bold mt-0.5">{t2(open?mined:0)}</p>',replace:'<LiveMined session={ses} rate={rate}/>',hint:'replace the Session-mined number with: <LiveMined session={ses} rate={rate}/>'},
 {name:'"Tap to start" cue',marker:'Tap to start',find:'<span className="relative text-[10px] text-white/80">3-hour session</span>',replace:'<span className="relative text-[10px] font-bold uppercase tracking-[0.2em] text-white animate-pulse">Tap to start</span>',hint:'in the idle Reactor label, replace "3-hour session" with a pulsing "Tap to start"'},
 {name:'Idle glow ring',marker:'bg-violet-400/40 animate-ring',find:'{done&&<span className="absolute inset-[44px] rounded-full bg-amber-400/40 animate-ring"/>}',replace:'{!on&&<span className="absolute inset-[40px] rounded-full bg-violet-400/40 animate-ring"/>}\n    {done&&<span className="absolute inset-[44px] rounded-full bg-amber-400/40 animate-ring"/>}',hint:'inside Reactor add before the done ring: {!on&&<span className="absolute inset-[40px] rounded-full bg-violet-400/40 animate-ring"/>}'},
]);
const tk=R('src/pages/Tasks.jsx')||'';
patch('src/pages/Tasks.jsx',[
 {name:'imports',marker:'LuckySpin',prepend:"import AdChest from '../components/AdChest.jsx';\nimport LuckySpin from '../components/LuckySpin.jsx';\n"},
 {name:'Ad Chest + Lucky Spin cards',marker:'<AdChest',find:'{/* AdsGram sponsored partner tasks',replace:'<AdChest ad={triggerRewardedAd} onDone={load} />\n      <LuckySpin ad={triggerRewardedAd} onDone={load} />\n\n      {/* AdsGram sponsored partner tasks',
  hint:'anywhere in Tasks JSX add: <AdChest ad={triggerRewardedAd} onDone={load} /> <LuckySpin ad={triggerRewardedAd} onDone={load} />  (needs triggerRewardedAd from useAds and your load function)'},
 {name:'Leaderboard rank glow',marker:'hnr-rank-glow',find:'w-8 h-8 rounded-xl grid place-items-center num text-xs font-bold shrink-0 ${',replace:"w-8 h-8 rounded-xl grid place-items-center num text-xs font-bold shrink-0 ${u.rank <= 3 ? 'hnr-rank-glow ' : ''}${",hint:"add ${u.rank <= 3 ? 'hnr-rank-glow ' : ''} to the className of the rank badge (optional, cosmetic)"},
]);
if(tk&&!/triggerRewardedAd/.test(tk))out.push('  note  Tasks.jsx has no triggerRewardedAd in scope — the Chest/Spin cards need it.');
console.log(out.join('\n'));
console.log('\nBackups: .hnr-backup/   |   Next: run supabase/engagement_rpcs.sql in Supabase, then npm run build.');
console.log('(The Chest and Spin cards hide themselves until the SQL is run.)');
