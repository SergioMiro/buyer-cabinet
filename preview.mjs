// Локальный файл для просмотра по двойному щелчку. В хостинг этот файл не входит.
import {readFileSync,writeFileSync} from 'node:fs'
const read=file=>readFileSync(file,'utf8')
const uri=(name,type)=>'data:'+type+';base64,'+readFileSync(name).toString('base64')
const code=['order.mjs','draw.mjs','app.mjs'].map(f=>read(f).replace(/^import .+$/gm,'').replace(/^export /gm,'')).join('\n')
 .replace("fetch('./data/order.json').then(r=>{if(!r.ok)throw Error('Нет данных');return r.json()})",'Promise.resolve('+read('data/order.json').replace(/</g,'\\u003c')+')')
 .replace('./data/invoice-demo.pdf',()=>uri('data/invoice-demo.pdf','application/pdf'))
const html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css').replace('./Manrope.ttf',uri('Manrope.ttf','font/ttf'))+'</style>')
 .replaceAll('mark.svg',uri('mark.svg','image/svg+xml')).replace('<script type="module" src="app.mjs"></script>','')
 .replace('</body>',()=>'<script type="module">'+code+'</script></body>')+'\n<!--'+read('Manrope-License.txt')+'-->'
writeFileSync('../Кабинет покупателя — просмотр.html',html)

