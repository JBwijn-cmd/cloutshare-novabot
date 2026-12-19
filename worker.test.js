import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHmac,randomUUID} from 'node:crypto'
const read=f=>readFileSync(f,'utf8')
const html=read('dashboard.html')
const code=read('worker.js').replace("import page from './dashboard.html'",'const page='+JSON.stringify(html))
const {default:app,processMessage}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const db=new DatabaseSync(':memory:')
db.exec(read('schema.sql'))
const DB={prepare(sql){
 function bind(...args){const s=db.prepare(sql);return {bind,run:()=>({meta:s.run(...args)}),first:()=>s.get(...args),all:()=>({results:s.all(...args)})}}
 return bind()
},batch:queries=>queries.map(s=>s.all())}
const env={DB,ADMIN_TOKEN:randomUUID(),VERIFY_TOKEN:randomUUID(),META_APP_SECRET:randomUUID(),GEMINI_API_KEY:randomUUID(),WHATSAPP_TOKEN:randomUUID()}
const headers={Authorization:'Bearer '+env.ADMIN_TOKEN}
const tasks=[]
const call=(path,opts)=>app.fetch(new Request('https://example.org'+path,opts),env,{waitUntil:p=>tasks.push(p)})
test('console loads, parses and denies anonymous reads and writes',async()=>{
 const doc=await (await call('/')).text()
 new Function(doc.split('<script>')[1].split('</script>')[0])
 for(const method of ['GET','PUT'])assert.equal((await call('/api',{method})).status,401)
})
test('Meta challenge and signature checks',async()=>{
 const path='/webhook?hub.mode=subscribe&hub.challenge=123&hub.verify_token='
 assert.equal((await call(path+'invalid')).status,403)
 assert.equal(await (await call(path+env.VERIFY_TOKEN)).text(),'123')
 assert.equal((await call('/webhook',{method:'POST',body:'{}'})).status,403)
})
const msg=id=>({id,from:'123456789',text:{body:'Hello'},type:'text'})
test('signed events, deduplication, isolated history and throttling',async t=>{
 for(const phone of ['10000','20000','30000']){
 const body=JSON.stringify({name:phone,phone,instructions:'Be concise',active:phone!=='30000'})
 assert.equal((await call('/api',{headers,method:'PUT',body})).status,204)}
 const turns=[]
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
 if(url.includes('googleapis')){turns.push(JSON.parse(opts.body).contents.length);return Response.json({candidates:[{content:{parts:[{text:'Hi'}]}}]})}
 assert.equal(JSON.parse(opts.body).to,'123456789')
 return Response.json({messages:[{id:'test'}]})})
 const body=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{value:{metadata:{phone_number_id:'10000'},messages:[msg('one')]}}]}]})
 const sig=createHmac('sha256',env.META_APP_SECRET).update(body).digest('hex')
 for(let i=0;i<2;i++)assert.equal((await call('/webhook',{method:'POST',headers:{'x-hub-signature-256':'sha256='+sig},body})).status,200)
 await Promise.all(tasks)
 for(const phone of ['10000','20000','30000','40000'])await processMessage(env,phone,msg(phone))
 assert.deepEqual(turns,[1,3,1])
 for(let i=0;i<10;i++)await processMessage(env,'10000',msg('n'+i))
 const dashboard=await (await call('/api',{headers})).json()
 assert.equal(dashboard.messages.length,9)
 assert.ok(dashboard.messages.every(m=>m.state==='sent'&&!m.contact))
})
test('provider failures and retention',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response('',{status:429}))
 await processMessage(env,'20000',msg('failed'))
 assert.equal(db.prepare("SELECT state FROM messages WHERE id='failed'").get().state,'ai_error')
 db.exec('UPDATE messages SET created=0')
 await app.scheduled(null,env)
 assert.equal(db.prepare('SELECT count(*) AS n FROM messages').get().n,0)
})
