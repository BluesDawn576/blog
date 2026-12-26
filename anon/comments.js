const el=document.getElementById('waline-wrap')
async function load(){
  const style=document.createElement('link')
  style.rel='stylesheet'
  style.href='https://cdn.jsdelivr.net/npm/@waline/client@3/dist/waline.css'
  document.head.append(style)
  try{
    const {init}=await import('https://cdn.jsdelivr.net/npm/@waline/client@3/dist/waline.js')
    init({...JSON.parse(document.getElementById('waline-options').textContent),el,
      path:location.pathname.replace(/index\.html$/,''),dark:'html.dark'})
  }catch{
    el.textContent='无法加载评论，请稍后刷新重试。'
  }
}
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}
  },{rootMargin:'400px'})
  observer.observe(el)
}else load()
