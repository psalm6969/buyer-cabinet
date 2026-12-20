const scenarios = ['Принята','Подбор товаров','Счёт готов','В отгрузке']
const steps = [scenarios[0], scenarios[1], 'Готово к оплате','Отгрузка']
const money = v => v == null ? '–' : (v/100).toLocaleString('ru-RU')+' ₽'
const count = n => n+' '+(n===1?'позиция':n>=2&&n<=4?'позиции':'позиций')
const sum = (rows,key) => rows.reduce((a,x)=>a+x[key],0)

function model(order,stage){
  const rows = order.items.map(x=>{
    const status = !stage ? 'pending' : x.status==='matched' ? 'matched' : stage===1 ? 'pending':'excluded'
    if(status!=='matched') {
      const {id,clientName,quantity,unit}=x
      return {id,clientName,quantity,unit,status}
    }
    return {...x,eta:x.shippingEta?.replace(' после оплаты','').replace('-','–')}
  })
  const matches=rows.filter(x=>x.status==='matched')
  const total=sum(matches,'lineTotalKopecks')
  const n=matches.length, all=rows.length
  console.assert(rows.filter(x=>x.status!=='matched').length+n===all,'Категории')
  const payment=!stage?'Нет счёта':stage===3?'Счёт оплачен':'Счёт не оплачен'
  const result=[
    'Заявка принята. От вас пока ничего не требуется.',
    `Подобрано ${n} из ${count(all)}. От вас пока ничего не требуется.`,
    `Счёт готов. Проверьте ${n} согласованных позиций.`,
    `Оплата получена. Передаём ${count(n)} на отгрузку.`
  ][stage]
  return {rows,n,all,total,payment,result,invoice:stage&&n?order.invoice:null}
}
function verify(order){
  const {rows,n,all,total}=model(order,1)
  const matched=rows.filter(x=>x.status==='matched')
  console.assert(all===10 && all===order.totalCount && rows.every((x,i)=>x.id===i+1),'Номера')
  console.assert(n===9 && n===order.processedCount && new Set(matched.map(x=>x.supplierSku)).size===n,'Артикулы')
  console.assert(sum(rows,'quantity')===106 && sum(matched,'quantity')===102,'Количество')
  console.assert(matched.every(x=>x.quantity*x.unitPriceKopecks===x.lineTotalKopecks) && total===13178600 && total===order.totalKopecks,'Стоимость')
  console.assert(matched.filter(x=>x.eta.startsWith('2–3')).length===7 && matched.filter(x=>x.eta.startsWith('5–7')).length===2,'Сроки')
  for(const i of [0,1,2,3]){
    const m=model(order,i)
    console.assert(m.n===(i?9:0)&&m.rows.filter(x=>x.status==='pending').length===[10,1,0,0][i]&&m.rows.filter(x=>x.status==='excluded').length===Number(i>=2),'Сценарий',i)
  }
}
function selection(rows,{query,category,key,direction}){
  const q=query.toLowerCase().trim()
  const found=rows.filter(x=>[x.clientName,x.supplierName,x.supplierSku].some(s=>s?.toLowerCase().includes(q)))
  const counts={all:found.length,matched:0,pending:0,excluded:0}
  found.forEach(x=>counts[x.status]++)
  const list=found.filter(x=>category==='all'||x.status===category)
  list.sort((a,b)=>{
    if(a[key]==null || b[key]==null) return Number(a[key]==null)-Number(b[key]==null)||a.id-b.id
    const diff=key==='eta'?a.eta.localeCompare(b.eta,'ru',{numeric:true}):a[key]-b[key]
    return direction*diff||a.id-b.id
  })
  return {counts,list}
}
