"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let PLACES=[], LOG=[];
const LS_KEY="ordinary-places-personal-v1";
let personal={};
try{personal=JSON.parse(localStorage.getItem(LS_KEY)||"{}")}catch(e){personal={}}
const savePersonal=()=>{try{localStorage.setItem(LS_KEY,JSON.stringify(personal))}catch(e){alert("本地存储空间不足，照片可能太多了。可先导出备份。")}};
const mine=id=>personal[id]||{};
const setMine=(id,patch)=>{personal[id]={...mine(id),...patch};savePersonal()};

function scoreBadge(p){
  if(p.score==null) return `<span class="badge">待评分</span>`;
  const label=p.score>=90?"高度匹配":p.score>=80?"优先探索":p.score>=65?"候选":"暂不推荐";
  return `<span class="badge score">${p.score} 分 · ${label}</span>`;
}
function cover(p){
  const ph=(p.photos||[]).find(x=>x.img);
  return ph?`<div class="ph"><img loading="lazy" src="${esc(ph.img)}" alt="${esc(p.name)}" onerror="this.parentNode.textContent='照片待补充'"></div>`
           :`<div class="ph">照片待补充</div>`;
}
function card(p){
  const m=mine(p.id);
  return `<article class="card" onclick="location.hash='place/${p.id}'">
    ${cover(p)}
    <div class="bd"><h3>${esc(p.name)}</h3>
    <div class="meta">${esc(p.district)} · ${esc(p.category)}</div>
    <p>${esc(p.reason||"")}</p>
    <div class="badges">${scoreBadge(p)}
      ${p.transport&&p.transport.summary?`<span class="badge">${esc(p.transport.summary)}</span>`:""}
      ${m.fav?`<span class="badge">已收藏</span>`:""}${m.visited?`<span class="badge">已到访</span>`:""}
      ${p.risk&&/拆迁|征迁|改造|拆除/.test(p.risk)&&!/未见|暂无|无明确/.test(p.risk)?`<span class="badge risk">风貌风险</span>`:""}
    </div></div></article>`;
}
const empty=t=>`<p class="empty">${t}</p>`;

function renderDiscover(){
  const today=new Date().toISOString().slice(0,10);
  $("#today-date").textContent=today;
  const todays=PLACES.filter(p=>p.discovered===today);
  $("#today-list").innerHTML=todays.length?todays.map(card).join(""):empty("今天还没有新增。没有高质量新发现时，这里就空着，不凑数。");
  const feat=PLACES.filter(p=>p.score>=85).sort((a,b)=>b.score-a.score).slice(0,9);
  $("#featured-list").innerHTML=feat.length?feat.map(card).join(""):empty("暂无。");
  const recent=[...PLACES].sort((a,b)=>(b.verified||"").localeCompare(a.verified||"")).slice(0,10);
  $("#recent-list").innerHTML=recent.map(p=>`<div class="row" onclick="location.hash='place/${p.id}'">
    <span class="d">${esc(p.verified||p.discovered||"")}</span><span class="t">${esc(p.name)}</span>
    <span class="m">${esc(p.district)} · ${p.score==null?"待评分":p.score+" 分"}</span></div>`).join("");
}

