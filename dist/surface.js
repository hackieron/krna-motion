import {reflection} from './reflection.js?v=3'
const ease=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)}
export function surfaceComponent(React,ui,projects,Prev,Next,Arrow){
 const {useState,useRef,useLayoutEffect}=React
 const {jsx,jsxs}=ui
 return function Surface({id,close}){
  const data=projects[id],shots=data.screens
  const [index,setIndex]=useState(0),[zoom,setZoom]=useState(false)
  const ref=useRef(),control=useRef({}),touch=useRef(null)
  const item=shots[index]
  function step(direction){
   control.current.direction=direction
   setIndex(i=>(i+direction+shots.length)%shots.length)
  }
  function back(){
   if(zoom){setZoom(false);return}
   control.current.back?.()
  }
  useLayoutEffect(()=>{
   const el=ref.current,html=document.documentElement
   const find=q=>el.querySelector(q)
   const before=document.activeElement
   const siblings=[...el.parentNode.children].filter(n=>n!==el)
   const hidden=siblings.map(n=>n.inert)
   const title=find('.dive-title'),screen=find('.dive-shot'),stage=find('.dive-stage')
   const src=document.querySelector('.story.s'+id+':not([inert]) h2')||document.querySelector('.focus-project .caption>span')
   const fromTitle=src?.getBoundingClientRect()
   const fromScreen=document.querySelector('.machine')?.getBoundingClientRect()
   const reduced=html.classList.contains("lite")||matchMedia('(prefers-reduced-motion: reduce)').matches
   const draw=reflection(find('canvas'),id)
   const model=control.current
   const state={progress:0,center:0,line:0,width:0,id}
   window.projectDive=state
   siblings.forEach(n=>n.inert=true)
   html.classList.add('diving')
   const original=history.state
   history.pushState({...original,waterProject:id},'',location.href)
   const start=performance.now()
   let lastReflection=-Infinity
   let leave=0,initial=1,frame,prev=0,impact=0,landing=0,touched=false
   function reverse(){
    if(leave)return
    leave=performance.now();initial=state.progress
    el.scrollTop=0
   }
   model.back=()=>{
    if(leave)return
    if(history.state?.waterProject===id)history.back()
    else reverse()
   }
   addEventListener('popstate',reverse)
   function move(node,from,progress,tilt){
    if(!from?.width||from.bottom<0||from.top>innerHeight||progress>=1){node.style.transform='';return}
    const r=node.parentElement.getBoundingClientRect()
    const dx=(from.left+from.width/2-r.left-r.width/2)*(1-progress)
    const dy=(from.top+from.height/2-r.top-r.height/2)*(1-progress)
    const scale=1+(Math.max(.32,Math.min(1.45,from.height/r.height))-1)*(1-progress)
    node.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotate('+tilt*(1-progress)+'deg) scale('+scale+')'
   }
   function tick(now){
    const p=reduced?(leave?0:1):leave?Math.max(0,initial-(now-leave)/890):Math.min(1,(now-start)/1250)
    if(leave&&!p){close();return}
    state.progress=p
    const r=stage.getBoundingClientRect()
    state.center=r.left+r.width/2
    state.line=r.bottom
    state.width=r.width
    if(p!==1||prev!==1){
     const reveal=ease((p-.06)/.48)
     html.style.setProperty('--retreat',1-ease(p/.44))
     html.style.setProperty('--dive',p)
     el.style.setProperty('--show',reveal)
     el.style.setProperty('--pool',ease((p-.39)/.2))
     el.style.setProperty('--read',ease((p-.62)/.38))
     move(screen,fromScreen,ease(p/.53),-8)
     move(title,fromTitle,ease(p/.88),0)
     title.style.opacity=ease((p-.09)/.35)
    }
    prev=p
    const img=find('.dive-image')
    const zoomed=el.classList.contains('magnified')
    if(model.splash){
     landing=0;impact=0;touched=false;model.splash=false
    }
    if(zoomed){
     img.style.translate='';img.style.opacity=''
    }else if(img.naturalWidth){
     if(!landing)landing=now
     const depth=Math.max(6,Math.min(14,img.clientHeight*.026))
     const change=!!model.direction
     const approach=reduced?1:change?ease((now-landing)/320):ease((p-.48)/.19)
     const height=depth*(3*approach-2)
     if(!leave&&!touched&&height>=0&&p>.5){
      impact=now;touched=true
     }
     const elapsed=impact?(now-impact)*.001:0
     const bounce=reduced||!touched?0:depth*.45*Math.sin(19*elapsed)*Math.exp(-5.6*elapsed)
     const offset=change&&!reduced?(1-ease((now-landing)/185))*model.direction*36:0
     img.style.translate=offset+'px '+(height+bounce)+'px'
     img.style.opacity=change&&!reduced?ease((now-landing)/160):1
     if(!reduced&&impact===now){
      const width=img.clientWidth
      for(let i=0;i<14;i++){
       const bead=document.createElement('i')
       bead.className='dive-spray'
       const dir=i%2?1:-1,k=(i*17%23)/23
       const height=(.28+k)*Math.min(26,r.height*.072)
       const travel=dir*(.26+(i*7%13)/13)*Math.min(43,r.width*.09)
       const size=1.5+(i%4)
       bead.style.cssText='width:'+size+'px;height:'+size+'px;left:calc(50% + '+dir*width*(.481+k*.024)+'px)'
       stage.append(bead)
       const frames=Array.from({length:15},(_,j)=>{
        const a=j/14
        return {transform:'translate('+travel*a+'px,'+(-height*4*a*(1-a))+'px) scale('+(1-.56*a)+')',opacity:Math.min(1,a*9,(1-a)*6)}
       })
       const animation=bead.animate(frames,{duration:360+240*k,delay:i%4*28,fill:'both'})
       animation.onfinish=()=>bead.remove()
      }
     }
     if(p>.39&&r.bottom>0&&(!html.classList.contains("economy")||now-lastReflection>=48)){
      lastReflection=now
      draw(img,reduced?0:now*.001,elapsed,reduced||!touched?0:1)
     }
    }
    frame=requestAnimationFrame(tick)
   }
   tick(start)
   el.focus({preventScroll:true})
   return ()=>{
    cancelAnimationFrame(frame);removeEventListener('popstate',reverse)
    delete window.projectDive
    html.classList.remove('diving')
    html.style.removeProperty('--retreat');html.style.removeProperty('--dive')
    siblings.forEach((n,i)=>n.inert=hidden[i])
    before?.focus({preventScroll:true})
   }
  },[])
  useLayoutEffect(()=>{
   const model=control.current
   model.splash=true
   const next=new Image();next.src=shots[(index+1)%shots.length].src
  },[index])
  const arrow=(dir,Icon)=>jsx('button',{className:'round dive-nav '+(dir<0?'prev':'next'),onClick:()=>step(dir),'aria-label':dir<0?'Previous screenshot':'Next screenshot',children:jsx(Icon,{})})
  return jsxs('section',{ref,tabIndex:-1,className:'dive dive-'+id+(zoom?' magnified':''),'aria-label':data.title+' project',
   onKeyDown:e=>{
    if(e.key==='Escape')back()
    if(e.key==='ArrowLeft')step(-1)
    if(e.key==='ArrowRight')step(1)
   },
   children:[
    jsxs('div',{className:'dive-bar',children:[
     jsx('button',{className:'dive-back',onClick:back,children:zoom?'← Gallery':'← Back'}),
     jsxs('div',{'aria-live':'polite',children:[item.caption,jsx('span',{children:String(index+1).padStart(2,'0')+' / '+String(shots.length).padStart(2,'0')})]})
    ]}),
    jsxs('div',{className:'dive-flow',children:[
     jsxs('div',{className:'dive-stage',
      onTouchStart:e=>{touch.current=e.touches[0]},
      onTouchEnd:e=>{
       const a=touch.current,b=e.changedTouches[0]
       if(!a||zoom||e.touches.length)return
       const x=b.clientX-a.clientX
       if(Math.abs(x)>38&&Math.abs(x)>Math.abs(b.clientY-a.clientY)){
        step(x<0?1:-1);control.current.swiped=Date.now()
       }
      },children:[
       jsx('canvas',{className:'dive-water','aria-hidden':true}),
       jsx('div',{className:'dive-target',children:jsx('button',{className:'dive-shot','aria-label':zoom?'Shrink screenshot':'Enlarge screenshot',
        onClick:()=>{if(Date.now()-(control.current.swiped||0)>350){ref.current.scrollTop=0;setZoom(!zoom)}},
        children:jsx('img',{className:'dive-image',alt:item.caption,src:item.src,draggable:false},item.src)})}),
       arrow(-1,Prev),arrow(1,Next)
      ]}),
     jsxs('article',{className:'dive-copy',children:[
      jsx('div',{className:'dive-heading',children:jsx('h2',{className:'dive-title',children:data.title})}),
      jsxs('div',{className:'dive-text',children:[
       jsx('h3',{children:data.tagline}),
       jsx('p',{children:data.description}),
       jsx('div',{className:'dive-tools',children:data.tech.map(x=>jsx('span',{children:x},x))}),
       data.url&&jsxs('a',{className:'pill talk',href:data.url,target:'_blank',rel:'noopener noreferrer',children:['GitHub ',jsx(Arrow,{})]}),
       jsxs('small',{children:[data.kind,data.status?' · '+data.status:'']}),
       jsx('ul',{children:data.highlights.map(x=>jsx('li',{children:x},x))}),
       data.note&&jsx('p',{children:data.note})
      ]})
     ]})
    ]})
   ]})
 }
}
