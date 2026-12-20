const $ = s => document.querySelector(s)
const mobile = matchMedia('(max-width:640px)')
const folded = matchMedia('(max-width:1100px)')
const main = $('main'), heading = $('#heading'), drawer = $('#drawer'), tools = $('#tools')
function arrange(){
  if(!folded.matches && drawer.open) drawer.close()
  ;(folded.matches ? drawer : $('#rail')).append($('#brand'), $('nav'))
  ;(mobile.matches ? drawer : $('#bar')).append(tools)
  ;(mobile.matches ? $('#bar') : $('#title')).prepend(heading)
}
arrange()
mobile.onchange = folded.onchange = arrange


const icons={
  menu:'M3 6h18M3 12h18M3 18h18',close:'M6 6l12 12M6 18L18 6',
  order:'M9 5H5v17h14V5h-4M9 3h6v4H9zM9 12h6M9 16h4',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h5',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6',
  org:'M2 21h20M4 21V3h11v18M15 9h5v12M8 7h3M8 11h3M8 15h3',
  copy:'M9 9h12v12H9zM15 6V3H3v12h3',down:'M6 9l6 6 6-6',
  arrow:'M4 12h16M14 6l6 6-6 6',check:'M5 12l5 5L20 7',
  download:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',sort:'M8 20V4L4 8M16 4v16l4-4',
  back:'M20 12H4l6-6M4 12l6 6'
}
const icon=k=>`<svg class="i ${k}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`
const esc=v=>String(v??'–').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const state={stage:1,query:'',category:'all',key:'id',direction:1}
const expanded=new Set()
const input=$('#search input'), reduced=matchMedia('(prefers-reduced-motion: reduce)')
let order,m,docs=location.hash==='#/documents',scroll=0,noticeTimer,fetching=false
const number=()=>order?.number??'853933'
const request=()=> '#/request/'+number()
const name=()=>esc(order?.payer?.name||'Организация не указана')
const warn='Учебный документ · не для оплаты'
const sortNames={id:'По номеру',lineTotalKopecks:'По сумме',eta:'По сроку отгрузки'}
const titles=['Обработка заявки','Оплата','Покупатель и плательщик','Сверка позиций']
const motion={duration:330,easing:'cubic-bezier(.2,.72,.2,1)'}
function move(el,frames){
  if(!el||reduced.matches)return
  el.getAnimations().forEach(a=>a.cancel())
  el.animate(frames,motion)
}
function notify(text){
  clearTimeout(noticeTimer)
  $('#notice').textContent=text
  noticeTimer=setTimeout(()=>$('#notice').textContent='',3200)
}
$('#menu').innerHTML=icon('menu')
$('#close').innerHTML=icon('close')
$('#search').insertAdjacentHTML('afterbegin',icon('search'))
$('#search').insertAdjacentHTML('beforeend',`<button type="button" hidden id="clear" aria-label="Очистить поиск">${icon('close')}</button>`)
function shell(){
  const title=docs?'Документы':`Заявка <code>№<span id="number">${esc(number())}</span></code>`
  heading.innerHTML=`<h1 tabindex="-1">${title}</h1>${docs?'':`<button id="copy" aria-label="Скопировать номер заявки" title="Скопировать номер заявки">${icon('copy')}</button>`}`
  document.title=$('h1').textContent+' | Снабком'
  $('nav').innerHTML=`<a href="${request()}" ${docs?'':'aria-current="page"'}>${icon('order')} Заявка №${esc(number())}</a>
    <a href="#/documents" ${docs?'aria-current="page"':''}>${icon('file')} Документы</a>`
  $('#account').innerHTML=`<button data-toggle="org" aria-controls="org" aria-expanded="false">${icon('org')} ${name()} ${icon('down')}</button>
    <div id="org" hidden>${details()}</div>`
  expanded.delete('org')
}
function details(){
  const p=order?.payer
  if(!p)return 'Реквизиты не указаны'
  if(typeof p!=='object')return failure('реквизиты')
  return `<dl>${Object.entries({inn:'ИНН',kpp:'КПП',address:'Адрес',email:'Эл. почта'}).map(([k,label])=>
    `<dt>${label}</dt><dd>${['inn','kpp'].includes(k)?`<code>${esc(p[k])}</code>`:esc(p[k])}</dd>`).join('')}</dl>`
}
function disclosure(id,label,content){
  const open=expanded.has(id)
  return `<button data-toggle="${id}" aria-expanded="${open}" aria-controls="${id}">${label} ${icon('down')}</button>
    <div class="fold" id="${id}" ${open?'':'inert'}><div>${content}</div></div>`
}
function download(primary=false){
  return `<div class="pdf"><button class="btn ${primary?'dark':''}" data-pdf ${fetching?'disabled':''}>${icon('download')} ${fetching?'Готовим PDF':'Скачать счёт в PDF'}</button><small>${warn}${state.stage>1?'<br>Снимок на этапе подбора':''}</small><span role="status"></span></div>`
}
function tabs(labels,selected,group,label,target){
  return `<div class="strip" role="tablist" id="${group}" aria-label="${label}">${Object.entries(labels).map(([k,text])=>
    `<button role="tab" id="${group}-${k}" data-key="${k}" aria-selected="${k==selected}" aria-controls="${target}" tabindex="${k==selected?0:-1}">${text}</button>`).join('')}<i></i></div>`
}
const picker=(id,label,options,selected)=>`<label class="picker">${id==='sort'?icon('sort'):''}<select id="${id}" aria-label="${label}">${Object.entries(options).map(([k,v])=>`<option value="${k}" ${selected==k?'selected':''}>${v}</option>`).join('')}</select>${icon('down')}</label>`
function drawing(){
  return $('#assembly').innerHTML
}
function progress(){
  const s=state.stage
  const nodes=steps.map((label,i)=>`<li class="${i<s?'done':i===s?'now':''}" ${i===s?'aria-current="step"':''}><b>${i<s?icon('check'):''}</b><span>${i<s?'<span class="sr">Завершено </span>':''}${label}</span></li>`).join('')
  const pending=m.rows.find(x=>x.status!=='matched')
  const product=pending?`${esc(pending.clientName)}, ${pending.quantity} ${esc(pending.unit)}`:''
  return `<section class="panel process">
    <div class="process-top">
      <div class="phase">
        <div class="phase-index">Обработка заявки &nbsp; / &nbsp; 0${s+1} из 04</div>
        <h2>${['Заявка принята','Подбираем товары','Счёт готов','Заказ в отгрузке'][s]}</h2>
        <p class="finding">${[
          'Проверяем список товаров. Далее уточним наличие и цены у поставщиков.',
          'Уточняем цену и срок отгрузки последней позиции. От вас пока ничего не требуется.',
          'Согласованы 9 позиций. Проверьте состав и реквизиты. После оплаты начнём отгрузку.',
          'Оплата получена. Готовим 9 позиций к отправке. Ожидайте уведомления.'
        ][s]}</p>
      </div>
      ${drawing()}
    </div>
    <ol class="track">${nodes}</ol>
    ${!m.all?'В заявке пока нет позиций':`<div class="meter"><div>Подобрано <span class="value" id="ratio">${m.n} из ${m.all}</span></div>
    <div class="segments" role="img" aria-label="Подобрано ${m.n} из ${m.all}, ${s<2?'в подборе':'исключено'} ${m.all-m.n}">${m.rows.map(x=>`<i class="${x.status}"></i>`).join('')}</div></div>
    <div class="reason">${!s?'<button data-jump="all">Проверить список товаров '+icon('arrow')+'</button>':!pending?'Все позиции подобраны':s===1?`<button data-jump="pending">В подборе · ${product} ${icon('arrow')}</button>`:`Не вошло в заказ: ${product}`}</div>`}
  </section>`
}
const badge=()=>`<span class="badge ${state.stage===3?'paid':''}">${m.payment}</span>`
function payment(){
  const s=state.stage
  if(!m.all)return '<section class="panel payment"><h2>Оплата</h2><div>Нет счёта</div><span class="value">'+money(0)+'</span></section>'
  if(!Number.isSafeInteger(m.total))return '<section class="panel"><h2>Оплата</h2>'+failure('сумму')+'</section>'
  return `<section class="panel payment"><div class="line"><h2>Оплата</h2>${badge()}</div>
    <div class="line amount"><span>${s<2?'Предварительная сумма':'Сумма счёта'}</span><span class="value" id="sum">${s?money(m.total):'Уточняется'}</span></div>
    <p id="explanation">${!s?'Рассчитаем после подбора товаров':s===1?`Сумма рассчитана за ${count(m.n)}. После подбора тройника она может измениться.`:`За ${m.n} согласованных позиций без тройника`}</p>
    ${m.invoice?download(true):s?'Счёт ещё не выставлен':''}</section>`
}
function parties(){
  return `<section class="parties">${disclosure('parties',`${icon('org')}<strong>Покупатель и плательщик</strong><span>${name()}</span><span class="push">Реквизиты</span>`,
  `<div class="pair">${['Покупатель','Плательщик'].map(role=>`<div><strong>${role}: ${name()}</strong>${details()}</div>`).join('')}</div>`)}</section>`
}
function documents(){
  return `<div class="overview docs ${m.invoice?'has-invoice':''}"><section class="panel">${m.invoice?`<div class="line"><h2>Счёт по заявке №${number()}</h2>${badge()}</div>
    <code>${esc(m.invoice.number)}</code><div class="line"><span>${count(m.n)}</span><span class="value">${money(m.total)}</span></div>${download(true)}`:'<h2>Счёт ещё не выставлен</h2>'}
    </section><section class="panel"><h2>Плательщик</h2><p>${name()}</p>${disclosure('payer','Реквизиты',details())}</section></div>`
}

