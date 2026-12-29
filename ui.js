function start(W,X,POP,IMG,BEFORE,SAY,LAND,DB){
// [slug, название, цена, группа, описание, сахар г/л, Vivino, за, против, нет в наличии]
const zoom=document.getElementById("zoom"),zoomImg=document.getElementById("zoomImg");
zoom.onclick=()=>zoom.close();
const gone={};
function past(id){const p=saved[id]||gone[id];if(!p)return [];return [...(p.history||[]),{score:p.score||"",note:p.note||"",date:p.date||"",deleted:!!p.deleted}].slice(-20)}
const saved={},draft=window.claude?.hot?.data?.draft||{};
let db=null,filter="all",kind="still";
const list=document.getElementById("list");
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const cards=W.map((w,i)=>{
  const [id,name,price,g,meta,sugar,viv,pro,con,out,hist]=w;
  const a=el("article"),top=el("div","top");
  const h=el("h3",null,name),code=LAND[id];
  if(code){const f=el("span","flag",String.fromCodePoint(...[...code].map(c=>c.charCodeAt()+127397))),land=new Intl.DisplayNames("ru",{type:"region"}).of(code);f.setAttribute("role","img");f.setAttribute("aria-label",land);f.title=land;h.prepend(f," ")}
  top.append(h,el("div","price",price?price.toFixed(2)+" €":""));
  if(IMG[id]){const z=el("button","thumb");z.type="button";z.setAttribute("aria-label","Увеличить фото: "+name);const pic=el("img","bottle");pic.src=IMG[id];pic.alt="";z.append(pic);z.onclick=()=>{zoomImg.src=IMG[id];zoomImg.alt="Бутылка: "+name;zoom.showModal()};a.append(z)}
  const [ru,note]=SAY[id]||[];
  a.append(top);
  if(ru)a.append(el("div","say","["+ru+"]"));
  if(note)a.append(el("div","meta",note));
  a.append(el("div","meta",meta+(sugar?" · сахар "+sugar+" г/л":"")+(viv?" · Vivino "+viv:"")));
  if(hist){
    const lvl=hist.p>=70?"hi":hist.p>=45?"mid":"lo",m=el("div","match "+lvl),bar=el("div","bar"),fill=el("i");
    fill.style.width=hist.p+"%";bar.append(fill);bar.setAttribute("aria-hidden","true");
    m.append(el("b",null,hist.p+"% "),el("strong",null,lvl==="hi"?"Скорее понравится":lvl==="mid"?"Можно рискнуть":"Есть риск, что не понравится"),bar);
    if(hist.new)m.append(el("div",null,"Новое для вас направление"));
    m.append(el("div",null,hist.t),el("small",null,"Шанс прикинут по вашим оценкам, это не точный расчёт. Проверено "+hist.d.split("-").reverse().join(".")));
    a.append(m)}
  if(BEFORE[id]){a.classList.add("done");a.append(el("div","tried",BEFORE[id]))}
  if(POP[id])a.append(el("div","pop","Часто берут: "+POP[id]+"-е место по популярности в магазине"));
  if(out)a.append(el("div","warn","Нет в наличии в интернет-магазине"));
  for(const [k,v] of [["За: ",pro],["Против: ",con]]){const p=el("p");p.append(el("strong",null,k),v);a.append(p)}
  const [story,food,buy=[]]=X[id],food_p=el("p"),det=el("details");
  food_p.append(el("strong",null,"Закуски: "),food);
  det.append(el("summary",null,"История и факты"),el("p",null,story));
  food_p.className="food";a.append(food_p);
  if(buy.length){const p=el("p","buy");p.append(el("strong",null,"Купить в Barbora: "));
    for(const [t,q] of buy){const l=el("a",null,t);l.href="https://barbora.ee/search?q="+encodeURIComponent(q);l.target="_blank";l.rel="noopener";p.append(l," ")}
    a.append(p)}
  a.append(det);
  const links=el("div","links");
  for(const [t,h] of [...(hist?.noshop?[]:[["В магазине","https://vinodeli.ee/product/"+id+"/"]]),["На Vivino","https://www.vivino.com/search/wines?q="+encodeURIComponent(name.replace(/ (19|20)\d\d$/,""))]]){
    const l=el("a",null,t);l.href=h;l.target="_blank";l.rel="noopener";links.append(l)}
  const r=el("div","rate"),s=el("select"),n=el("textarea"),b=el("button","save","Сохранить"),st=el("div","status");
  s.id="s"+i;n.id="n"+i;s.setAttribute("aria-label","Моя оценка: "+name);n.setAttribute("aria-label","Заметка: "+name);
  s.append(new Option("Оценка",""));
  for(const [v,t] of [[5,"брать и пить всегда"],[4,"пойдёт"],[3,"скорее нет"],[2,"точно нет"],[1,"вылил в раковину"]])s.append(new Option(v+" · "+t,v.toFixed(1)));
  n.placeholder="Сладко или сухо, что мешало";n.maxLength=500;
  s.value=draft[id]?.score||"";n.value=draft[id]?.note||"";
  s.oninput=n.oninput=()=>{draft[id]={score:s.value,note:n.value};st.textContent="Не сохранено"};
  b.disabled=true;
  b.onclick=async()=>{
    if(!s.value&&!n.value.trim()){st.textContent="Выберите оценку или напишите заметку";return}
    b.disabled=true;st.textContent="Сохраняю…";
    const d={score:s.value,note:n.value.trim(),name,price,date:new Date().toISOString().slice(0,10),history:past(id)};
    try{await db.doc("ratings/"+id).set(d);delete draft[id];saved[id]=d;x.hidden=false;a.classList.add("done");st.textContent="Сохранено "+d.date;if(fresh.checked)draw()}
    catch(e){st.textContent="Не получилось сохранить. Проверьте связь и нажмите ещё раз."}
    b.disabled=false;
  };
  const x=el("button","del","Удалить оценку и заметку");x.type="button";x.hidden=true;
  x.onclick=()=>{
    document.getElementById("askText").textContent="Удалить вашу оценку и заметку для «"+name+"»? Прежнее значение останется в истории базы.";
    askYes.onclick=async()=>{
      ask.close();x.disabled=true;st.textContent="Удаляю…";
      try{const d={...saved[id],deleted:true,date:new Date().toISOString().slice(0,10),history:past(id)};await db.doc("ratings/"+id).set(d);gone[id]=d;forget(cards.find(c=>c.id===id));st.textContent="Удалено";if(filter==="rated"||fresh.checked)draw()}
      catch(e){st.textContent="Не получилось удалить. Проверьте связь и нажмите ещё раз."}
      x.disabled=false;
    };
    ask.showModal();
  };
  r.append(s,n,b,st,x);a.append(links,r);list.dataset.n=W.length;
  const type=meta.includes("ампанское")?"champ":meta.startsWith("Игристое")?(name.includes("Crémant")?"cremant":"other"):"still";
  return {id,g,price,type,hist,a,s,n,b,st,x};
});
const ask=document.getElementById("ask"),askYes=document.getElementById("askYes");
document.getElementById("askNo").onclick=()=>ask.close();
function forget(c){
  delete saved[c.id];delete draft[c.id];c.s.value="";c.n.value="";c.x.hidden=true;
  if(!BEFORE[c.id])c.a.classList.remove("done");
}
function draw(){
  list.textContent="";
  const bubbles=kind==="bubbles";
  document.getElementById("tips").hidden=!bubbles;
  const history=kind==="hist";
  document.querySelector(".filters").hidden=document.querySelector(".only").hidden=history;
  if(history){
    const c=cards.filter(c=>c.hist).sort((x,y)=>y.hist.d.localeCompare(x.hist.d));
    list.append(...(c.length?[el("h2",null,"Проверенные по фото"),...c.map(c=>c.a)]:[el("p","sub","Пока пусто. Пришлите Claude фото бутылки.")]));
    return;
  }
  const groups=bubbles?[["champ","Шампанское"],["cremant","Креман"],["other","Кава и другое игристое"]]:[[1,"До 10 €"],[2,"10–20 €"],[3,"20–30 €"],[4,"30–40 €"]];
  for(const [g,t] of groups){
    const c=cards.filter(c=>!c.hist?.only&&(bubbles?c.type===g:c.type==="still"&&c.g===g)&&(filter==="all"||filter===String(c.g)||(filter==="rated"&&saved[c.id]))&&!(fresh.checked&&filter!=="rated"&&(saved[c.id]||BEFORE[c.id]))).sort((x,y)=>x.price-y.price);
    if(c.length)list.append(el("h2",null,t),...c.map(c=>c.a));
  }
  if(!list.children.length)list.append(el("p","sub",filter==="rated"?"Пока нет оценок. Выберите оценку и нажмите «Сохранить».":"В этой цене здесь ничего нет."));
}
for(const sel of [".kinds button",".filters button"])document.querySelectorAll(sel).forEach(b=>b.onclick=()=>{
  if(b.dataset.k)kind=b.dataset.k;else filter=b.dataset.f;
  document.querySelectorAll(sel).forEach(x=>x.setAttribute("aria-pressed",x===b));draw()});
const fresh=document.getElementById("fresh");fresh.onchange=draw;
draw();
window.claude?.hot?.snapshot?.(()=>({draft}));
(async()=>{
  const banner=document.getElementById("banner");
  db=DB;
  if(!db){banner.textContent="Сохранение оценок здесь недоступно. Откройте страницу в Claude под своим аккаунтом.";return}
  db.collection("ratings").onSnapshot(q=>{
    q.docs.forEach(doc=>{
      const c=cards.find(c=>c.id===doc.id);if(!c)return;
      const d=doc.data();if(d.deleted){gone[c.id]=d;return}saved[c.id]=d;c.x.hidden=false;c.a.classList.add("done");
      if(!draft[c.id]){c.s.value=d.score||"";c.n.value=d.note||"";c.st.textContent="Сохранено "+(d.date||"")}
    });
    const ids=new Set(q.docs.filter(d=>!d.data().deleted).map(d=>d.id));
    cards.forEach(c=>{if(saved[c.id]&&!ids.has(c.id)){forget(c);c.st.textContent="Удалено"}c.b.disabled=false});
    if(filter==="rated"||fresh.checked)draw();
  },()=>{banner.textContent="Не удалось загрузить сохранённые оценки. Откройте страницу заново."});
})();
}
