import {calendar} from '../countdown/js/calendar.js'
const cells=[...document.querySelectorAll('.digits strong')]
const title=document.getElementById('year')
function spring(y){
  const {cYear,cMonth,cDay}=calendar.lunar2solar(y,1,1)
  return Date.UTC(cYear,cMonth-1,cDay,-8)
}
function tick(){
  const now=Date.now()
  let year=new Date(now+28800000).getUTCFullYear()
  if(now>=spring(year)+7*86400000) year++
  const seconds=Math.ceil((spring(year)-now)/1000)
  title.textContent=year
  const values=seconds>0 ? [Math.floor(seconds/86400), Math.floor(seconds/3600)%24, Math.floor(seconds/60)%60, seconds%60] : [...'春节快乐']
  cells.forEach((cell,i)=>{
    cell.textContent=seconds>0?String(values[i]).padStart(2,'0'):values[i]
    cell.nextElementSibling.hidden=seconds<=0
  })
}
tick()
setInterval(tick,1000)