function row(x){
  const offer=x.status==='matched'?`${esc(x.supplierName)}<code>${esc(x.supplierSku)}</code>`:
    `<span class="${x.status==='pending'?'waiting':''}">${x.status==='pending'?'В подборе':'Не вошло в заказ'}</span>`
  return `<tr id="item-${x.id}" tabindex="-1">
    <td>${x.id}</td><td><span class="compact mobile-id">№${x.id} · </span>${esc(x.clientName)}<div class="tablet">Предложение: ${offer}</div></td>
    <td>${x.status==='matched'?'<span class="compact">Предложение: </span>':''}${offer}</td><td>${x.quantity} <span>${esc(x.unit)}</span></td>
    <td><span class="compact">Цена </span>${money(x.unitPriceKopecks)}</td>
    <td>${money(x.lineTotalKopecks)}<small class="tablet">Цена ${money(x.unitPriceKopecks)}</small></td>
    <td><span class="compact">Отгрузка после оплаты: </span>${esc(x.eta)}</td></tr>`
}
// Сохраняем экранные координаты, включая незавершённый переход.
function positions(){
  return new Map([...document.querySelectorAll('tbody tr,.strip i,.segments i,#sum,#ratio,.finding,.track:not(.vertical,.mini) li b,.badge')].map((el,i)=>
    [el.id||el.parentElement.id+'_'+i,{rect:el.getBoundingClientRect(),css:getComputedStyle(el).backgroundColor,text:el.textContent}]))
}
function animate(old){
  document.querySelectorAll('.strip').forEach(strip=>{
    const active=strip.querySelector('[aria-selected=true]')
    const line=strip.querySelector('i')
    line.style.width=active.offsetWidth+'px'
    line.style.left=active.offsetLeft+'px'
  })
  if(!old||reduced.matches)return
  document.querySelectorAll('tbody tr,.strip i,.segments i,#sum,#ratio,.finding,.track:not(.vertical,.mini) li b,.badge').forEach((el,i)=>{
    const prev=old.get(el.id||el.parentElement.id+'_'+i)
    if(!prev)return
    const rect=el.getBoundingClientRect()
    if(el.matches('tr')&&rect.y!==prev.rect.y)move(el,[{transform:`translateY(${prev.rect.y-rect.y}px)`},{transform:'none'}])
    else if(el.matches('.strip i'))move(el,[{left:prev.rect.x-rect.x+el.offsetLeft+'px',width:prev.rect.width+'px'},{}])
    else if(el.matches('.segments i,li b')) {
      if(prev.css!==getComputedStyle(el).backgroundColor)move(el,[{backgroundColor:prev.css},{}])
    } else if(el.textContent!==prev.text)move(el,[{opacity:.45}, {opacity:1}])
  })
}
function products(){
  const {counts,list}=selection(m.rows,state)
  const categories={all:'Все',matched:'Подобраны',...(state.stage<2?{pending:'В подборе'}:{excluded:'Исключены'})}
  for(const key in categories)categories[key]+=` <span>${counts[key]}</span>`
  const options={}
  for(const [key,label] of Object.entries(sortNames)){
    options[key+':1']=label+' ↑'
    options[key+':-1']=label+' ↓'
  }
  const sort=(key,label)=>`<th ${key===state.key?`aria-sort="${state.direction===1?'ascending':'descending'}"`:''}><button data-sort="${key}" aria-label="${sortNames[key]}">${label}${key===state.key?(state.direction===1?' ↑':' ↓'):''}</button></th>`
  const empty=!m.all?'В заявке пока нет товаров':state.query?'По вашему запросу ничего не найдено':state.category==='pending'?'В подборе нет позиций':'Нет позиций в этой категории'
  $('#products').innerHTML=`<div class="line"><h2>Позиции заявки</h2></div>
  ${tabs(categories,state.category,'categories','Категории товаров','results')}
  <div id="results" role="tabpanel" aria-labelledby="categories-${state.category}">
  <div class="toolbar">${state.query&&mobile.matches?'<button id="find" aria-label="Изменить поиск">'+icon("search")+'</button>':""}${state.query||state.category!=='all'?`<button id="reset" aria-label="Показать все позиции">${icon('close')} <span>Показать все позиции</span></button>`:`<button id="lookup" aria-label="Найти товар или артикул">${icon('search')}<span>Найти товар или артикул</span></button>`}
  <span>${count(list.length)}</span>${picker('sort','Сортировка',options,state.key+':'+state.direction)}</div>
  <table aria-label="Сверка позиций"><colgroup>${[40,260,318,92,116,132,196].map(w=>`<col style="width:${100*w/1154}%">`).join('')}</colgroup>
  <thead><tr>${sort('id','№')}<th>Ваша заявка</th><th>Предложение поставщика</th><th>Кол-во</th><th>Цена</th>${sort('lineTotalKopecks','Сумма')}${sort('eta','Отгрузка после оплаты')}</tr></thead>
  <tbody>${list.map(row).join('')}</tbody></table>
  ${list.length?'':`<p class="blank">${empty}</p>`}</div>`
  $('#live').textContent=count(list.length)
}
function render(old){
  if(!Array.isArray(order.items)){placeholder(true);return}
  m=model(order,state.stage)
  const sample='<small class="sample">Учебные данные</small>'
  const title=$('#title')
  title.replaceChildren()
  if(!mobile.matches)title.append(heading)
  title.insertAdjacentHTML('beforeend',docs?`<a href="${request()}">${icon('back')}К заявке №${number()}</a>`:
    `<div class="scenario"><label for="scenario">Демо</label>
      ${picker('scenario','Сценарий заявки',scenarios,state.stage)}</div>`)
  $('#content').innerHTML=docs?sample+documents():`
    <div id="summary" aria-label="Сводка по заявке"><div class="overview">${progress()}${payment()}</div>
    ${parties()}<section id="products"></section></div>`
  if(!docs)products()
  animate(old)
  entrance(old)
  $('#live').textContent=docs?'Документы':m.result
}
function refresh(focus){
  if(!m||docs||!$('#products'))return
  const old=positions()
  products()
  animate(old)
  if(focus?.startsWith('#categories'))showRows()
  if(focus)$(focus)?.focus({preventScroll:true})
}
function scenario(stage,focus){
  if(stage===state.stage)return
  const old=positions()
  state.stage=stage
  if(state.category==='excluded'&&stage<2||state.category==='pending'&&stage>=2||!stage&&state.category==='matched')state.category='all'
  render(old)
  $(focus).focus({preventScroll:true})
}
function failure(label){
  return `<div class="failure">Не удалось загрузить ${label}. <button data-retry>Повторить</button></div>`
}
function placeholder(error){
  $('#content').innerHTML=`<small>Учебные данные</small><div class="overview">${(docs?['Документы','Плательщик']:titles).map((title,i)=>
   `<section class="panel"><h2>${title}</h2>${error?failure((docs?['счёт','реквизиты']:['этапы обработки','сумму','реквизиты','позиции'])[i]):'<div class="skeleton"></div>'.repeat(i===3?10:i===2?1:4)}</section>`).join('')}</div>`
}
$('#canvas').insertAdjacentHTML('beforeend','<div id="content"></div>')
let failed=false
async function load(){
  failed=false
  if(!order){shell();placeholder(false);$('#content').insertAdjacentHTML('afterbegin','<div class="skeleton" role="status" aria-label="Загрузка заявки"></div>')}
  try{
    const r=localOrder ? null : await fetch('./order.json',{cache:'no-cache'})
    if(r&&!r.ok&&r.status!==404)throw Error()
    const data=localOrder ?? (r.status===404||r.status===204?null:await r.json())
    if(r?.status===204||!data?.number){
      $('#content').innerHTML='<small>Учебные данные</small><p>Заявка не найдена</p>'
      return
    }
    if(!Array.isArray(data.items)){
      if(data.payer){
        order=data
        shell()
        placeholder(true)
        if(!docs)$('#content').insertAdjacentHTML('afterbegin',parties())
        return
      }
      throw Error()
    }
    if(data.items.length===10)verify(data)
    order=data
    shell()
    render()
    document.fonts.ready.then(()=>animate())
  }catch(error){
    console.error(error)
    failed=true
    if(!order){placeholder(true);$('#content').insertAdjacentHTML('afterbegin',failure('заявку'))}
    else notify('Не удалось загрузить заявку')
  }
}
let fromSearch=false
history.scrollRestoration='manual'
window.onhashchange=()=>{
  if(!docs)scroll=main.scrollTop
  docs=location.hash==='#/documents'
  drawer.close()
  shell()
  if(order)render()
  else placeholder(failed)
  main.scrollTop=docs?0:scroll
  $('h1').focus({preventScroll:true})
  if(fromSearch){
    fromSearch=false
    if(!mobile.matches)input.focus()
    $('#products')?.scrollIntoView()
  }
}
function search(){
  state.query=input.value
  $('#clear').hidden=!state.query
  $('kbd').hidden=!!state.query
  if(docs&&!drawer.open){
    fromSearch=true
    state.category='all'
    location.hash=request()
  }else refresh()
}
input.oninput=search
reduced.onchange=()=>{if(reduced.matches)document.getAnimations().forEach(a=>a.cancel())}
$('#search').onsubmit=e=>{
  e.preventDefault()
  drawer.close()
  search()
  $('#products')?.scrollIntoView()
}
function openMenu(find=false){
  if(!drawer.open){
    drawer.showModal()
    $('#menu').setAttribute('aria-expanded',true)

  }
  if(find)input.focus()
}
drawer.onclose=()=>{
  $('#menu').setAttribute('aria-expanded',false)
  if(expanded.has('org'))toggle('org')
  if(!docs&&mobile.matches&&state.query&&input===document.activeElement)$('#products')?.scrollIntoView()
}
function toggle(id){
  const btn=$('[data-toggle="'+id+'"]'), box=$('#'+id)
  const open=!expanded.has(id)
  if(open)expanded.add(id)
  else expanded.delete(id)
  btn.setAttribute('aria-expanded',open)
  if(id==='org')box.hidden=!open
  else box.inert=!open
}
async function pdf(button){
  if(fetching||!m.invoice)return
  fetching=true
  const area=button.parentElement, feedback=area.querySelector('[role=status]')
  feedback.textContent=''
  button.disabled=true
  button.innerHTML=icon('download')+' Готовим PDF'
  try{
    // Local file links may open the PDF viewer instead of starting a download.
    let blob
    if(localOrder){
      const bytes=Uint8Array.from(atob(localPdf),ch=>ch.charCodeAt(0))
      blob=new Blob([bytes],{type:'application/pdf'})
    }else{
      const r=await fetch('./invoice-demo.pdf')
      if(!r.ok)throw Error()
      blob=await r.blob()
    }
    if(await blob.slice(0,5).text()!=='%PDF-'||!(await blob.slice(-1024).text()).includes('%%EOF'))throw Error()
    if(!m.invoice)return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='invoice-demo.pdf'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    notify('Скачивание началось')
  }catch{
    feedback.textContent='Не удалось скачать счёт'
  }finally{
    fetching=false
    const current=$('[data-pdf]')
    if(current){
      current.disabled=false
      current.innerHTML=icon('download')+(feedback.textContent?' Повторить':' Скачать счёт в PDF')
      move(current,[{opacity:.6},{opacity:1}])
    }
  }
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button,a')
  if(expanded.has('org')&&!e.target.closest('#account'))toggle('org')
  if(!b)return
  const d=b.dataset
  if(b.href)drawer.close()
  if(d.toggle)toggle(d.toggle)
  if(b.id==='menu')openMenu()
  if(b.id==='close')drawer.close()
  if(b.id==='find'||b.id==='lookup')mobile.matches?openMenu(true):input.focus()
  if('retry' in d)load()
  if('pdf' in d)pdf(b)
  if(b.id==='copy'){
    try{await navigator.clipboard.writeText(String(number()));notify('Номер скопирован')}
    catch{window.getSelection().selectAllChildren($('#number'));notify('Не удалось скопировать номер')}
  }
  if(d.key!=null){
    state.category=d.key;refresh('#'+b.id)
  }
  if(d.sort){
    state.direction=state.key===d.sort?-state.direction:1
    state.key=d.sort
    refresh('[data-sort="'+d.sort+'"]')
  }
  if(b.id==='clear'||b.id==='reset'||d.jump){
    if(b.id!=='clear')state.category=d.jump||'all'
    input.value=''
    search()
    if(d.jump){
      $('#products').scrollIntoView({behavior:reduced.matches?'instant':'smooth'})
      showRows()
      $('tbody tr')?.focus({preventScroll:true})
    }else if(b.id==='clear')input.focus()
    else $('#categories-all').focus()
  }
})
document.onchange=e=>{
  if(e.target.id==='scenario')scenario(+e.target.value,'#scenario')
  if(e.target.id==='sort'){
    const [key,dir]=e.target.value.split(':')
    state.key=key
    state.direction=+dir
    refresh('#sort')
  }
}
document.onkeydown=e=>{
  if(e.key==='Escape'){
    const id=expanded.has('org')?'org':drawer.open?null:[...expanded].reverse().find(k=>$('#'+k))
    if(id){e.preventDefault();toggle(id);$('[data-toggle="'+id+'"]').focus()}
  }
  if(e.key==='/'&&e.target!==input){e.preventDefault();mobile.matches?openMenu(true):input.focus()}
  const group=e.target.closest('[role=tablist]')
  if(!group)return
  const tabs=[...group.querySelectorAll('button')],i=tabs.indexOf(e.target),n=tabs.length
  const next={Home:0,End:n-1,ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n}[e.key]
  if(next!=null){e.preventDefault();tabs[next].click()}
}
window.addEventListener('resize',()=>requestAnimationFrame(()=>animate()))
load()

