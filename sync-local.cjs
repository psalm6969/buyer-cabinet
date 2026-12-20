// Regenerate the file:// snapshot after changing the training data or invoice.
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname,file))
const order = JSON.parse(read('order.json').toString('utf8').replace(/^\uFEFF/,''))
const pdf = read('invoice-demo.pdf')
if(!Array.isArray(order.items) || pdf.subarray(0,5).toString()!=='%PDF-') throw Error('Проверьте исходные файлы')
fs.writeFileSync(path.join(__dirname,'order-local.js'), [
  '// Offline snapshot of order.json for browsers that disallow file: fetch.',
  "const localOrder = location.protocol === 'file:' ? "+JSON.stringify(order,null,2)+" : null;",
  "const localPdf = localOrder ? '"+pdf.toString('base64')+"' : null;",
  ''
].join('\n'))

