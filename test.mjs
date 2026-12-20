import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validate,money,view,findRows,shippingGroups,purchaseSummary,purchaseCSV,positions} from './order.mjs'
const data=JSON.parse(readFileSync(new URL('./data/order.json',import.meta.url)))
test('Исходная заявка и итог по девяти строкам',()=>{
 const v=view(validate(data))
 assert.equal(data.number,'853933')
 assert.equal(v.rows.length,10);assert.equal(v.pending,1);assert.equal(v.count,9)
 assert.equal(v.total,13178600);assert.equal(v.payment,data.paymentStatus)
 assert.equal(money(v.total).replace(/\s/g,''),'131786₽')
 assert.equal(v.rows[9].lineTotalKopecks,null);assert.equal(money(null),'—')
})
test('Проверка отлавливает несовпадение суммы, пропавшую позицию и ложный ноль',()=>{
 const wrong=structuredClone(data);wrong.items[0].quantity++;assert.throws(()=>validate(wrong))
 const zero=structuredClone(data);zero.items[9].unitPriceKopecks=0;assert.throws(()=>validate(zero))
 assert.throws(()=>validate({...data,totalKopecks:0}))
 assert.throws(()=>validate({...data,items:data.items.slice(1)}))
})
test('На ранних этапах ни счёта, ни неподтверждённых предложений',()=>{
 for(const key of ['received','picking']){
  const v=view(data,key);assert(!v.invoice);assert.equal(v.payment,'none')
  for(const line of v.rows.filter(x=>x.status==='pending')){
   for(const f of ['supplierName','unitPriceKopecks','lineTotalKopecks','shippingEta','supplierSku'])assert.equal(line[f],null)
  }
 }
 assert.equal(view(data,'picking').total,5018400)
 assert.equal(view(data,'received').total,0)
})
test('Оплата не меняет этап согласования или исходные данные',()=>{
 const a=view(data,'approved'),b=view(data,'paid')
 assert.equal(a.step,b.step);assert.notEqual(a.payment,b.payment);assert(a.invoice&&b.invoice)
 assert.deepEqual(a.rows,b.rows);assert.equal(view(data).payment,'unpaid')
})
test('Поиск по артикулу, названию поставщика и заявке, включая ожидание',()=>{
 const {rows}=view(data)
 assert.equal(findRows(rows,'all','demo 003')[0].id,3)
 assert.equal(findRows(rows,'matched','sinikon').length,1)
 assert.equal(findRows(rows,'all','НПВХ').length,2)
 assert.equal(findRows(rows,'pending','160/110')[0].id,10)
 assert.equal(findRows(rows,'matched','Тройник DN160').length,0)
})
test('В комплекте присутствует именно учебный PDF',()=>{
 const pdf=readFileSync(new URL('./data/'+data.invoice.filename,import.meta.url))
 assert.equal(pdf.length,79481);assert(pdf.subarray(0,5).equals(Buffer.from('%PDF-')))
 assert.equal(data.invoice.number,'DEMO-'+data.number);assert(data.invoice.isTraining&&data.payer.isFictional)
})

test('Сроки отгрузки группируются по данным, без фиктивной суммы для тройника',()=>{
 const v=view(data)
 const groups=shippingGroups(v.rows)
 assert.deepEqual(groups.map(g=>[g.title,g.rows.length,g.amount]),[
  ['2–3 рабочих дня',7,6584400],['5–7 рабочих дней',2,6594200],['В подборе',1,null]
 ])
 assert.equal(groups[0].amount+groups[1].amount,v.total)
 assert.deepEqual(groups[1].rows.map(x=>x.id),[8,9])
 assert.equal(findRows(groups[1].rows,'matched','клапан').length,1)
 assert.equal(findRows(groups[1].rows,'matched','sinikon').length,0)
 assert.deepEqual(groups[2].rows.map(x=>x.quantity),[4])
})
test('Сроки, цены и текст сводки берутся из строк даже при их перестановке',()=>{
 const revised=structuredClone(data)
 revised.items.reverse()
 revised.items.find(x=>x.id===1).shippingEta='5-7 рабочих дней после оплаты'
 revised.items.find(x=>x.id===10).clientName='Уголок'
 const v=view(validate(revised))
 assert.deepEqual(shippingGroups(v.rows).map(g=>g.rows.length),[6,3,1])
 assert.match(v.lead,/Уголок/)
 assert.match(purchaseSummary(revised,v),/Уголок — 4 шт/)
 assert.equal(positions(21),'21 позиция')
 assert.equal(positions(12),'12 позиций')
})
test('Сводка относится ко всему счёту, в ранних сценариях выгрузки нет',()=>{
 const v=view(data)
 const summary=purchaseSummary(data,v).replace(/\s/g,'')
 for(const val of ['131786₽','65844₽','65942₽','9из10','ТройникDN160/11045°','неоплачен'])assert(summary.includes(val))
 for(const key of ['received','picking']){
  assert.throws(()=>purchaseSummary(data,view(data,key)))
  assert.throws(()=>purchaseCSV(view(data,key)))
 }
 assert.equal(view({...data,paymentStatus:'paid'}).payment,'paid')
 assert.match(purchaseSummary(data,view(data,'paid')),/· оплачен\./)
})
test('В CSV все десять строк, у неподобранной детали поля цен пусты',()=>{
 const v=view(data)
 const csv=purchaseCSV(v)
 assert.equal(csv.charCodeAt(0),0xfeff)
 const lines=csv.trim().split('\r\n')
 assert.equal(lines.length,11)
 assert.equal(lines[1].split(';')[7],'"16304,00"')
 assert.deepEqual(lines[10].split(';').slice(6,9),['""','""','""'])
 assert.equal(lines[10].split(';')[9],'"В подборе, вне счёта"')
 assert.equal(lines.slice(1,10).reduce((sum,line)=>sum+Number(line.split(';')[7].replaceAll('"','').replace(',','.')),0),v.total/100)
})
test('Названия со спецсимволами экранированы для электронной таблицы',()=>{
 const v=view(data)
 v.rows[0].clientName='  =3+4'
 v.rows[1].supplierName='Клапан "А"; белый'
 const csv=purchaseCSV(v)
 assert(csv.includes("'  =3+4"))
 assert(csv.includes('"Клапан ""А""; белый"'))
})
test('Неверные реквизиты суммы, валюты, дубли и идентификаторы отклоняются',()=>{
 for(const diff of [{currency:'EUR'},{paymentStatus:'??'},{totalKopecks:NaN}])assert.throws(()=>validate({...data,...diff}))
 for(const invalid of [2,'a']){
  const copy=structuredClone(data);copy.items[0].id=invalid
  assert.throws(()=>validate(copy))
 }
})