// Short entry sequences. No replay while typing or scrolling.
function arrive(node,delay,duration,from){
  if(!node||reduced.matches)return
  node.animate([from,{opacity:1,transform:'none'}],{
    id:'enter',duration,delay,fill:'backwards',easing:'cubic-bezier(.17,.76,.21,1)'
  })
}
function showRows(delay=0){
  ;[...document.querySelectorAll('tbody tr')].slice(0,6).forEach((row,i)=>
    arrive(row,delay+36*i,350,{opacity:0,transform:'translateY(9px)'}))
}
function entrance(previous){
  if(reduced.matches)return
  if(!previous){
    arrive($('#title'),0,360,{opacity:0,transform:'translateY(-9px)'})
    arrive($('.process'),0,490,{opacity:.3,transform:'translateY(14px)'})
    arrive($('.payment'),80,470,{opacity:0,transform:'translateY(14px)'})
    arrive($('.parties'),140,390,{opacity:0,transform:'translateY(8px)'})
    document.querySelectorAll('.docs .panel').forEach((p,i)=>arrive(p,i*90,450,{opacity:0,transform:'translateX(16px)'}))
    showRows(220)
  }
  arrive($('.phase h2'),65,490,{opacity:0,transform:'translateY(14px)'})
  arrive($('.finding'),125,430,{opacity:0,transform:'translateY(10px)'})
  document.querySelectorAll('.segments i').forEach((el,i)=>el.style.animationDelay=(120+i*48)+'ms')
}
