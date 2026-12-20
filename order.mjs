/** Independent views of the same request. A quote covers matched lines only. */
export const steps = ['Получена','Подбор','Предложение','Согласовано']
export const scenarios = {
  received: {label:'Заявка получена',step:0,count:0,payment:'none',
    title:'Получили заявку',lead:'Проверим список и начнём подбор. Пока от вас ничего не требуется.'},
  picking: {label:'Подбор товаров',step:1,count:3,payment:'none',
    title:'Подбираем товары',lead:'Уточняем цены и сроки у поставщиков. Когда подготовим предложение, вы сможете проверить его и скачать счёт.'},
  quote: {label:'Частичное предложение',step:2,payment:'unpaid'},
  approved: {label:'Согласовано, ждём оплату',step:3,payment:'unpaid',
    lead:'Ждём оплату за согласованные товары.'},
  paid: {label:'Оплата получена',step:3,payment:'paid',
    lead:'Оплата получена. Готовим согласованные товары к отгрузке.'}
}
const rub=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2})
export const money=kopecks=>kopecks==null?'—':rub.format(kopecks/100)
const plural = new Intl.PluralRules('ru')
export const positions = n => n+' '+({one:'позиция',few:'позиции',many:'позиций'}[plural.select(n)]??'позиции')
export const paymentLabels={unpaid:'Не оплачен',none:'Не выставлен',paid:'Оплачен'}
export function validate(order){
  if(order.currency!=='RUB'||!['unpaid','paid'].includes(order.paymentStatus)||!Number.isSafeInteger(order.totalKopecks))throw Error('Проверьте валюту, оплату и сумму счёта')
  const priced=order.items.filter(p=>p.status==='matched')
  if(order.totalCount!==order.items.length||priced.length!==order.processedCount||new Set(order.items.map(p=>p.id)).size!==order.totalCount) throw Error('Несогласованное число позиций')
  for(const p of order.items){
    if(!Number.isSafeInteger(p.id)||!Number.isSafeInteger(p.quantity)||p.quantity<1||!p.unit||!p.clientName)throw Error('Проверьте номер, количество и единицы')
    if(p.status==='matched'){
      if(!p.supplierName||!Number.isSafeInteger(p.unitPriceKopecks)||!Number.isSafeInteger(p.lineTotalKopecks)||p.unitPriceKopecks<0||p.unitPriceKopecks*p.quantity!==p.lineTotalKopecks) throw Error('Проверьте строку '+p.id)
    } else if(p.status!=='pending'||p.lineTotalKopecks!==null||p.unitPriceKopecks!==null)throw Error('Ошибка статуса '+p.id)
  }
  if(priced.reduce((s,x)=>s+x.lineTotalKopecks,0)!==order.totalKopecks) throw Error('Проверьте итог счёта')
  return order
}
export function view(order,key='quote'){
  const state=scenarios[key]
  let left=state.count??order.processedCount
  const rows=order.items.map(p=>{
    if(p.status==='matched'&&left>0){left--;return {...p}}
    return {...p,status:'pending',supplierName:null,supplierSku:null,shippingEta:null,unitPriceKopecks:null,lineTotalKopecks:null}
  })
  const priced=rows.filter(x=>x.status==='matched')
  const total=priced.reduce((sum,x)=>sum+x.lineTotalKopecks,0)
  const invoice=state.payment!=='none'&&total===order.totalKopecks&&priced.length===order.processedCount
  const pending=rows.filter(p=>p.status==='pending')
  const result={...state,rows,total,invoice,count:priced.length,pending:pending.length}
  if(invoice){
    const rest=pending.length===1
      ? pending[0].clientName+' ('+pending[0].quantity+' '+pending[0].unit+') ещё в подборе.'
      : pending.length?'В подборе ещё '+positions(pending.length)+'.':''
    result.title=key==='quote'?'Подобрано '+priced.length+' из '+positions(rows.length):'Согласовано '+positions(priced.length)
    result.lead=[state.lead??'Сверьте товары и цены со своей заявкой.',rest].filter(Boolean).join(' ')
    if(key==='quote')result.payment=order.paymentStatus
  }
  return result
}

// Срок из заявки — интервал до отгрузки, не дата доставки и не номер партии.
export function shippingGroups(rows){
  const groups=new Map()
  for(const row of rows){
    const waiting=row.status==='pending'
    const eta=waiting?'':(row.shippingEta||'').trim().replace(/(\d)\s*-\s*(\d)/g,'$1–$2')
    const key=waiting?'pending':'eta:'+eta
    if(!groups.has(key))groups.set(key,{
      key,waiting,eta,
      title:waiting?'В подборе':eta.replace(/ после оплаты$/,'')||'Срок уточняется',
      rows:[],amount:waiting?null:0
    })
    const group=groups.get(key)
    group.rows.push(row)
    if(!waiting)group.amount+=row.lineTotalKopecks
  }
  return [...groups.values()].sort((a,b)=>Number(a.waiting)-Number(b.waiting)||a.eta.localeCompare(b.eta,'ru',{numeric:true}))
}

export function purchaseSummary(data,model){
  if(!model.invoice)throw Error('Счёт ещё не выставлен')
  const text=[
    'Заявка №'+data.number+' · '+data.payer.name,
    'Счёт №'+data.invoice.number+' · '+paymentLabels[model.payment].toLowerCase()+'.',
    'В счёте '+model.count+' из '+positions(model.rows.length)+' на '+money(model.total)+'.','', 'Отгрузка после оплаты'
  ]
  for(const group of shippingGroups(model.rows)){
    if(group.waiting){
      text.push('','В подборе, вне счёта')
      for(const row of group.rows)text.push(row.clientName+' — '+row.quantity+' '+row.unit)
      text.push('Цена и срок пока неизвестны.')
    }else{
      text.push(group.title+' · '+positions(group.rows.length)+' · '+money(group.amount))
    }
  }
  return [...text,'','Учебные данные. Не для оплаты.'].join('\n')
}

// Excel с русскими региональными настройками. Текст поставщика не должен стать формулой.
export function purchaseCSV(model){
  if(!model.invoice)throw Error('Счёт ещё не выставлен')
  const value=v=>v==null?'':(v/100).toFixed(2).replace('.',',')
  const cell=v=>{
    let s=String(v??'')
    if(/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s
    return '"'+s.replaceAll('"','""')+'"'
  }
  const rows=[['№','В заявке','Предложение поставщика','Артикул','Количество','Ед.','Цена, ₽','Сумма, ₽','Отгрузка','Статус']]
  for(const p of model.rows)rows.push([p.id,p.clientName,p.supplierName,p.supplierSku,p.quantity,p.unit,
    value(p.unitPriceKopecks),value(p.lineTotalKopecks),p.shippingEta,p.status==='matched'?'В счёте':'В подборе, вне счёта'])
  return '\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n'
}
export function findRows(rows,filter,query){
  const normalize=v=>v.toLocaleLowerCase('ru').replace(/[\s.,×хx/°-]/gu,'')
  const needle=normalize(query)
  return rows.filter(x=>(filter==='all'||x.status===filter)&&[x.clientName,x.supplierName,x.supplierSku].some(value=>value&&normalize(value).includes(needle)))
}
