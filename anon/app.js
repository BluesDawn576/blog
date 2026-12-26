const $ = s => document.querySelector(s)
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const canvas=$('.canvas')
const settle='cubic-bezier(.22, 1, .36, 1)'
const motion=new Set()
function animate(el, frames, duration, easing=settle, delay=0){
  if(reducedMotion.matches || !el.animate || document.hidden) return Promise.resolve()
  const animation=el.animate(frames,{duration,easing,delay,fill:'backwards'})
  motion.add(animation)
  return animation.finished.catch(()=>{}).finally(()=>motion.delete(animation))
}
function finishMotion(){
  if(reducedMotion.matches || document.hidden) motion.forEach(animation=>animation.finish())
}
reducedMotion.addEventListener('change',finishMotion)
document.addEventListener('visibilitychange',finishMotion)

const avatar=$('.profile .avatar')
if(avatar){
  const useLocal=()=>{avatar.src=avatar.dataset.fallback}
  if(avatar.complete && !avatar.naturalWidth) useLocal()
  else avatar.addEventListener('error',useLocal,{once:true})
}

const mast=$('.mast[data-images]')
if(mast){
  const images=JSON.parse(mast.dataset.images)
  const delay=Number(mast.dataset.seconds)*1000
  let index=Number(mast.dataset.start)
  let visible=true, timer, pending=false
  const canPlay=()=>visible && !document.hidden && !reducedMotion.matches &&
    !navigator.connection?.saveData && delay>0
  function schedule(){
    clearTimeout(timer)
    if(!pending && canPlay()) timer=setTimeout(advance,delay)
  }
  async function advance(){
    if(!canPlay())return
    pending=true
    index=(index+1)%images.length
    const [src,focus]=images[index]
    const next=new Image()
    next.className='mast-art'
    next.alt=''
    next.style.objectPosition='50% '+focus+'%'
    next.src=src
    try {
      await next.decode()
      if(!canPlay())return
      const old=mast.querySelector('.mast-art')
      old.after(next)
      await animate(next,[{opacity:0},{opacity:1}],850,'ease-in-out')
      old.remove()
    } catch {
      // Keep the displayed cover if the next file is unavailable.
    } finally {
      pending=false
      schedule()
    }
  }
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting
      schedule()
    }).observe(mast)
  }
  document.addEventListener('visibilitychange',schedule)
  reducedMotion.addEventListener('change',schedule)
  schedule()
}

if(canvas && $('#next')){
const covers=JSON.parse($('#cover-data').textContent)
// Only the incoming layer fades. The previous photograph stays opaque underneath.
let current=0, requested=0, switching=false
async function changeCover(index){
  const [file,alt]=covers[index]
  const image=new Image()
  image.alt=alt
  image.src=file
  try { await image.decode() } catch {
    if(requested===index) requested=current
    return
  }
  if(index!==requested) return

  const previous=canvas.querySelector('.wallpaper')
  const next=document.createElement('div')
  next.className='wallpaper'
  next.dataset.cover=index; next.dataset.side=covers[index][2]
  next.append(image)
  previous.setAttribute('aria-hidden','true')
  previous.after(next)
  const fade=animate(next,[{opacity:0},{opacity:1}],620,'cubic-bezier(.4,0,.2,1)')

  const title=$('.copy')
  const swapSides=covers[index][2]!==covers[current][2] && matchMedia('(orientation: landscape)').matches
  if(swapSides) await animate(title,[{opacity:1},{opacity:0}],205,'ease-in')
  canvas.dataset.slide=index; canvas.dataset.side=covers[index][2]
  const entrance=swapSides
    ? animate(title,[{opacity:0,translate:'0 7px'},{opacity:1,translate:'0 0'}],345,settle,65)
    : Promise.resolve()
  $('.number').textContent=String(index+1).padStart(2,'0')
  animate($('.number'),[{opacity:.3,translate:'0 4px'},{opacity:1,translate:'0 0'}],260)
  await Promise.all([fade,entrance])
  previous.remove()
  current=index
}
async function slide(by){
  requested=(requested+by+covers.length)%covers.length
  if(switching) return
  switching=true
  try {
    while(requested!==current) await changeCover(requested)
  } finally {
    switching=false
  }
}
$('#prev').onclick=()=>slide(-1)
$('#next').onclick=()=>slide(1)
// Give the first picture priority, then warm the local cache for switching.
window.addEventListener('load',()=>{
  if(navigator.connection?.saveData) return
  for(const [file] of covers.slice(1)){
    const preload=new Image()
    preload.fetchPriority='low'
    preload.src=file
  }
},{once:true})
}
function icon(el,name){el.querySelector('use').setAttribute('href','#'+name)}
function setMode(dark){
  document.documentElement.classList.toggle('dark',dark)
  icon($('#mode'),dark?'sun':'moon')
  $('#mode').setAttribute('aria-label',dark?'切换至浅色模式':'切换至深色模式')
}
try{setMode(localStorage.getItem('bd-scheme')==='dark')}catch{}
$('#mode').onclick=()=>{
  const dark=!document.documentElement.classList.contains('dark')
  setMode(dark)
  animate($('#mode svg'),[{opacity:.5,transform:'rotate(-24deg)'},{opacity:1,transform:'rotate(0)'}],290)
  try{localStorage.setItem('bd-scheme',dark?'dark':'light')}catch{}
}
function menu(open){
  $('#hamburger').setAttribute('aria-expanded',String(open))
  icon($('#hamburger'),open?'close':'menu')
  $('nav').classList.toggle('open',open)
  if(!open)$('nav details').open=false
}
$('#hamburger').onclick=()=>menu(!$('nav').classList.contains('open'))
document.addEventListener('click',e=>{
  if(!e.target.closest('nav details'))$('nav details').open=false
  if(!e.target.closest('nav,#hamburger')||e.target.closest('nav a'))menu(false)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){menu(false);if(dialog.open)dialog.close()}
  if(e.key==='/'&&!$('dialog').open){e.preventDefault();$('#find').click()}
})
const reveal='IntersectionObserver' in window ? new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting) continue
    reveal.unobserve(entry.target)
    if(entry.target.contains(document.activeElement)) continue
    animate(entry.target,[{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],420)
  }
},{rootMargin:'0px 0px 12px 0px'}):null
document.querySelectorAll('#posts article,aside>section').forEach(el=>reveal?.observe(el))
const dialog=$('dialog'),field=$('dialog input')
function search(){
  const q=field.value.toLowerCase().trim()
  const results=$('.results')
  results.replaceChildren()
  for(const p of window.anonPosts || []){
    if(![p.title,...p.categories,...p.tags].join(' ').toLowerCase().includes(q))continue
    const a=document.createElement('a'), date=document.createElement('time')
    date.textContent=p.date
    a.href=p.url
    a.append(date,p.title)
    results.append(a)
  }
  if(!results.childElementCount) results.innerHTML='<p>没有找到匹配的文章</p>'
}
$('#find').onclick=()=>{field.value='';search();dialog.showModal();field.focus()}
field.oninput=search
$('.searchbar button').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}