let map=null,markers=[];
function scoreColor(p){return p.score==null?"#c9c4b2":p.score>=90?"#44543f":p.score>=80?"#7d9074":p.score>=65?"#b3a58c":"#c9c4b2"}
function mapFiltered(){
  const region=$("#f-region").value,cat=$("#f-category").value,score=+$("#f-score").value,
        rail=$("#f-rail").value,status=$("#f-status").value;
  return PLACES.filter(p=>{
    if(region&&!(p.district||"").includes(region))return false;
    if(cat&&p.category!==cat)return false;
    if(score&&(p.score==null||p.score<score))return false;
    if(rail&&(!p.transport||p.transport.mode!==rail))return false;
    const m=mine(p.id);
    if(status==="fav"&&!m.fav)return false;
    if(status==="visited"&&!m.visited)return false;
    if(status==="unvisited"&&m.visited)return false;
    return true;
  });
}
function renderMap(){
  if(!map){
    map=L.map("map").setView([30.45,120.35],8);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
      {attribution:"© OpenStreetMap © CARTO",maxZoom:18}).addTo(map);
    // 杭州中心与60公里圈
    L.circle([30.2741,120.1551],{radius:60000,color:"#8a9a83",weight:1,dashArray:"4 6",fill:false}).addTo(map);
    L.circleMarker([30.2741,120.1551],{radius:5,color:"#7a4a3a",fillColor:"#7a4a3a",fillOpacity:1})
      .addTo(map).bindTooltip("杭州");
  }
  markers.forEach(m=>m.remove());markers=[];
  const list=mapFiltered();
  list.forEach(p=>{
    if(p.lat==null||p.lng==null)return;
    const mk=L.circleMarker([p.lat,p.lng],{radius:8,color:"#f7f4ec",weight:2,
      fillColor:scoreColor(p),fillOpacity:.95}).addTo(map);
    mk.bindPopup(`<b>${esc(p.name)}</b><br>${esc(p.district)} · ${p.score==null?"待评分":p.score+" 分"}<br>
      <a href="#place/${p.id}">查看档案 →</a>`);
    markers.push(mk);
  });
  $("#map-list").innerHTML=list.length?list.map(p=>`<div class="row" onclick="location.hash='place/${p.id}'">
    <span class="t">${esc(p.name)}</span><span class="m">${esc(p.district)} · ${esc(p.category)} · ${p.score==null?"待评分":p.score+" 分"}${p.transport&&p.transport.summary?" · "+esc(p.transport.summary):""}</span></div>`).join("")
    :empty("没有符合筛选的地点。");
  setTimeout(()=>map.invalidateSize(),60);
}

function renderArchive(){
  const q=$("#q").value.trim(),cat=$("#a-category").value,sort=$("#a-sort").value;
  let list=PLACES.filter(p=>{
    if(cat&&p.category!==cat)return false;
    if(q&&!JSON.stringify(p).includes(q))return false;
    return true;
  });
  const by={score:(a,b)=>(b.score??-1)-(a.score??-1),
            new:(a,b)=>(b.discovered||"").localeCompare(a.discovered||""),
            rail:(a,b)=>((a.transport||{}).railMinutes??9999)-((b.transport||{}).railMinutes??9999),
            name:(a,b)=>a.name.localeCompare(b.name,"zh")};
  list.sort(by[sort]);
  $("#archive-count").textContent=`共 ${PLACES.length} 个地点，当前显示 ${list.length} 个`;
  $("#archive-list").innerHTML=list.length?list.map(card).join(""):empty("没有找到。");
}

function renderMine(){
  const fav=PLACES.filter(p=>mine(p.id).fav),vis=PLACES.filter(p=>mine(p.id).visited);
  $("#fav-list").innerHTML=fav.length?fav.map(card).join(""):empty("还没有收藏。在地点详情页点「收藏」。");
  $("#visited-list").innerHTML=vis.length?vis.map(card).join(""):empty("还没有到访记录。");
}

function renderLog(){
  $("#log-list").innerHTML=LOG.length?LOG.map(e=>`<div class="row" ${e.placeId?`onclick="location.hash='place/${e.placeId}'"`:""}>
    <span class="d">${esc(e.date)}</span><span class="t">${esc(e.title)}</span><span class="m">${esc(e.detail||"")}</span></div>`).join("")
    :empty("暂无记录。");
}

function scoreBreakdown(p){
  if(!p.scoreDetail)return "";
  const items=[["真实居民生活",25],["旧建筑与街道肌理",20],["非商业化程度",20],
               ["新旧时代交错",15],["摄影与叙事价值",15],["漫游探索性",5]];
  return `<div class="scorebar">${items.map(([k,max],i)=>{
    const v=p.scoreDetail[i];return `<div class="it"><div class="v">${v==null?"—":v}<span class="small muted">/${max}</span></div><div class="k">${k}</div></div>`}).join("")}</div>
    ${p.scoreNote?`<p>${esc(p.scoreNote)}</p>`:""}`;
}

