import {steps,scenarios,money,validate,view,findRows,positions,shippingGroups,purchaseSummary,purchaseCSV,paymentLabels} from './order.mjs'
import {icon,productArt} from './draw.mjs'
const $=s=>document.querySelector(s)
const html=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const input=$('#query'),select=$('#state'),dialog=$('#detail')
const filters={all:'Все',matched:'Подобрано',pending:'В подборе'}
let data,model,filter='all',timeout
let groups=[],selectedGroup=null
document.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=icon(x.dataset.icon))
for(const [key,v] of Object.entries(scenarios))select.add(new Option(v.label,key))
select.value='quote'

function flash(text){
 $('#status').textContent=text
 clearTimeout(timeout);timeout=setTimeout(()=>$('#status').textContent='',2600)
}
function show(title,content){
 dialog.classList.remove('note')
 $('#drawerTitle').textContent=title
 $('#body').innerHTML=content
 dialog.showModal()
}
function info(pairs){
 return '<dl>'+pairs.map(([key,v])=>`<div><dt>${key}</dt><dd>${html(v)}</dd></div>`).join('')+'</dl>'
}
function client(){
 const p=data.payer
 show('Реквизиты плательщика',`<h3>${html(p.name)}</h3>${info([['ИНН',p.inn],['КПП',p.kpp],['Адрес',p.address],['Почта',p.email]])}<p class="muted">${html(p.note)}</p>`)
}
function timeline(){
 return steps.map((name,i)=>`<li class="${i<model.step?'past':i===model.step?'now':''}" ${i===model.step?'aria-current="step"':''}><span>${i<model.step?icon('ok'):i+1}</span>${name}</li>`).join('')
}
function summary(){
 const pending=model.rows.find(p=>p.status==='pending')
 const copy=html(model.lead)
 const description=model.pending===1?copy.replace(' '+html(pending.clientName),()=>'<br><button id="findMissing" class="underline">'+html(pending.clientName)+'</button>'):copy
 const pay=paymentLabels[model.payment]
 const count=model.count, issued=model.invoice
 const total= count?money(model.total):'Уточняем цены'
 $('#summary').innerHTML=`<div class="process">
   <div class="sub"><span class="live"></span>Обработка заявки</div>
   <h2 id="progressTitle">${model.title}</h2><p>${description}</p>
   <ol aria-label="Этапы заявки">${timeline()}</ol>
   <button class="requisites" id="buyer">${icon('building')}<span>${html(data.payer.name)}</span><span class="underline">Реквизиты</span>${icon('right')}</button>
  </div>
  <aside class="invoice">
   <div class="sub">Счёт <span class="badge ${model.payment}">${pay}</span></div>
   <strong class="sum">${total}</strong>
   <p>${issued?(model.pending?'В счёте только подобранные товары. Стоимость всей заявки уточним после подбора остальных.':'Все позиции включены в счёт.'):count?'Предварительная сумма за подобранные товары.':'Сумма появится после подбора.'}</p>
   ${issued?`<a class="download" download="invoice-demo.pdf" href="./data/invoice-demo.pdf">${icon('download')}Скачать счёт <span>PDF</span></a><div class="docmeta">${model.payment==='paid'?'Исходный PDF · ':''}№ ${html(data.invoice.number)} · Не для оплаты</div>`:
     `<div class="hold">${icon('clock')}Счёт появится вместе с предложением</div>`}
  </aside>`
 $('#buyer').onclick=client
 const locate=$('#findMissing')
 if(locate)locate.onclick=()=>{
  input.value='';updateFilter('pending')
  $('#filters [aria-pressed=true]').focus({preventScroll:true})
  $('.goods').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
}

function dispatch(){
 const panel=$('#dispatch')
 groups=model.invoice?shippingGroups(model.rows):[]
 panel.hidden=!groups.length
 panel.innerHTML=''
 if(panel.hidden)return
 panel.innerHTML=`<div class="dispatchLabel"><span class="vehicle">${icon('truck')}</span>
   <div><h3>Отгрузка</h3><small>После оплаты</small></div></div>
   <div class="dates" role="group" aria-label="Показать товары по сроку отгрузки">${groups.map((g,i)=>
     `<button data-group="${i}" class="eta${g.waiting?' wait':''}" aria-pressed="false" aria-controls="list">
       <span class="etaTitle">${html(g.title)}</span>
       <span class="etaSub">${positions(g.rows.length)} · ${g.waiting?'Без цены':money(g.amount)}</span>
       ${icon('right')}
     </button>`).join('')}</div>
   <button id="brief" aria-haspopup="dialog">${icon('doc')}<span>Сводка для коллег</span></button>`
 $('#brief').onclick=showBrief
 for(const b of panel.querySelectorAll('[data-group]'))b.onclick=()=>{
   const group=groups[Number(b.dataset.group)]
   const reset=group===selectedGroup
   input.value=''
   updateFilter(reset?'all':group.waiting?'pending':'matched',reset?null:group)
   const area=$('.goods')
   if(area.getBoundingClientRect().top>innerHeight*.32)
     area.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
}

function showBrief(){
 const summaryText=purchaseSummary(data,model)
 show('Сводка для коллег',`<p class="muted">Вся заявка, независимо от поиска и фильтров.</p>
  <div class="noteText" tabindex="0">${summaryText.split('\n\n').map((section,i)=>section.split('\n').map((line,j)=>j===0&&i<3?'<strong>'+html(line)+'</strong>':html(line)).join('\n')).join('\n\n')}</div>
  <div class="noteActions">
    <button id="copyNote">${icon('copy')}Скопировать текст</button>
    <button id="exportRows">${icon('download')}Скачать CSV</button>
  </div>
  <p id="noteStatus" class="muted" role="status">В CSV — все позиции для сверки в Excel.</p>`)
 dialog.classList.add('note')
 $('#copyNote').onclick=async()=>{
   const status=$('#noteStatus')
   try{
     await navigator.clipboard.writeText(summaryText)
     status.textContent='Сводка скопирована. Её можно вставить в письмо или чат.'
   }catch{
     if(!dialog.open||!status.isConnected)return
     const range=document.createRange()
     range.selectNodeContents($('.noteText'))
     const selection=window.getSelection()
     selection.removeAllRanges();selection.addRange(range)
     status.textContent='Текст выделен. Скопируйте его вручную.'
   }
 }
 $('#exportRows').onclick=()=>{
   const file=new Blob([purchaseCSV(model)],{type:'text/csv;charset=utf-8'})
   const link=document.createElement('a')
   link.download='Заявка-'+data.number+'-сверка.csv'
   link.href=URL.createObjectURL(file)
   document.body.append(link);link.click();link.remove()
   setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
}
function drawFilters(){
 const counts={all:model.rows.length,matched:model.count,pending:model.pending}
 $('#filters').innerHTML=Object.keys(filters).map(k=>`<button data-filter="${k}" aria-pressed="${k===filter}">${filters[k]} <span>${counts[k]}</span></button>`).join('')
}
function shipping(p){
 return p.shippingEta?html(p.shippingEta).replace(/(\d)-(\d)/,'$1–$2').replace(' после оплаты','<small>после оплаты</small>'):'Срок уточняется'
}
function line(p){
 const ready=p.status==='matched',waiting=model.step?'В подборе':'В очереди'
 return `<tr class="${ready?'matched':'pending'}">
 <th scope="row"><div class="part">${productArt(p.id)}<div><div class="sup">${html(p.supplierName??p.clientName)}</div>
 ${ready?`<div class="original">В заявке · ${html(p.clientName)}</div><small class="sku">${html(p.supplierSku)}</small>`:`<span class="waiting">${icon('clock')}${waiting}</span>`}
 </div></div></th>
 <td data-label="Количество">${p.quantity}&nbsp;${html(p.unit)}</td>
 <td data-label="Цена за шт.">${ready?money(p.unitPriceKopecks):'Уточняется'}</td>
 <td data-label="Сумма" class="amount">${ready?money(p.lineTotalKopecks):'Не учтено'}</td>
 <td class="ship" data-label="Отгрузка">${shipping(p)}</td></tr>`
}
function drawRows(){
 const found=findRows(selectedGroup?.rows??model.rows,filter,input.value)
 $('#resultCount').textContent='Показано '+positions(found.length)+(selectedGroup?' · '+selectedGroup.title:'')
 if(!found.length){
  $('#list').innerHTML='<div class="empty"><h3>Позиции не найдены</h3><p>Измените запрос или вернитесь ко всему списку.</p><button class="underline" id="clear">Сбросить фильтры</button></div>'
  $('#clear').onclick=()=>{input.value='';updateFilter('all');input.focus()}
  return
 }
 const priced=found.filter(it=>it.status==='matched')
 const subtotal=priced.reduce((s,p)=>s+p.lineTotalKopecks,0)
 const whole=found.length===data.items.length
 const selection=selectedGroup?`<div class="scope"><span>${html(selectedGroup.eta||selectedGroup.title)} · ${positions(found.length)}</span><button id="resetGroup">Сбросить ${icon('close')}</button></div>`:''
 $('#list').innerHTML=`${selection}<table><caption class="sr">Предложение и исходные позиции заявки</caption>
 <thead><tr><th scope="col">Предложение поставщика</th><th scope="col">Кол-во</th><th scope="col">Цена за шт.</th><th scope="col">Сумма</th><th scope="col">Отгрузка</th></tr></thead>
 <tbody>${found.map(line).join('')}</tbody></table>
 <div class="subtotal"><span>${whole?'Итого по заявке':'В выборке'} · с ценой ${priced.length} из ${found.length}</span><strong>${priced.length?money(subtotal):'Ждём цены'}</strong></div>`
 if(selectedGroup)$('#resetGroup').onclick=()=>{input.value='';updateFilter('all');$('#filters [data-filter=all]').focus({preventScroll:true})}
}
function updateFilter(next,group=null){
 filter=next
 selectedGroup=group
 for(const b of $('#filters').children)b.setAttribute('aria-pressed',!group&&b.dataset.filter===filter)
 for(const b of document.querySelectorAll('#dispatch [data-group]'))b.setAttribute('aria-pressed',group===groups[Number(b.dataset.group)])
 drawRows()
}
function render(){
 model=view(data,select.value);input.value='';filter='all';selectedGroup=null
 summary();dispatch();drawFilters();drawRows()
}
function init(order){
 data=validate(order)
 document.title=$('#title').textContent='Заявка №'+data.number
 $('.org').textContent=data.payer.name
 $('#client').disabled=false;$('#client').onclick=client;$('#client').setAttribute('aria-label','Реквизиты '+data.payer.name)
 $('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(data.number);flash('Номер заявки скопирован')}
  catch{show('Номер заявки',`<p>Скопируйте номер вручную</p><strong>${html(data.number)}</strong>`)}
 }
 $('#close').onclick=()=>dialog.close()
 dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}}
 $('#filters').onclick=e=>{const b=e.target.closest('[data-filter]');if(b)updateFilter(b.dataset.filter)}
 input.oninput=drawRows;select.onchange=render
 $('#restore').onclick=()=>{select.value='quote';render();window.scrollTo({top:0});flash('Показана исходная заявка')}
 render()
}
fetch('./data/order.json').then(r=>{if(!r.ok)throw Error('Нет данных');return r.json()}).then(init).catch(()=>{
 $('.goods').hidden=true;select.disabled=true;$('#copy').hidden=true;$('#restore').hidden=true;
 $('#summary').innerHTML='<div role="alert" class="loading">Не удалось загрузить заявку. <button class="underline" id="retry">Обновить страницу</button></div>'
 $('#retry').onclick=()=>location.reload()
})

