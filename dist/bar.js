// The top bar steps aside while the page scrolls down. It returns on the way up,
// when the mouse goes to the top edge, for the keyboard, and with its menu open.
const root=document.documentElement,EDGE=96
let last=scrollY,travel=0,above=false
const bar=()=>document.querySelector('#root header')
function away(on){
 const header=bar()
 if(on&&(!header||above||header.classList.contains('open')||header.querySelector(':focus-visible')))on=false
 root.classList.toggle('bar-away',on)
}
addEventListener('scroll',()=>{
 // Rubber banding past either end is not scrolling.
 const y=Math.max(0,Math.min(scrollY,root.scrollHeight-innerHeight)),step=y-last
 last=y
 if(y<80){travel=0;away(false);return}
 travel=step*travel<0?step:travel+step
 if(travel>14)away(true)
 else if(travel<-10)away(false)
},{passive:true})
addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse')return
 above=e.clientY<EDGE
 if(above)away(false)
},{passive:true})
document.addEventListener('mouseleave',()=>{above=false})
document.addEventListener('focusin',e=>{if(e.target.closest?.('#root header'))away(false)})
