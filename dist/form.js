// The contact form: ordinary HTML that is sent to Web3Forms.
//
// The form is written in index.html, where it also works as a plain POST when
// scripts fail. This module moves that same element into the contact section
// once the app has drawn it, so anything already typed stays. It knows nothing
// about the water. It only reports what happens, as `letter` events that
// contact.js listens to, and may wait for before it shows a result.
const PATIENCE=15000,TOO_SOON=2000
const names={copy:'Copy email',call:'Call'}
const reasons={
 400:'The form service did not accept this message. Please check your email address and try again.',
 429:'Too many messages were sent just now. Please wait a few minutes and try again.',
 500:'The form service has a problem right now. Please try again in a little while.',
 offline:'You seem to be offline. Please check your connection and try again.',
 slow:'There was no answer in time, so your message may not have been sent.',
 other:'Something went wrong and your message was not sent. Please try again.'
}
const wrong={
 name:()=>'Add your name',
 email:field=>field.value.trim()?'Check this address':'Add your email',
 message:()=>'Write a short message'
}
function mount(form,footer){
 const channels=footer.querySelector('.channels'),wrap=footer.querySelector('.wrap')
 // Every link becomes a drop with its name under it. The big title keeps the
 // address link, so the envelope is not needed twice.
 const link=q=>channels.querySelector(q)
 const mail=link('a[href^="mailto:"]')
 if(mail)mail.hidden=true
 for(const [node,name] of [[link('button'),names.copy],[link('a[href^="tel:"]'),names.call],[link('a[href*="linkedin"]'),'LinkedIn'],[link('a[href*="github"]'),'GitHub'],[link('a[href*="facebook"]'),'Facebook']]){
  if(!node)continue
  node.removeAttribute('title')
  const drop=document.createElement('i'),label=document.createElement('span')
  drop.className='drop';drop.setAttribute('aria-hidden','true')
  label.className='name';label.textContent=name
  node.prepend(drop);node.append(label)
  // The order on the page and for the keyboard is the same.
  channels.insertBefore(node,channels.querySelector('[role=status]'))
 }
 const line=document.createElement('p')
 line.className='lead-in';line.textContent='Send it straight from here, or find me on:'
 channels.before(line)
 const place=document.createElement('div')
 place.className='letterbox'
 form.classList.add('letter')
 const sent=document.createElement('div')
 sent.className='sent';sent.hidden=true;sent.tabIndex=-1
 sent.innerHTML='<h3>Message sent</h3><p>Thank you. I will reply by email.</p><button type="button">Write another</button>'
 place.append(form,sent)
 channels.after(place)
 const note=form.querySelector('.note'),send=form.querySelector('.send'),label=send.querySelector('span')
 const fields=['name','email','message'].map(n=>form.elements.namedItem(n))
 const tell=(kind,more)=>{const detail={kind,...more};form.dispatchEvent(new CustomEvent('letter',{bubbles:true,detail}));return detail}
 form.noValidate=true
 let busy=false
 function say(text,help){
  note.textContent=text
  note.classList.toggle('failed',!!help)
  if(!help)return
  const address=footer.querySelector('h2 a[href^="mailto:"]')?.getAttribute('href')
  note.append(' Your text is still here. ')
  if(address){
   const direct=document.createElement('a')
   direct.href=address;direct.textContent='Email me directly'
   note.append(direct,', or use the links on this page.')
  }else note.append('You can also use the links on this page.')
 }
 function check(field){
  const bad=field.validity.valueMissing||!field.value.trim()||field.validity.typeMismatch||field.name==='email'&&!/^\S+@\S+\.\S+$/.test(field.value.trim())
  const text=form.querySelector('#'+field.id+'-wrong')
  text.textContent=bad?wrong[field.name](field):''
  if(bad){field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby',text.id)}
  else{field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby')}
  return !bad
 }
 for(const field of fields){
  field.addEventListener('input',()=>{
   tell('type')
   if(field.hasAttribute('aria-invalid')&&check(field)&&!fields.some(f=>f.hasAttribute('aria-invalid')))say('')
  })
  // Leaving a field that was filled in checks it, an empty one is left alone.
  field.addEventListener('blur',()=>{if(field.value.trim())check(field)})
 }
 async function deliver(){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),PATIENCE)
  try{
   if(navigator.onLine===false)return 'offline'
   const data=Object.fromEntries(new FormData(form))
   for(const field of fields)data[field.name]=field.value.trim()
   data.botcheck=false
   const answer=await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(data),signal:stop.signal})
   const body=await answer.json().catch(()=>null)
   // A cut connection can end the body after the timeout, too.
   if(stop.signal.aborted)return 'slow'
   if(answer.status===200&&body?.success===true)return 'sent'
   if(answer.status===429)return 429
   return answer.status>=500?500:answer.status>=400?400:'other'
  }catch{
   return stop.signal.aborted?'slow':navigator.onLine===false?'offline':'other'
  }finally{clearTimeout(timer)}
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy)return
  const missing=fields.filter(f=>!check(f))
  if(missing.length){
   say(missing.length>1?'Please fill in the marked fields.':'Please check the marked field.')
   missing[0].focus();tell('failed');return
  }
  // Only a program fills in the hidden box, or is this fast.
  if(form.elements.namedItem('botcheck').checked)return
  if(performance.now()<TOO_SOON){say('One moment, please press Send again.');return}
  busy=true
  form.setAttribute('aria-busy','true');send.setAttribute('aria-disabled','true')
  for(const f of fields)f.readOnly=true
  label.textContent='Sending';say('Sending your message.')
  tell('sending')
  const result=await deliver()
  for(const f of fields)f.readOnly=false
  form.removeAttribute('aria-busy');send.removeAttribute('aria-disabled');label.textContent='Send'
  if(result!=='sent'){busy=false;say(reasons[result],true);tell('failed');return}
  const focused=form.contains(document.activeElement)
  form.classList.add('leaving');say('')
  await tell('sent').wait
  form.reset();form.inert=true;form.classList.replace('leaving','gone');sent.hidden=false
  busy=false
  heard.textContent='Message sent. Thank you, I will reply by email.'
  tell('done')
  if(focused||document.activeElement===document.body)sent.focus({preventScroll:true})
 })
 // Outside the form, so that it is still there to be read out when that is hidden.
 const heard=document.createElement('p')
 heard.className='heard';heard.setAttribute('aria-live','polite')
 place.append(heard)
 sent.querySelector('button').addEventListener('click',()=>{
  sent.hidden=true;form.inert=false;form.classList.remove('gone');heard.textContent=''
  say('');tell('again')
  fields[0].focus({preventScroll:true})
 })
 footer.classList.add('has-letter')
}
const form=window.contactForm||document.getElementById('contact-form')
function ready(){
 const footer=document.querySelector('footer#contact')
 if(footer?.querySelector('.channels')&&form){mount(form,footer);return}
 if(performance.now()<60000)requestAnimationFrame(ready)
}
ready()