document.querySelectorAll('.boards').forEach(group=>{
  const choices=group.querySelector('.choices')
  const select=index=>{
    group.querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
    group.querySelectorAll('section').forEach((el,i)=>el.hidden=i!==index)
  }
  choices.hidden=false
  choices.querySelectorAll('button').forEach((el,i)=>el.onclick=()=>select(i))
  select(0)
})
document.querySelectorAll('figure.highlight').forEach(figure=>{
  const button=document.createElement('button')
  button.type='button'
  button.setAttribute('aria-label','复制代码')
  button.innerHTML='<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg>'
  button.onclick=async()=>{
    const code=figure.querySelector('td.code pre')||figure.querySelector('pre')
    const svg=button.innerHTML
    try {
      await navigator.clipboard.writeText(code.innerText)
      button.textContent='复制成功'
    } catch {
      const range=document.createRange()
      range.selectNodeContents(code)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      button.textContent='复制错误'
    }
    setTimeout(()=>{button.innerHTML=svg},1400)
  }
  figure.prepend(button)
})
const tocLinks=Array.from(document.querySelectorAll('.toc-link'))
if(tocLinks.length){
  const tocBox=document.querySelector('.outline details')
  const small=matchMedia('(max-width:960px)')
  tocBox.open=!small.matches
  small.addEventListener('change',()=>{tocBox.open=!small.matches})
  const sections=tocLinks.map(link=>document.getElementById(decodeURIComponent(link.hash.slice(1))))
  let active=-1,queued=false
  function syncOutline(){
    queued=false
    let index=0
    sections.forEach((node,i)=>{if(node && node.getBoundingClientRect().top<105)index=i})
    if(index===active)return
    tocLinks[active]?.classList.remove('current')
    active=index
    const link=tocLinks[index]
    link.classList.add('current')
    if(!tocBox.open||small.matches)return
    const box=link.closest('.panel')
    const rect=link.getBoundingClientRect(), area=box.getBoundingClientRect()
    if(rect.bottom>area.bottom||rect.top<area.top) box.scrollTop+=rect.top-area.top-45
  }
  window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(syncOutline)}},{passive:true})
  syncOutline()
}
document.querySelectorAll('.friends img').forEach(image=>{
  const fallback=()=>image.src=document.querySelector('link[rel=icon]').href
  if(image.complete&&!image.naturalWidth)fallback()
  else image.addEventListener('error',fallback,{once:true})
})


