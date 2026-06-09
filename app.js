let baseProblems=[],customProblems=[],problems=[],filtered=[],idx=0,voices=[],autoMode=false,speechToken=0;
const $=id=>document.getElementById(id);
const state={ratings:JSON.parse(localStorage.getItem("ratings_wordorder_v14")||"{}"),excluded:JSON.parse(localStorage.getItem("excluded_wordorder_v14")||"{}"),settings:JSON.parse(localStorage.getItem("settings_wordorder_v14")||"{}")};

async function load(){
  const res=await fetch("problems.json",{cache:"no-store"});
  baseProblems=await res.json();
  customProblems=JSON.parse(localStorage.getItem("customProblems_wordorder_v14")||"[]");
  problems=[...baseProblems,...customProblems];
  setupCategories();applyFilters();setupVoices();restoreSettings();render();renderList();
  if($("autoSpeakCheck").checked)setTimeout(()=>speakCurrent("jp"),400);
}
function saveState(){localStorage.setItem("ratings_wordorder_v14",JSON.stringify(state.ratings));localStorage.setItem("excluded_wordorder_v14",JSON.stringify(state.excluded));localStorage.setItem("settings_wordorder_v14",JSON.stringify(state.settings));}
function setupCategories(){const cats=["すべて",...Array.from(new Set(problems.map(p=>p.category).filter(Boolean)))];$("categorySelect").innerHTML=cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("")}
function hay(p){return [p.jp,p.en,p.category,p.explanation,...(p.slots||[]).flatMap(s=>[s.text,s.label])].join(" ").toLowerCase()}
function applyFilters(){
  const cat=$("categorySelect").value||"すべて",q=$("searchInput").value.trim().toLowerCase(),order=$("orderSelect").value;
  filtered=problems.filter(p=>{
    if(cat!="すべて"&&p.category!=cat)return false;
    if(order=="excluded"&&!state.excluded[p.id])return false;
    if(order!="excluded"&&state.excluded[p.id])return false;
    if(q&&!hay(p).includes(q))return false;
    return true;
  });
  if(order=="random")filtered.sort(()=>Math.random()-.5);
  if(order=="weak")filtered.sort((a,b)=>(state.ratings[a.id]||99)-(state.ratings[b.id]||99));
  idx=Math.min(idx,Math.max(0,filtered.length-1));
}
function current(){return filtered[idx]}
function render(){
  const p=current();
  $("fullInput").value="";
  if(!p){$("counter").textContent="0 / 0";$("tagBadge").textContent="問題なし";$("jpText").textContent="条件に合う問題がありません。";$("slotArea").innerHTML="";return}
  $("counter").textContent=`${idx+1} / ${filtered.length}`;
  $("tagBadge").textContent=p.category||"";
  $("jpText").textContent=p.jp;
  renderSlots(p);
  $("enText").textContent=p.en;
  $("structureText").textContent=(p.slots||[]).map((s,i)=>`slot${i+1}（${s.label||"語順ユニット"}）: ${s.text}`).join("\n");
  $("exText").textContent=p.explanation||"英語の出現順にslot1から順番に入力します。";
}
function renderSlots(p){
  const hint=$("hintLevel").value;
  let html="";
  (p.slots||[]).forEach((s,i)=>{
    const n=i+1;
    let show=hint=="all"||(Number(hint)>=n&&Number(hint)>0);
    html+=`<div class="slotBox ${show?'revealed':''}" data-answer="${attr(s.text)}">
      <div class="slotHeader">
        <div><span class="slotNumber">slot${n}</span> <span class="slotLabel">${esc(s.label||"語順ユニット")}</span></div>
        <span class="tapHint">${show?'表示中':'タップで表示'}</span>
      </div>
      <input placeholder="slot${n}を入力" value="${show?attr(s.text):''}" ${show?'readonly':''}>
      <div class="slotAnswer" style="${show?'display:block':''}">${esc(s.text)}</div>
    </div>`;
  });
  $("slotArea").innerHTML=html;
  document.querySelectorAll(".slotBox").forEach(box=>{
    box.addEventListener("click",e=>{if(e.target.tagName==="INPUT")return;revealSlot(box)});
  });
}
function revealSlot(box){
  const ans=box.querySelector(".slotAnswer"),inp=box.querySelector("input"),hint=box.querySelector(".tapHint");
  ans.style.display="block";box.classList.add("revealed");if(hint)hint.textContent="表示中";if(inp&&!inp.value){inp.value=ans.textContent;inp.readOnly=true}
}
function checkAnswer(){
  document.querySelectorAll(".slotBox").forEach(box=>{
    revealSlot(box);
    const inp=box.querySelector("input").value, ans=box.dataset.answer||"";
    if(norm(inp)==norm(ans)||!ans){box.classList.add("correct");box.classList.remove("wrong")}else{box.classList.add("wrong");box.classList.remove("correct")}
  });
  if(norm($("fullInput").value)&&norm($("fullInput").value)==norm(current().en))$("fullInput").classList.add("correctish");
  showTab("explain");
}
function clearInputs(){document.querySelectorAll(".slotBox input").forEach(i=>{if(!i.readOnly)i.value=""});$("fullInput").value=""}
function next(){if(!filtered.length)return;idx=(idx+1)%filtered.length;render();if($("autoSpeakCheck").checked&&!autoMode)setTimeout(()=>speakCurrent("jp"),250)}
function prev(){if(!filtered.length)return;idx=(idx-1+filtered.length)%filtered.length;render()}
function renderList(){
  const field=$("listFieldSelect").value,q=$("listSearch").value.trim().toLowerCase();
  const groups=new Map();
  problems.forEach(p=>{
    let vals=[];
    if(field=="category")vals=[p.category];
    else if(field=="label")vals=(p.slots||[]).map(s=>s.label).filter(Boolean);
    else vals=(p.slots||[]).map(s=>s.text).filter(Boolean);
    vals.forEach(v=>{
      if(q&&!String(v).toLowerCase().includes(q)&&!hay(p).includes(q))return;
      if(!groups.has(v))groups.set(v,[]);
      groups.get(v).push(p);
    });
  });
  const entries=[...groups.entries()].sort((a,b)=>b[1].length-a[1].length||String(a[0]).localeCompare(String(b[0])));
  $("listStats").textContent=`${entries.length} 種類 / ${entries.reduce((s,e)=>s+e[1].length,0)} 例`;
  $("unitList").innerHTML=entries.map(([v,items])=>`<div class="unitItem"><div class="unitTitle"><span>${esc(v)}</span><span class="unitCount">${items.length}例</span></div><div class="exampleList">${items.slice(0,4).map(p=>`<div class="exampleItem"><div class="exampleJp">${esc(p.jp)}</div><div class="exampleEn">${esc(p.en)}</div><button class="jumpBtn" data-id="${p.id}">この問題へ</button></div>`).join("")}</div></div>`).join("")||"<div class='unitItem'>該当なし</div>";
  document.querySelectorAll(".jumpBtn").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.id;let pos=filtered.findIndex(p=>p.id==id);if(pos<0){$("categorySelect").value="すべて";$("searchInput").value="";applyFilters();pos=filtered.findIndex(p=>p.id==id)}idx=pos>=0?pos:0;render();showTab("practice")}));
}
function showTab(id){document.querySelectorAll(".tabPage").forEach(p=>p.classList.remove("activePage"));document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));$(id).classList.add("activePage");document.querySelector(`.tab[data-tab="${id}"]`).classList.add("active")}
function esc(s){return String(s||"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]))}
function attr(s){return esc(s).replace(/"/g,"&quot;")}
function norm(s){return String(s||"").toLowerCase().replace(/[.,!?;:]/g,"").replace(/\s+/g," ").trim()}

function parseCSVText(text){
  const rows=[];let row=[],cell="",q=false;
  for(let i=0;i<text.length;i++){const c=text[i],n=text[i+1];if(c=='"'&&q&&n=='"'){cell+='"';i++;}else if(c=='"'){q=!q;}else if(c==","&&!q){row.push(cell);cell="";}else if((c=="\n"||c=="\r")&&!q){if(c=="\r"&&n=="\n")i++;row.push(cell);if(row.some(x=>String(x).trim()!==""))rows.push(row);row=[];cell="";}else cell+=c}
  if(cell||row.length){row.push(cell);rows.push(row)}
  if(!rows.length)return [];
  const headers=rows.shift().map(h=>h.trim());
  return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]||""])));
}
function rowToProblem(r){
  const slots=[];
  for(let i=1;i<=30;i++){
    const text=(r["slot"+i]||"").trim();
    if(!text)continue;
    slots.push({text,label:r["slot"+i+"_label"]||"語順ユニット"});
  }
  return {id:r.id||("CSV"+Date.now()+Math.random().toString(36).slice(2)),category:r.category||"CSV追加",jp:r.jp||"",en:r.en||"",explanation:r.explanation||"CSVから追加した問題です。",slots};
}
async function importCsv(){
  const input=$("csvFileInput");
  if(!input||!input.files||!input.files[0]){setCsvStatus("CSVファイルを選択してください。","error");return}
  try{
    const text=await input.files[0].text();
    const rows=parseCSVText(text);
    const imported=rows.map(rowToProblem).filter(p=>p.jp&&p.en&&p.slots.length);
    if(!imported.length)throw new Error("追加できる問題が見つかりません。jp, en, slot1 が必要です。");
    customProblems=[...imported,...customProblems];
    localStorage.setItem("customProblems_wordorder_v14",JSON.stringify(customProblems));
    problems=[...baseProblems,...customProblems];
    setupCategories();applyFilters();idx=0;render();renderList();showTab("practice");
    setCsvStatus(imported.length+"問を追加しました。","ok");
  }catch(e){setCsvStatus("CSV読み込みに失敗しました。\n"+e.message,"error")}
}
function clearImported(){
  if(!confirm("追加問題をすべて削除しますか？"))return;
  customProblems=[];localStorage.setItem("customProblems_wordorder_v14","[]");problems=[...baseProblems];setupCategories();applyFilters();idx=0;render();renderList();setCsvStatus("追加問題を削除しました。","ok");
}
function csvEscape(v){v=String(v??"");if(/[",\n\r]/.test(v))return '"'+v.replace(/"/g,'""')+'"';return v}
function downloadText(filename,text){const blob=new Blob([text],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url)}
function templateCsv(){
  const headers=["id","category","jp","en","slot1","slot1_label","slot2","slot2_label","slot3","slot3_label","slot4","slot4_label","explanation"];
  const row=["SAMPLE001","サンプル","創部は改善したが、痛みは続いた。","The wound improved, but the pain continued.","The wound","主語","improved","述語","but","接続詞","the pain continued","第2文","英語の出現順に分けます。"];
  downloadText("word_order_slot_template.csv",headers.join(",")+"\n"+row.map(csvEscape).join(","));
  setCsvStatus("テンプレートCSVをダウンロードしました。","ok");
}
function setCsvStatus(msg,kind=""){const el=$("csvStatus");if(!el)return;el.className="customStatus "+kind;el.textContent=msg}

function restoreCustomSettings(){if($("apiKeyInput"))$("apiKeyInput").value=localStorage.getItem("openai_api_key_wordorder_v14")||"";if($("modelInput"))$("modelInput").value=localStorage.getItem("openai_model_wordorder_v14")||"gpt-4.1-mini"}
function saveCustomSettings(){if($("apiKeyInput"))localStorage.setItem("openai_api_key_wordorder_v14",$("apiKeyInput").value.trim());if($("modelInput"))localStorage.setItem("openai_model_wordorder_v14",$("modelInput").value.trim()||"gpt-4.1-mini")}
function setCustomStatus(msg,kind=""){const el=$("customStatus");if(!el)return;el.className="customStatus "+kind;el.textContent=msg}
function extractJsonText(data){if(data.output_text)return data.output_text;try{const parts=[];(data.output||[]).forEach(o=>(o.content||[]).forEach(c=>{if(c.type==="output_text"&&c.text)parts.push(c.text);else if(c.text)parts.push(c.text)}));return parts.join("\n")}catch(e){return ""}}
async function generateCustomProblem(){
  saveCustomSettings();
  const apiKey=($("apiKeyInput").value||"").trim(),model=($("modelInput").value||"gpt-4.1-mini").trim(),jp=($("customJpInput").value||"").trim();
  if(!apiKey){setCustomStatus("OpenAI APIキーを入力してください。","error");return}
  if(!jp){setCustomStatus("日本語文を入力してください。","error");return}
  setCustomStatus("生成中です。");
  const prompt=`次の日本語を自然な英語にし、英語に出てくる順番そのままに語順スロットへ分解してください。JSONだけで返してください。

形式:
{"category":"自由入力","jp":"元の日本語","en":"English sentence","slots":[{"text":"In 1991","label":"文頭時間句"},{"text":"Coleman and colleagues","label":"主語"}],"explanation":"日本語で短い解説"}

ルール:
- slotsは英語の出現順にする。
- 文頭副詞句、文頭時間句、主語、主語説明、意味ユニット、述語、目的語、補語、接続詞、第2文、場所、時間、理由、手段などのlabelを使う。
- 接続詞や文頭副詞句が英文の先頭なら必ずslot1にする。

日本語:
${jp}`;
  try{
    const res=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+apiKey},body:JSON.stringify({model,input:prompt,temperature:0.2})});
    if(!res.ok){const txt=await res.text();throw new Error("APIエラー: "+res.status+"\n"+txt.slice(0,500))}
    const data=await res.json();let text=extractJsonText(data).trim();text=text.replace(/^```json\s*/,"").replace(/^```\s*/,"").replace(/```$/,"").trim();
    const obj=JSON.parse(text);
    const p={id:"C"+Date.now(),category:obj.category||"自由入力",jp:jp,en:obj.en||"",slots:Array.isArray(obj.slots)?obj.slots:[],explanation:obj.explanation||"自由入力から生成した問題です。"};
    customProblems.unshift(p);localStorage.setItem("customProblems_wordorder_v14",JSON.stringify(customProblems));problems=[...baseProblems,...customProblems];setupCategories();applyFilters();idx=filtered.findIndex(x=>x.id===p.id);if(idx<0)idx=0;render();renderList();showTab("practice");setCustomStatus("問題を追加しました。\n英語: "+p.en,"ok");
  }catch(e){setCustomStatus("生成に失敗しました。\n"+e.message,"error")}
}

function setupVoices(){function fill(){voices=speechSynthesis.getVoices();const ja=voices.filter(v=>v.lang.startsWith("ja")),en=voices.filter(v=>v.lang.startsWith("en"));$("jaVoice").innerHTML=ja.map(v=>`<option value="${esc(v.name)}">${esc(v.name)} (${v.lang})</option>`).join("");$("enVoice").innerHTML=en.map(v=>`<option value="${esc(v.name)}">${esc(v.name)} (${v.lang})</option>`).join("");if(state.settings.jaVoice)$("jaVoice").value=state.settings.jaVoice;if(state.settings.enVoice)$("enVoice").value=state.settings.enVoice}fill();speechSynthesis.onvoiceschanged=fill}
function chunkText(text,maxLen=80){const parts=[];let buf="";String(text).split(/([。．！？!?、，,])/).forEach(t=>{if((buf+t).length>maxLen&&buf){parts.push(buf);buf=t}else buf+=t});if(buf.trim())parts.push(buf);return parts}
function speakSequence(text,lang,voiceName,token){return new Promise(resolve=>{const chunks=chunkText(text,lang.startsWith("ja")?55:90);let i=0;const run=()=>{if(token!==speechToken){resolve(false);return}if(i>=chunks.length){resolve(true);return}const u=new SpeechSynthesisUtterance(chunks[i++]);u.lang=lang;u.rate=Number($("rateRange").value||.85);const v=voices.find(x=>x.name==voiceName)||voices.find(x=>x.lang.startsWith(lang.slice(0,2)));if(v)u.voice=v;u.onend=()=>setTimeout(run,80);u.onerror=()=>setTimeout(run,80);speechSynthesis.speak(u)};run()})}
function stopSpeech(){speechToken++;speechSynthesis.cancel()}
function speakCurrent(kind){const p=current();if(!p)return;stopSpeech();const token=speechToken;if(kind=="jp")speakSequence(p.jp,"ja-JP",$("jaVoice").value,token);else speakSequence(p.en,"en-US",$("enVoice").value,token)}
function wait(ms){return new Promise(r=>setTimeout(r,ms))}
async function autoLoop(){while(autoMode){const p=current();if(!p)break;showTab("explain");const token=++speechToken;speechSynthesis.cancel();let ok=await speakSequence(p.jp,"ja-JP",$("jaVoice").value,token);if(!autoMode||!ok)break;await wait(Number($("gapRange").value||900));ok=await speakSequence(p.en,"en-US",$("enVoice").value,token);if(!autoMode||!ok)break;await wait(900);idx=(idx+1)%filtered.length;render()}}
function startAuto(){autoMode=!autoMode;$("autoBtn").textContent=autoMode?"停止":"連続再生";if(autoMode)autoLoop();else stopSpeech()}
function restoreSettings(){if(state.settings.hint)$("hintLevel").value=state.settings.hint;if(state.settings.rate)$("rateRange").value=state.settings.rate;if(state.settings.gap)$("gapRange").value=state.settings.gap;if(state.settings.font)$("fontRange").value=state.settings.font;document.body.style.fontSize=$("fontRange").value+"px";$("autoSpeakCheck").checked=state.settings.autoSpeak!==false;restoreCustomSettings()}
function persist(){state.settings={hint:$("hintLevel").value,jaVoice:$("jaVoice").value,enVoice:$("enVoice").value,rate:$("rateRange").value,gap:$("gapRange").value,font:$("fontRange").value,autoSpeak:$("autoSpeakCheck").checked};document.body.style.fontSize=$("fontRange").value+"px";saveState()}
document.querySelectorAll(".tab").forEach(t=>t.addEventListener("click",()=>showTab(t.dataset.tab)));
["categorySelect","orderSelect"].forEach(id=>$(id).addEventListener("change",()=>{applyFilters();render()}));$("searchInput").addEventListener("input",()=>{applyFilters();render()});$("hintLevel").addEventListener("change",()=>{persist();render()});$("listFieldSelect").addEventListener("change",renderList);$("listSearch").addEventListener("input",renderList);
$("checkBtn").addEventListener("click",checkAnswer);$("clearBtn").addEventListener("click",clearInputs);$("nextBtn").addEventListener("click",next);$("prevBtn").addEventListener("click",prev);$("autoBtn").addEventListener("click",startAuto);$("speakJpBtn").addEventListener("click",()=>speakCurrent("jp"));$("speakEnBtn").addEventListener("click",()=>speakCurrent("en"));
$("excludeBtn").addEventListener("click",()=>{const p=current();state.excluded[p.id]=!state.excluded[p.id];saveState();applyFilters();render()});document.querySelectorAll(".ratingRow button[data-rate]").forEach(b=>b.addEventListener("click",()=>{const p=current();state.ratings[p.id]=Number(b.dataset.rate);saveState();next()}));$("resetBtn").addEventListener("click",()=>{if(confirm("履歴をリセットしますか？")){state.ratings={};state.excluded={};saveState();applyFilters();render()}});
$("importCsvBtn").addEventListener("click",importCsv);$("clearImportedBtn").addEventListener("click",clearImported);$("templateBtn").addEventListener("click",templateCsv);$("generateCustomBtn").addEventListener("click",generateCustomProblem);$("clearCustomBtn").addEventListener("click",()=>{$("customJpInput").value="";setCustomStatus("")});$("apiKeyInput").addEventListener("change",saveCustomSettings);$("modelInput").addEventListener("change",saveCustomSettings);
["jaVoice","enVoice","rateRange","gapRange","fontRange","autoSpeakCheck"].forEach(id=>$(id).addEventListener("change",persist));
let sx=null,sy=null;const card=$("practiceCard");card.addEventListener("touchstart",e=>{sx=e.changedTouches[0].clientX;sy=e.changedTouches[0].clientY},{passive:true});card.addEventListener("touchend",e=>{if(sx==null)return;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.4){dx<0?next():prev()}sx=null;sy=null},{passive:true});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("service-worker.js").catch(()=>{}));
load();