function renderDetail(id){
  const p=PLACES.find(x=>x.id===id);
  const el=$("#view-detail");
  if(!p){el.innerHTML=empty("找不到这个地点。");return}
  const m=mine(p.id),t=p.transport||{};
  const photos=(p.photos||[]).filter(x=>x.img);
  const photoPages=(p.photos||[]).filter(x=>!x.img&&x.page);
  el.innerHTML=`<div class="detail">
    <span class="back" onclick="history.back()">← 返回</span>
    <h2>${esc(p.name)}</h2>
    <div class="meta">${esc(p.district)} · ${esc(p.category)} · ${(p.keywords||[]).map(esc).join(" / ")}</div>
    <div class="badges">${scoreBadge(p)}
      <span class="badge">可信度 ${esc(p.confidence||"待核实")}</span>
      <span class="badge">发现 ${esc(p.discovered||"—")}</span>
      <span class="badge">最近核实 ${esc(p.verified||"—")}</span></div>

    ${photos.length?`<div class="gallery">${photos.map(ph=>`<figure>
      <img loading="lazy" src="${esc(ph.img)}" alt="${esc(p.name)}" onerror="this.style.display='none'">
      <figcaption>${esc(ph.caption||p.name)}${ph.page?` · <a href="${esc(ph.page)}" target="_blank" rel="noopener">来源</a>`:""}</figcaption>
      </figure>`).join("")}</div>`:`<p class="empty">参考照片待补充，不用无关图片代替。</p>`}
    ${photoPages.length?`<p class="small">更多实景照片：${photoPages.map(x=>`<a href="${esc(x.page)}" target="_blank" rel="noopener">${esc(x.caption||"来源页")}</a>`).join(" · ")}</p>`:""}

    <div class="dsec"><h3>为什么推荐</h3><p>${esc(p.reason||"")}</p>
      ${p.similarity?`<p><b>与参考样本的相似处：</b>${esc(p.similarity)}</p>`:""}</div>

    <div class="dsec"><h3>审美评分</h3>${p.score==null?`<p>证据不足，暂不评分。</p>`:scoreBreakdown(p)}</div>

    <div class="dsec"><h3>历史与现状</h3>
      ${p.history?`<p><b>历史背景：</b>${esc(p.history)}</p>`:""}
      ${p.preservation?`<p><b>保存状况：</b>${esc(p.preservation)}</p>`:""}
      ${p.risk?`<p><b>风貌风险：</b>${esc(p.risk)}</p>`:""}</div>

    <div class="dsec"><h3>从杭州出发</h3>
      ${t.summary?`<p><b>${esc(t.summary)}</b></p>`:""}
      ${t.detail?`<p>${esc(t.detail)}</p>`:""}
      ${t.railMinutes!=null?`<p>铁路耗时约 ${t.railMinutes} 分钟${t.transferMinutes!=null?`，下车接驳约 ${t.transferMinutes} 分钟`:""}（交通便利度单独评价，不计入审美分）。</p>`:""}
      ${p.lat!=null?`<p><a href="https://uri.amap.com/marker?position=${p.lng},${p.lat}&name=${encodeURIComponent(p.name)}" target="_blank" rel="noopener">在高德地图打开 →</a></p>`:""}</div>

    <div class="dsec"><h3>探索与拍摄</h3><p>${esc(p.route||"")}</p></div>

    <div class="dsec"><h3>信息来源</h3>
      ${(p.sources||[]).length?`<ul>${p.sources.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title||s.url)}</a></li>`).join("")}</ul>`:`<p>待补充。</p>`}</div>

    <div class="dsec"><h3>我的记录</h3>
      <div class="btnrow">
        <button class="btn ${m.fav?"on":""}" onclick="toggleMine('${p.id}','fav')">${m.fav?"已收藏":"收藏"}</button>
        <button class="btn ${m.visited?"on":""}" onclick="toggleMine('${p.id}','visited')">${m.visited?"已到访":"标记已到访"}</button>
        <button class="btn warn ${m.notInterested?"on":""}" onclick="toggleMine('${p.id}','notInterested')">${m.notInterested?"已标记不感兴趣":"不感兴趣"}</button>
      </div>
      <textarea class="note" id="note" placeholder="个人感受、实拍笔记、想再去的理由…（只存在这台设备）">${esc(m.note||"")}</textarea>
      <div class="btnrow"><button class="btn" onclick="saveNote('${p.id}')">保存感受</button>
      <label class="btn file-btn">上传实拍照片<input type="file" accept="image/*" multiple hidden onchange="addPhotos('${p.id}',this)"></label></div>
      <div class="myphotos">${(m.photos||[]).map(src=>`<img src="${src}" alt="实拍">`).join("")}</div>
    </div>
  </div>`;
  window.scrollTo(0,0);
}
window.toggleMine=(id,k)=>{setMine(id,{[k]:!mine(id)[k]});renderDetail(id)};
window.saveNote=id=>{setMine(id,{note:$("#note").value});alert("已保存到这台设备。")};
window.addPhotos=(id,input)=>{
  [...input.files].forEach(f=>{
    const img=new Image(),url=URL.createObjectURL(f);
    img.onload=()=>{
      const scale=Math.min(1,1200/Math.max(img.width,img.height));
      const c=document.createElement("canvas");
      c.width=img.width*scale;c.height=img.height*scale;
      c.getContext("2d").drawImage(img,0,0,c.width,c.height);
      const m=mine(id);setMine(id,{photos:[...(m.photos||[]),c.toDataURL("image/jpeg",.82)]});
      URL.revokeObjectURL(url);renderDetail(id);
    };
    img.src=url;
  });
};

function show(view){
  $$(".view").forEach(v=>v.classList.remove("on"));
  $("#view-"+view).classList.add("on");
  $$("#tabs button").forEach(b=>b.classList.toggle("on",b.dataset.view===view));
  if(view==="map")renderMap();
  if(view==="archive")renderArchive();
  if(view==="mine")renderMine();
  if(view==="log")renderLog();
  if(view==="discover")renderDiscover();
}
function route(){
  const h=location.hash.replace(/^#/,"");
  if(h.startsWith("place/")){show("detail");renderDetail(h.slice(6));}
  else show(["discover","map","archive","mine","log"].includes(h)?h:"discover");
}
$$("#tabs button").forEach(b=>b.onclick=()=>{location.hash=b.dataset.view});
window.addEventListener("hashchange",route);
["f-region","f-category","f-score","f-rail","f-status"].forEach(id=>$("#"+id).onchange=renderMap);
["q","a-category","a-sort"].forEach(id=>$("#"+id).addEventListener("input",renderArchive));

$("#export-btn").onclick=()=>{
  const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),personal},null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="ordinary-places-my-data.json";a.click();
};
$("#import-file").onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  f.text().then(txt=>{
    try{const d=JSON.parse(txt);personal=d.personal||d;savePersonal();renderMine();alert("导入完成。")}
    catch(err){alert("导入失败：文件格式不对。")}
  });
};

Promise.all([
  fetch("data/places.json").then(r=>r.json()),
  fetch("data/changelog.json").then(r=>r.json()).catch(()=>[])
]).then(([places,log])=>{
  PLACES=places;LOG=log;
  const regions=[...new Set(PLACES.map(p=>(p.district||"").split(/[·\s]/)[0]).filter(Boolean))];
  $("#f-region").innerHTML=`<option value="">全部地区</option>`+regions.map(r=>`<option>${esc(r)}</option>`).join("");
  const cats=[...new Set(PLACES.map(p=>p.category).filter(Boolean))];
  const catOpts=`<option value="">全部类型</option>`+cats.map(c=>`<option>${esc(c)}</option>`).join("");
  $("#f-category").innerHTML=catOpts;$("#a-category").innerHTML=catOpts;
  route();
}).catch(err=>{
  $("#today-list").innerHTML=empty("数据加载失败，请稍后刷新。");
  console.error(err);
});
