'use strict';
let qs=[], editIndex=-1, currentId='', bank=[], bankMode='none', dbPromise=null, bankReady=Promise.resolve();
const el=id=>document.getElementById(id);
const fieldIds=['klass','topic','words','reading','saveWrittenAnswers','question','a','b','c','d','correct','objective','skill','explanation','practice1q','practice1a','practice2q','practice2a'];
const skillNames=['Грамматика','Сөздік қор','Оқылым','Тыңдалым','Жазылым','Сөйлеу'];
function setStatus(s){el('status').textContent=s}
function uid(){return (crypto?.randomUUID?.()||('lesson-'+Date.now()+'-'+Math.random().toString(16).slice(2)))}
function saveQuestionFields(q){
  return {question:q.question||'',answers:Array.isArray(q.answers)?q.answers:['','','',''],correct:q.correct||'',objective:q.objective||'',skill:q.skill||'',explanation:q.explanation||'',practice:Array.isArray(q.practice)?q.practice:[]}
}
function draw(){
  el('questions').replaceChildren();
  qs.forEach((raw,i)=>{const q=saveQuestionFields(raw),card=document.createElement('div');card.className='q';
    const title=document.createElement('strong');title.textContent=(i+1)+'. '+q.question;card.append(title);
    const info=document.createElement('p');info.className='small';info.textContent='Дұрыс жауап: '+q.correct+(q.objective?' · Оқу мақсаты: '+q.objective:'')+(q.skill?' · Дағды: '+q.skill:'')+(q.practice.length?' · Жеке бекіту: '+q.practice.length:'');card.append(info);
    [['Өңдеу',()=>loadQuestion(i)],['Көшіру',()=>{qs.splice(i+1,0,JSON.parse(JSON.stringify(qs[i])));editIndex=-1;draw();persistDraft()}],['Өшіру',()=>{qs.splice(i,1);if(editIndex===i)editIndex=-1;draw();persistDraft()}]].forEach(([label,fn],n)=>{const b=document.createElement('button');b.textContent=label;b.className=n===2?'danger':'secondary';b.onclick=fn;card.append(b)});
    el('questions').append(card)
  })
}
function readQuestionForm(){
 return {question:el('question').value.trim(),answers:['a','b','c','d'].map(k=>el(k).value.trim()),correct:[...el('correct').selectedOptions].map(o=>o.value).join(''),objective:el('objective').value.trim(),skill:el('skill').value.trim(),explanation:el('explanation').value.trim(),practice:[1,2].map(i=>({prompt:el('practice'+i+'q').value.trim(),answer:el('practice'+i+'a').value.split('|')[0].trim(),acceptedAnswers:el('practice'+i+'a').value.split('|').slice(1).map(x=>x.trim()).filter(Boolean)})).filter(x=>x.prompt&&x.answer)}
}
function clearQuestion(){
 ['question','a','b','c','d','objective','skill','explanation','practice1q','practice1a','practice2q','practice2a'].forEach(k=>el(k).value='');
 [...el('correct').options].forEach(o=>o.selected=false); editIndex=-1;el('add').textContent='Сұрақты қосу'
}
function loadQuestion(i){
 const q=saveQuestionFields(qs[i]);editIndex=i;el('question').value=q.question;
 ['a','b','c','d'].forEach((k,n)=>el(k).value=q.answers[n]||'');
 [...el('correct').options].forEach(o=>o.selected=q.correct.includes(o.value));
 el('objective').value=q.objective;el('skill').value=q.skill;el('explanation').value=q.explanation;
 [1,2].forEach(n=>{const p=q.practice[n-1]||{};el('practice'+n+'q').value=p.prompt||'';el('practice'+n+'a').value=[p.answer||'',...(p.acceptedAnswers||[])].filter(Boolean).join('|')});
 el('add').textContent='Сұрақты жаңарту';el('question').focus()
}
function fillLesson(data,id){
 const d=ZerekData.validateLesson(JSON.parse(JSON.stringify(data)));qs=d.questions.map(saveQuestionFields);currentId=id||d.lessonId||uid();
 el('klass').value=d.klass||'6-сынып';el('topic').value=d.topic||'';el('words').value=(d.words||[]).join('\n');el('reading').value=d.reading||'';
 el('saveWrittenAnswers').checked=d.saveWrittenAnswers===true;draw();clearQuestion();persistDraft()
}
function buildLesson(){
 const d={version:1,lessonId:currentId||uid(),klass:el('klass').value,topic:el('topic').value.trim(),words:el('words').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),reading:el('reading').value,saveWrittenAnswers:el('saveWrittenAnswers').checked,questions:qs};
 return ZerekData.validateLesson(d)
}
el('clearq').onclick=()=>{clearQuestion();persistDraft()};
el('add').onclick=()=>{
 const q=readQuestionForm();
 if(!q.correct||!q.question||q.answers.some(x=>!x)||[1,2].some(i=>Boolean(el('practice'+i+'q').value.trim())!==Boolean(el('practice'+i+'a').value.trim()))){setStatus('Сұрақты, төрт жауапты және дұрыс нұсқаны толтырыңыз. Жаттығу қоссаңыз, сұрағы мен жауабын бірге енгізіңіз.');return}
 if(editIndex>=0)qs[editIndex]=q;else qs.push(q);clearQuestion();draw();persistDraft();setStatus('Сұрақ сақталды.')
};
el('save').onclick=async()=>{
 try{
  const data=buildLesson();const missing=qs.map((q,i)=>(q.practice?.length)?null:(i+1)+'. '+q.question).filter(Boolean);
  if(missing.length&&!confirm('Жеке бекіту жаттығуы жоқ сұрақтар:\n'+missing.join('\n')+'\nБұл сұрақтарда жеке бекіту болмайды. Сабақты сақтауды жалғастырасыз ба?'))return;
  const stored=await saveToBank(data);downloadJson(data,'zerek_sabak.json');setStatus(stored?'Сабақ банкке сақталып, JSON файлын жүктеу басталды.':'Жергілікті сақтау сәтсіз болды. Сабақ JSON файлы ретінде жүктеліп жатыр; файлды жоғалтпай сақтаңыз.')
 }catch(err){setStatus('Сабақты сақтау мүмкін болмады: '+err.message)}
};
el('load').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=ZerekData.validateLesson(JSON.parse(await f.text()));fillLesson(d,d.lessonId);setStatus('Сабақ ашылды. Өзгерістерді банкке сақтауға болады.')}catch(err){setStatus('JSON файлын оқу мүмкін болмады: '+err.message)}e.target.value=''};
function openDb(){
 if(!('indexedDB'in window))return Promise.reject(Error('Бұл браузер IndexedDB қолдамайды'));
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const req=indexedDB.open('zerek_teacher_bank',1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('lessons'))req.result.createObjectStore('lessons',{keyPath:'lessonId'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('IndexedDB ашылмады'))});
 return dbPromise
}
async function readIndexed(){
 const db=await openDb();return new Promise((resolve,reject)=>{const r=db.transaction('lessons','readonly').objectStore('lessons').getAll();r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error)})
}
async function writeIndexed(items){
 const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction('lessons','readwrite'),store=tx.objectStore('lessons');store.clear();items.forEach(x=>store.put(x));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||Error('Банкке жазу орындалмады'));tx.onabort=()=>reject(tx.error||Error('Банкке жазу тоқтатылды'))})
}
function readLocal(){try{return JSON.parse(localStorage.getItem('zerek_teacher_bank_v1')||'[]')}catch(e){throw Error('Браузердің жергілікті сақтау қоймасы қолжетімсіз')}}
function writeLocal(items){localStorage.setItem('zerek_teacher_bank_v1',JSON.stringify(items))}
async function loadBank(){
 try{bank=await readIndexed();bankMode='IndexedDB';el('storageStatus').textContent='Сабақ банкі осы браузерде сақталады (IndexedDB).';}
 catch(e){try{bank=readLocal();bankMode='localStorage';el('storageStatus').textContent='IndexedDB қолжетімсіз. Банк браузердің жергілікті қоймасында сақталады; file: режимінде бұл мүмкіндік браузерге тәуелді.'}
 catch(e2){bank=[];bankMode='none';el('storageStatus').textContent='НАЗАР АУДАРЫҢЫЗ: браузерде жергілікті сақтау істемейді. Банкке сенбеңіз; JSON файлын экспорттап сақтаңыз.'}}
 renderBank()
}
async function persistBank(){
 try{await writeIndexed(bank);bankMode='IndexedDB';el('storageStatus').textContent='Сабақтар IndexedDB қоймасына сақталды.';return true}
 catch(e){try{writeLocal(bank);bankMode='localStorage';el('storageStatus').textContent='IndexedDB жазылмады; сабақтар жергілікті қоймаға сақталды (браузерге тәуелді).';return true}
 catch(e2){bankMode='none';el('storageStatus').textContent='САҚТАУ СӘТСІЗ: браузер жергілікті дерекке рұқсат бермеді. JSON файлын бөлек экспорттап сақтаңыз.';return false}}
}
async function saveToBank(data){
 await bankReady;
 const id=data.lessonId||currentId||uid(),entry={lessonId:id,updatedAt:new Date().toISOString(),data:{...data,lessonId:id}};
 const pos=bank.findIndex(x=>x.lessonId===id);if(pos<0)bank.push(entry);else bank[pos]=entry;
 currentId=id;const ok=await persistBank();renderBank();return ok
}
function downloadJson(value,name){const u=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)}
function normalizeEntry(x){
 const d=ZerekData.validateLesson(x?.data||x);const id=(x?.lessonId||d.lessonId||uid());d.lessonId=id;return {lessonId:id,updatedAt:x?.updatedAt||new Date().toISOString(),data:d}
}
function renderBank(){
 const box=el('bankList');box.replaceChildren();const query=el('bankSearch').value.trim().toLocaleLowerCase('kk-KZ'),klass=el('bankClass').value,skill=el('bankSkill').value.trim().toLocaleLowerCase('kk-KZ');
 const shown=bank.filter(x=>{const d=x.data||x,skills=(d.questions||[]).map(q=>q.skill||'').join(' ').toLocaleLowerCase('kk-KZ');return (!query||(d.topic||'').toLocaleLowerCase('kk-KZ').includes(query))&&(!klass||d.klass===klass)&&(!skill||skills.includes(skill))});
 if(!shown.length){const p=document.createElement('p');p.className='small';p.textContent=bank.length?'Сүзгіге сай сабақ табылмады.':'Банк әзірге бос. Сабақ дайындап, «JSON файлын сақтау» батырмасын басыңыз.';box.append(p);return}
 shown.forEach(entry=>{const d=entry.data||entry,card=document.createElement('article');card.className='lesson-card';const h=document.createElement('h3');h.textContent=d.topic||'Атаусыз сабақ';card.append(h);const p=document.createElement('p');p.className='small';p.textContent=(d.klass||'Сынып белгісіз')+' · '+(d.questions?.length||0)+' сұрақ';card.append(p);
  [...new Set((d.questions||[]).map(q=>q.skill).filter(Boolean))].forEach(tag=>{const s=document.createElement('span');s.className='tag';s.textContent=tag;card.append(s)});
  const row=document.createElement('div');row.className='toolbar';
  [['Ашу',()=>{fillLesson(d,entry.lessonId);setStatus('Сабақ редакторға ашылды.')}],['Көшіру',()=>{const copy=JSON.parse(JSON.stringify(d));copy.lessonId=uid();copy.topic=(copy.topic||'Сабақ')+' — көшірме';fillLesson(copy,copy.lessonId);setStatus('Көшірме дайын. Сақтағанда банкке жаңа сабақ болып қосылады.')}],['Экспорттау',()=>downloadJson(d,'zerek_sabak.json')],['Қарау',()=>startPreview(d)],['Жою',async()=>{await bankReady;bank=bank.filter(x=>x.lessonId!==entry.lessonId);await persistBank();renderBank()}]].forEach(([label,fn],n)=>{const b=document.createElement('button');b.textContent=label;b.className=n===4?'danger':'secondary';b.onclick=fn;row.append(b)});card.append(row);box.append(card)
 })
}
['bankSearch','bankClass','bankSkill'].forEach(id=>el(id).addEventListener('input',renderBank));
el('newLesson').onclick=()=>{currentId='';qs=[];['topic','words','reading'].forEach(id=>el(id).value='');el('klass').value='6-сынып';el('saveWrittenAnswers').checked=false;clearQuestion();draw();persistDraft();setStatus('Жаңа сабақ құрастыруға дайын.')};
el('exportBank').onclick=()=>downloadJson({zerekLessonBank:1,version:1,exportedAt:new Date().toISOString(),lessons:bank},'zerek_sabak_bank.json');
el('importBank').onchange=async e=>{await bankReady;const f=e.target.files[0];if(!f)return;try{const raw=JSON.parse(await f.text()),list=Array.isArray(raw)?raw:(Array.isArray(raw.lessons)?raw.lessons:(raw.questions?[raw]:null));if(!list)throw Error('Файлда сабақтар тізімі жоқ');const incoming=list.map(normalizeEntry),next=[...bank];incoming.forEach(item=>{const i=next.findIndex(x=>x.lessonId===item.lessonId);if(i<0)next.push(item);else next[i]=item});bank=next;if(!await persistBank())throw Error('Банк сақталмады; импорт аяқталмады');renderBank();el('storageStatus').textContent=incoming.length+' сабақ тексеріліп, банкке импортталды.'}catch(err){el('storageStatus').textContent='Импорт орындалмады: '+err.message}e.target.value=''};
let previewData=null,previewIndex=0;
function startPreview(d){previewData=JSON.parse(JSON.stringify(d));previewIndex=0;el('previewModal').hidden=false;renderPreview()}
function renderPreview(){
 const d=previewData,q=d.questions[previewIndex];el('previewTitle').textContent=d.topic||'Сабақ';el('previewMeta').textContent=(d.klass||'')+' · '+(previewIndex+1)+' / '+d.questions.length;
 el('previewIntro').textContent=(d.words?.length?'Жаңа сөздер: '+d.words.join(', ')+'\n':'')+(d.reading?'\nОқу мәтіні:\n'+d.reading:'');el('previewQuestion').textContent=q.question;el('previewFeedback').textContent='';el('previewAnswers').replaceChildren();
 q.answers.forEach((ans,i)=>{const b=document.createElement('button');b.className='preview-answer';b.textContent='ABCD'[i]+'. '+ans;b.onclick=()=>{[...el('previewAnswers').children].forEach(x=>x.disabled=true);el('previewFeedback').textContent=q.correct.includes('ABCD'[i])?'Дұрыс жауап.':'Дұрыс жауап: '+q.correct+(q.explanation?' — '+q.explanation:'');el('previewNext').hidden=false};el('previewAnswers').append(b)});
 el('previewNext').hidden=true;el('previewNext').textContent=previewIndex===d.questions.length-1?'Қарауды аяқтау':'Келесі сұрақ';
}
el('preview').onclick=()=>{try{startPreview(buildLesson())}catch(e){setStatus('Алдын ала қарау үшін алдымен жарамды сабақты сақтаңыз: '+e.message)}};
el('previewClose').onclick=()=>{el('previewModal').hidden=true;previewData=null};
el('previewNext').onclick=()=>{if(previewIndex+1>=previewData.questions.length){el('previewModal').hidden=true;previewData=null}else{previewIndex++;renderPreview()}};
function persistDraft(){try{const fields=Object.fromEntries(fieldIds.map(id=>{const e=el(id);return[id,e.type==='checkbox'?e.checked:e.multiple?[...e.selectedOptions].map(o=>o.value):e.value]}));localStorage.setItem('zerek22_teacher_draft',JSON.stringify({qs,fields,currentId,editIndex}));}catch(e){el('storageStatus').textContent='НАЗАР АУДАРЫҢЫЗ: нобайды автоматты сақтау істемейді. JSON экспортын қолданыңыз.'}}
function restoreDraft(){try{const d=JSON.parse(localStorage.getItem('zerek22_teacher_draft')||'null');if(!d)return;qs=Array.isArray(d.qs)?d.qs:[];currentId=d.currentId||'';editIndex=Number.isInteger(d.editIndex)?d.editIndex:-1;for(const id of fieldIds){const e=el(id),v=d.fields?.[id];if(e.multiple)for(const o of e.options)o.selected=Array.isArray(v)&&v.includes(o.value);else if(e.type==='checkbox')e.checked=v===true;else if(typeof v==='string')e.value=v}draw()}catch(e){el('storageStatus').textContent='Нобайды қалпына келтіру мүмкін болмады. JSON файлын пайдаланыңыз.'}}
document.querySelectorAll('input:not([type=file]),textarea,select').forEach(e=>{e.addEventListener('input',persistDraft);e.addEventListener('change',persistDraft)});

