// Safe, idempotent installer for the Maximalism layer. Edits ONLY src/main.jsx (1 import) and src/pages/Home.jsx (coin + carousel).
// Never touches Admin.jsx, useAds.jsx, ui.jsx (Ticker), Tasks.jsx, tg.js, supabase.js. Backups: .hnr-backup/max__*   Undo: node apply-maximal.mjs --undo
import fs from 'fs';
const R=p=>fs.existsSync(p)?fs.readFileSync(p,'utf8'):null,out=[],B=p=>'.hnr-backup/max__'+p.replace(/\//g,'__');
if(process.argv.includes('--undo')){for(const p of ['src/main.jsx','src/pages/Home.jsx'])if(fs.existsSync(B(p))){fs.copyFileSync(B(p),p);console.log('restored',p)}process.exit(0)}
const need=['src/maximal.css','src/maximal.js','src/components/HeroCoin.jsx','src/components/PromoCarousel.jsx','src/lib/engage.js'].filter(f=>!fs.existsSync(f));
if(need.length){console.log('Missing files (unzip into project root first; src/lib/engage.js comes from hnr-engagement.zip):\n  '+need.join('\n  '));process.exit(1)}
fs.mkdirSync('.hnr-backup',{recursive:true});
const ok=m=>out.push('  OK    '+m),skip=m=>out.push('  skip  '+m+' (already applied)'),fail=(m,h)=>out.push('  FAIL  '+m+'\n        -> '+h);
function patch(path,steps){
  let s=R(path);if(s==null){out.push(`! ${path} not found`);return}const o=s;out.push(path);
  for(const st of steps){
    if(s.includes(st.marker)){skip(st.name);continue}
    if(st.prepend){s=st.prepend+s;ok(st.name);continue}
    const i=s.indexOf(st.find);if(i<0||s.indexOf(st.find,i+1)>=0){fail(st.name,st.hint);continue}
    s=s.slice(0,i)+st.replace+s.slice(i+st.find.length);ok(st.name);
  }
  if(s!==o){if(!fs.existsSync(B(path)))fs.copyFileSync(path,B(path));fs.writeFileSync(path,s)}
}
patch('src/main.jsx',[{name:'load maximal layer',marker:'maximal.js',find:'createRoot(',replace:"import './maximal.js';\ncreateRoot(",hint:"add the line  import './maximal.js';  after your other imports in src/main.jsx"}]);
patch('src/pages/Home.jsx',[
 {name:'imports',marker:'HeroCoin',prepend:"import HeroCoin from '../components/HeroCoin.jsx';\nimport PromoCarousel from '../components/PromoCarousel.jsx';\n"},
 {name:'3D hero coin',marker:'<HeroCoin',find:'<div className="relative flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/80">HNR balance</p>',replace:'<HeroCoin/>\n      <div className="relative flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/80">HNR balance</p>',hint:'inside the balance hero card add: <HeroCoin/>'},
 {name:'promo carousel',marker:'<PromoCarousel',find:'{/* Mining reactor */}',replace:'<PromoCarousel go={go}/>\n    {/* Mining reactor */}',hint:'anywhere in Home add: <PromoCarousel go={go}/>'},
]);
console.log(out.join('\n'));console.log('\nDone. Revert anytime: node apply-maximal.mjs --undo  (or delete the maximal.js import).');