const bulkHeaders=['Сұрақ','A жауабы','B жауабы','C жауабы','D жауабы','Дұрыс жауаптар','Түсіндірме','Оқу мақсаты','Грамматикалық дағды','1-жаттығу сұрағы','1-жаттығу жауабы','2-жаттығу сұрағы','2-жаттығу жауабы'];
const bulkAliases={
 question:['сұрақ','сұрақ мәтіні','сұрақ тапсырма','тапсырма','question','question text'], a:['a жауабы','a жауап','жауап a','a нұсқасы','answer a','answer_a','a'],
 b:['b жауабы','b жауап','жауап b','b нұсқасы','answer b','answer_b','b'], c:['c жауабы','c жауап','жауап c','c нұсқасы','answer c','answer_c','c'], d:['d жауабы','d жауап','жауап d','d нұсқасы','answer d','answer_d','d'],
 correct:['дұрыс жауаптар','дұрыс жауап','correct answers','correct answer','correct'], explanation:['түсіндірме','explanation'],
 objective:['оқу мақсаты','оқыту мақсаты','learning objective','objective'], skill:['грамматикалық дағды','дағды','skill','grammar skill'],
 p1q:['1-жаттығу сұрағы','жеке бекіту 1 сұрағы','practice 1 prompt','practice1 prompt','practice1_prompt'],
 p1a:['1-жаттығу жауабы','жеке бекіту 1 жауабы','practice 1 answer','practice1 answer','practice1_answer'],
 p2q:['2-жаттығу сұрағы','жеке бекіту 2 сұрағы','practice 2 prompt','practice2 prompt','practice2_prompt'],
 p2a:['2-жаттығу жауабы','жеке бекіту 2 жауабы','practice 2 answer','practice2 answer','practice2_answer']
};
function headerKey(v){return String(v||'').normalize('NFKC').replace(/[\uFEFF\u200B\u00A0]/g,' ').replace(/\([^)]*\)/g,' ').toLocaleLowerCase('kk-KZ').replace(/[\/|]+/g,' ').replace(/[ _-]+/g,' ').replace(/[\[\]*:：!?]/g,' ').replace(/\s+/g,' ').trim()}
function delimiterOf(s){const first=String(s).split(/\r\n|\n|\r/,1)[0],counts={'\t':0,',':0,';':0};let quote=false;for(let i=0;i<first.length;i++){if(first[i]==='"'){if(quote&&first[i+1]==='"'){i++;continue}quote=!quote}else if(!quote&&Object.prototype.hasOwnProperty.call(counts,first[i]))counts[first[i]]++}return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][1]?Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0]:','}
function parseDelimited(text,delimiter){
 const rows=[];let row=[],cell='',quoted=false,s=String(text).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c==='"'&&s[i+1]==='"'){cell+='"';i++}else if(c==='"')quoted=false;else cell+=c}else if(c==='"'&&!cell)quoted=true;else if(c===delimiter){row.push(cell);cell=''}else if(c==='\n'){row.push(cell);if(row.some(v=>v!==''))rows.push(row);row=[];cell=''}else cell+=c}
 if(quoted)throw Error('CSV/TSV ішінде қос тырнақша жабылмаған');row.push(cell);if(row.some(v=>v!==''))rows.push(row);return rows
}
function jsonQuestion(q){
 const ans=Array.isArray(q.answers)?q.answers:['answerA','answerB','answerC','answerD'].map(k=>q[k]??'');
 const practice=Array.isArray(q.practice)?q.practice:[];
 return {question:q.question??'',a:ans[0]??'',b:ans[1]??'',c:ans[2]??'',d:ans[3]??'',correct:q.correct??'',explanation:q.explanation??'',objective:q.objective??q.learningObjective??'',skill:q.skill??q.grammarSkill??'',p1q:practice[0]?.prompt??'',p1a:practice[0]?.answer??'',p2q:practice[1]?.prompt??'',p2a:practice[1]?.answer??''}
}
function restoreJsonPracticeAlternatives(source,item){
 if(!item.task||!Array.isArray(source?.practice))return item;
 source.practice.slice(0,2).forEach((p,i)=>{
  if(!item.task.practice[i])return;
  const alternatives=p?.acceptedAnswers;
  if(alternatives!==undefined&&!Array.isArray(alternatives))throw Error('acceptedAnswers мәтіндер тізімі болуы керек');
  if(Array.isArray(alternatives)&&alternatives.some(a=>typeof a!=='string'))throw Error('acceptedAnswers ішінде тек мәтін болуы керек');
  item.task.practice[i].acceptedAnswers=[...new Set((alternatives||[]).map(a=>a.trim()).filter(Boolean))];
 });
 return item;
}
function normalizeCorrect(raw){
 const text=String(raw||'').trim().toUpperCase();if(/^[A-D]+$/.test(text))return [...new Set(text.split(''))].join('');
 const parts=text.split(/[;,|\s]+/).filter(Boolean);if(parts.length&&parts.every(x=>/^[A-D]$/.test(x)))return [...new Set(parts)].join('');
 return ''
}
function makeImportedTask(row,line){
 const errors=[],field=k=>String(row[k]??'').trim(),correct=normalizeCorrect(field('correct'));
 if(!field('question'))errors.push('сұрақ мәтіні бос');
 if(['a','b','c','d'].some(k=>!field(k)))errors.push('A–D жауаптарының төртеуі де қажет');
 if(!correct)errors.push('дұрыс жауапты A, B, C немесе D түрінде көрсетіңіз');
 if(!field('objective'))errors.push('оқу мақсаты көрсетілмеген');
 if(!field('skill'))errors.push('грамматикалық дағды көрсетілмеген');
 if(Boolean(field('p1q'))!==Boolean(field('p1a')))errors.push('1-жаттығудың сұрағы мен жауабын бірге толтырыңыз');
 if(Boolean(field('p2q'))!==Boolean(field('p2a')))errors.push('2-жаттығудың сұрағы мен жауабын бірге толтырыңыз');
 if(errors.length)return {line,error:errors.join('; '),question:field('question')};
 const practice=[['p1q','p1a'],['p2q','p2a']].filter(([q,a])=>field(q)&&field(a)).map(([q,a])=>({prompt:field(q),answer:field(a),acceptedAnswers:[]}));
 return {line,task:{question:field('question'),answers:['a','b','c','d'].map(field),correct,explanation:field('explanation'),objective:field('objective'),skill:field('skill'),practice}}
}
function parseBulk(text,format='auto'){
 const trimmed=String(text||'').trim();if(!trimmed)throw Error('Импорт мәтіні бос');if(trimmed.length>2*1024*1024)throw Error('Импорт файлы 2 МБ-тан үлкен');
 if(format==='json'||(format==='auto'&&/^[\[{]/.test(trimmed))){
  const parsed=JSON.parse(trimmed),list=Array.isArray(parsed)?parsed:Array.isArray(parsed.questions)?parsed.questions:Array.isArray(parsed.lessons)?parsed.lessons.flatMap(x=>x.questions||x.data?.questions||[]):null;
  if(!list)throw Error('JSON ішінде questions тізімі немесе сұрақтар массиві болуы керек');
  return list.map((q,i)=>{try{return restoreJsonPracticeAlternatives(q,makeImportedTask(jsonQuestion(q),i+1))}catch(err){return {line:i+1,error:'JSON жолы оқылмады: '+err.message}}})
 }
 const delimiter=format==='tsv'?'\t':delimiterOf(trimmed),rows=parseDelimited(trimmed,delimiter);if(!rows.length)throw Error('Импортта дерек жолы жоқ');
 const names=Object.keys(bulkAliases),header=rows[0].map(headerKey),index={};
 for(const key of names){const aliases=bulkAliases[key].map(headerKey);index[key]=header.findIndex(x=>aliases.includes(x))}
 const positional=index.question<0&&rows[0].length>=9;
 if(positional){names.forEach((key,i)=>{index[key]=i<rows[0].length?i:-1})}
 else if(rows.length<2)throw Error('Баған атауы мен кемінде бір тапсырма жолы қажет');
 const required=['question','a','b','c','d','correct','objective','skill'],missing=required.filter(k=>index[k]<0);
 if(missing.length)throw Error('Міндетті бағандар табылмады: '+missing.map(k=>bulkHeaders[['question','a','b','c','d','correct','explanation','objective','skill','p1q','p1a','p2q','p2a'].indexOf(k)]).join(', '));
 const sourceRows=positional?rows:rows.slice(1),offset=positional?1:2;
 return sourceRows.map((cells,n)=>{if(cells.length>rows[0].length)return {line:n+offset,error:'Баған саны үлгіге сәйкес емес'};const row={};for(const k of names)row[k]=index[k]>=0?cells[index[k]]||'':'';const item=makeImportedTask(row,n+offset);if(positional)item.positional=true;return item}).filter(x=>x.task||x.error)
}
window.ZerekBulk={parseBulk,parseDelimited,normalizeCorrect};
function showImportPreview(items){
 let validCount=0;for(const item of items)if(item.task&&++validCount>Math.max(0,ZerekData.MAX_QUESTIONS-qs.length)){item.error='Сабақтағы сұрақ саны 200-ден аспауы керек';delete item.task}
 parsedImport=items;const box=el('importPreview');box.replaceChildren();const good=items.filter(x=>x.task),bad=items.filter(x=>x.error),positional=items.some(x=>x.positional);el('approveImport').disabled=!good.length;el('importStatus').textContent=(positional?'Баған тақырыбы жоқ: дайын үлгідегі рет қолданылды. ':'')+'Жарамды жол: '+good.length+'; қате жол: '+bad.length+'. Тапсырмалар растағанға дейін сабаққа қосылмайды.';
 items.forEach(item=>{const card=document.createElement('div');card.className='q';const p=document.createElement('p');p.textContent=item.error?'Жол '+item.line+' — ҚАТЕ: '+item.error:'Жол '+item.line+' — ДАЙЫН: '+item.task.question+' · '+item.task.skill;card.append(p);box.append(card)})
}
let parsedImport=[];
let aiPromptText='';
function buildAiPrompt(){
 const klass=el('aiClass').value.trim(),topic=el('aiTopic').value.trim(),objective=el('aiObjective').value.trim(),grammar=el('aiGrammar').value.trim(),reading=el('aiReading').value.trim(),count=Number(el('aiCount').value);
 if(!klass||!topic||!objective||!grammar||!Number.isInteger(count)||count<1||count>20){el('aiPromptStatus').textContent='Сыныпты, тақырыпты, оқу мақсатын, грамматикалық тақырыпты және 1–20 аралығындағы санды толтырыңыз.';return}
 const example={questions:[{question:'Сұрақ мәтіні',answers:['A жауабы','B жауабы','C жауабы','D жауабы'],correct:'A',explanation:'Қазақ тіліндегі қысқа түсіндірме',objective,skill:grammar,practice:[{prompt:'Жеке бекіту жаттығуы 1',answer:'Дұрыс жауап',acceptedAnswers:[]},{prompt:'Жеке бекіту жаттығуы 2',answer:'Дұрыс жауап',acceptedAnswers:[]}]}]};
 aiPromptText='Сен қазақ тілі мұғаліміне арналған тапсырма құрастыру көмекшісісің. Талаптарға сай жұмыс істе.\nСынып: '+klass+'\nТақырып: '+topic+'\nОқу мақсаты: '+objective+'\nГрамматикалық тақырып: '+grammar+'\nТапсырма саны: '+count+'\nОқу мәтіні (контекст ретінде ғана):\n'+(reading||'(мәтін берілмеген)')+'\n\nӘр тапсырмада бір сұрақ, дәл төрт қысқа жауап нұсқасы, дұрыс жауап әріптері (мысалы A немесе AC), түсіндірме, objective және skill өрістері болсын. Әр тапсырмаға екі жеке бекіту жаттығуын, әрқайсысына prompt, answer және acceptedAnswers өрістерін қос. Қате жауаптарды бір-бірінен айқын ажырат. Мазмұнды қазақша, жас ерекшелігіне лайық және грамматикалық дұрыс құрастыр. Оқушының аты-жөнін, байланыс дерегін не жеке нәтижесін қоспа.\nТек жарамды JSON қайтар; markdown қоршауын және түсіндірме мәтінін қоспа. Құрылым үлгісі:\n'+JSON.stringify(example,null,2);
 el('aiPrompt').value=aiPromptText;el('aiPromptStatus').textContent='Промпт дайын. Ол сыртқы сервиске автоматты жіберілмейді; қажет болса өзіңіз көшіріңіз.'
}
el('aiBuildPrompt').onclick=buildAiPrompt;
el('aiCopyPrompt').onclick=async()=>{const t=el('aiPrompt').value;if(!t){el('aiPromptStatus').textContent='Алдымен промптты құрастырыңыз.';return}try{if(!navigator.clipboard?.writeText)throw Error('clipboard unavailable');await navigator.clipboard.writeText(t);el('aiPromptStatus').textContent='Промпт алмасу буферіне көшірілді.'}catch(e){el('aiPrompt').focus();el('aiPrompt').select();el('aiPromptStatus').textContent='Автоматты көшіру қолжетімсіз. Промпт белгіленді: Ctrl+C пернелерін басыңыз.'}};
el('aiJson').addEventListener('input',()=>{parsedImport=[];el('approveImport').disabled=true;el('importPreview').replaceChildren();el('aiJsonStatus').textContent='JSON өзгерді. Қайта тексеріңіз.'});
el('aiValidateJson').onclick=()=>{const raw=el('aiJson').value.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');if(!raw){el('aiJsonStatus').textContent='Алдымен ChatGPT JSON-ын қойыңыз.';return}el('bulkText').value=raw;el('bulkText').dataset.format='json';try{const response=JSON.parse(raw);window.ZerekTaskGeneratorContract.toReviewPackage(response);parsedImport=ZerekBulk.parseBulk(raw,'json');showImportPreview(parsedImport);el('aiJsonStatus').textContent='Тексеру аяқталды. Тапсырмаларды ортақ шолудан қарап, мақұлдағаннан кейін ғана қосыңыз.';el('bulkImport').scrollIntoView?.({behavior:'smooth',block:'center'})}catch(err){parsedImport=[];el('approveImport').disabled=true;el('importPreview').replaceChildren();el('importStatus').textContent='JSON-ды оқу мүмкін болмады: '+err.message;el('aiJsonStatus').textContent='JSON жарамсыз. Мәтінді түзетіп, қайта тексеріңіз.'}};
async function readImportFile(file){
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes.length>=2&&bytes[0]===0xFF&&bytes[1]===0xFE)return new TextDecoder('utf-16le').decode(bytes.slice(2));
 if(bytes.length>=2&&bytes[0]===0xFE&&bytes[1]===0xFF)return new TextDecoder('utf-16be').decode(bytes.slice(2));
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch(e){throw Error('Файл кодировкасы танылмады. UTF-8 не BOM-ы бар UTF-16 файл қолданыңыз немесе Excel кестесін тікелей көшіріңіз.')}
}
el('bulkText').addEventListener('input',()=>{el('bulkText').dataset.format='auto';parsedImport=[];el('approveImport').disabled=true;el('importPreview').replaceChildren();el('importStatus').textContent='Мәтін өзгерді. Импортты қайта тексеріңіз.'});
el('bulkFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;parsedImport=[];if(f.size>2*1024*1024){el('importStatus').textContent='Импорт файлы 2 МБ-тан үлкен.';e.target.value='';return}el('approveImport').disabled=true;el('importPreview').replaceChildren();try{el('bulkText').value=await readImportFile(f);el('bulkText').dataset.format=/\.json$/i.test(f.name)?'json':/\.tsv$/i.test(f.name)?'tsv':'csv';el('importStatus').textContent=f.name+' оқылды. «Импортты тексеру» батырмасын басыңыз.'}catch(err){el('importStatus').textContent='Файлды оқу мүмкін болмады: '+err.message}e.target.value=''};
el('previewImport').onclick=()=>{try{parsedImport=ZerekBulk.parseBulk(el('bulkText').value,el('bulkText').dataset.format||'auto');showImportPreview(parsedImport)}catch(err){parsedImport=[];el('approveImport').disabled=true;el('importPreview').replaceChildren();el('importStatus').textContent='Импортты оқу мүмкін болмады: '+err.message}};
el('approveImport').onclick=()=>{const valid=parsedImport.filter(x=>x.task);if(!valid.length)return;if(qs.length+valid.length>ZerekData.MAX_QUESTIONS){el('importStatus').textContent='Сабақта 200 сұрақтан артық болмайды. Импортты қайта тексеріңіз.';el('approveImport').disabled=true;return}qs.push(...valid.map(x=>x.task));draw();persistDraft();setStatus(valid.length+' тексерілген тапсырма сабаққа қосылды. Қате жолдар қосылған жоқ.');el('importStatus').textContent='Мұғалім мақұлдады: '+valid.length+' тапсырма қосылды. Қате жол: '+parsedImport.filter(x=>x.error).length+'.';parsedImport=[];el('approveImport').disabled=true};
const sampleRows=[
 ['Сөйлемді толықтырыңыз: Біз театрға кеше ___.','бардық','бардым','барды','барамын','A','Біз — көпше тұлға, өткен шақта -дық жалғауы қолданылады.','Өткен шақтағы жіктік жалғауын қолдану','Грамматика','Мен мұражайға кеше ___.','бардым','Біз театрға демалыста ___.','бардық'],
 ['Сөйлемді толықтырыңыз: Мен театрға ___.','бардым','бардық','барды','барғанмын','A','Мен — жекеше тұлға, өткен шақта -дым жалғауы қолданылады.','Жекеше және көпше жіктік жалғауларын ажырату','Грамматика','','','','']
];
el('templateCsv').onclick=()=>{const csv='\ufeff'+[bulkHeaders,...sampleRows].map(r=>r.map(ZerekData.csvCell).join(';')).join('\r\n');const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='zerek_tapsyrma_import_ulgisi.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1200)};
el('templateJson').onclick=()=>downloadJson({version:1,questions:sampleRows.map(r=>({question:r[0],answers:r.slice(1,5),correct:r[5],explanation:r[6],objective:r[7],skill:r[8],practice:[{prompt:r[9],answer:r[10]},{prompt:r[11],answer:r[12]}].filter(p=>p.prompt&&p.answer)}))},'zerek_tapsyrma_import_ulgisi.json');

restoreDraft();bankReady=loadBank();
