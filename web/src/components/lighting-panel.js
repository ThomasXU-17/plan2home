import { lights, presets, circuits } from '../viewer/lighting.js'
import '../styles/lighting.css'

const icon=(shape)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shape+'</svg>'
const bulb=icon('<path d="M9 18h6m-5 3h4M9 15C9 12.7 6 12 6 8a6 6 0 1 1 12 0c0 4-3 4.7-3 7Z"/><path d="m10 9 2 2 2-2m-2 2v4"/>')
const closeIcon=icon('<path d="m6 6 12 12M18 6 6 18"/>')
const sceneIcons=[
  icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'),
  bulb,
  icon('<path d="M2 17h20M5 20h14M7 14a5 5 0 0 1 10 0M12 3v3M3 7l2 2m14 0 2-2"/>'),
  icon('<path d="M20.5 14.1A9 9 0 0 1 9.9 3.5a9 9 0 1 0 10.6 10.6Z"/><path d="M17 3v5m-2.5-2.5h5"/>'),
]

export function lightingPanel({sunlight,interrupt,invalidate}){
  const node=document.createElement('div')
  node.id='indoor'
  node.innerHTML=`
    <button id="indoorToggle" class="surface" aria-haspopup="dialog" aria-expanded="false" aria-controls="indoorPanel">
      ${bulb}<span>室内照明</span><small></small>
    </button>
    <section class="surface" id="indoorPanel" role="dialog" aria-label="室内照明" hidden>
      <div class="section-title">室内照明<small aria-live="polite"></small>
        <button type="button" aria-label="关闭室内照明面板">${closeIcon}</button>
      </div>
      <div class="light-scenes" role="group" aria-label="照明场景">
        ${presets.map(({name},i)=>'<button data-scene="'+i+'">'+sceneIcons[i]+name+'</button>').join('')}
      </div>
      ${circuits.map(([name,hint],i)=>`
        <div class="light-channel">
          <div><strong>${name}</strong><span>${hint}</span></div>
          <button type="button" role="switch" aria-label="${name}" data-channel="${i}"><i></i></button>
          <label><input type="range" aria-label="${name}亮度" min="0" max="100" step="1"><output></output></label>
        </div>`).join('')}
      <div class="light-footer"><span>样板与装修 · 亮度示意</span><button id="allDark">全部关灯</button></div>
    </section>`
  document.querySelector('main').append(node)
  const panel=node.querySelector('#indoorPanel'),trigger=node.querySelector('#indoorToggle')
  const buttons=[...node.querySelectorAll('[data-scene]')]
  const rows=[...node.querySelectorAll('.light-channel')]
  function close(focus=false){
    if(panel.hidden)return false
    panel.hidden=true;trigger.setAttribute('aria-expanded','false')
    if(focus)trigger.focus()
    return true
  }
  function sync(){
    const name=presets[lights.preset]?.name??'自定义'
    const count=lights.power.filter(v=>v>0).length
    const status=lights.delivery?name:'毛坯 · 无灯具'
    trigger.querySelector('small').textContent=status
    trigger.title='室内照明 · '+status
    trigger.setAttribute('aria-label',trigger.title)
    trigger.disabled=!lights.delivery
    trigger.dataset.on=String(lights.delivery && count>0)
    node.hidden=lights.mode==='plan'
    if(!lights.delivery||node.hidden)close()
    panel.querySelector('small').textContent=count+' / 3 组开启'
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(lights.preset===i)))
    rows.forEach((row,i)=>{
      const v=lights.power[i],input=row.querySelector('input')
      row.querySelector('button').setAttribute('aria-checked',String(v>0))
      input.value=v;input.setAttribute('aria-valuetext',v+'%')
      row.querySelector('output').textContent=v+'%'
    })
    node.querySelector('#allDark').disabled=count===0
    invalidate()
  }
  trigger.onclick=()=>{
    if(close())return
    interrupt();sunlight.close()
    panel.hidden=false;trigger.setAttribute('aria-expanded','true')
  }
  panel.querySelector('.section-title button').onclick=()=>close(true)
  buttons.forEach((button,i)=>button.onclick=()=>{
    interrupt();lights.scene(i);sunlight.setPeriod(lights.period);sync()
  })
  rows.forEach((row,i)=>{
    row.querySelector('button').onclick=()=>{interrupt();lights.toggle(i);sync()}
    row.querySelector('input').oninput=event=>{interrupt();lights.set(i,event.target.valueAsNumber);sync()}
  })
  node.querySelector('#allDark').onclick=()=>{interrupt();lights.power.forEach((_,i)=>lights.set(i,0));sync()}
  document.addEventListener('pointerdown',e=>{if(!node.contains(e.target))close()})
  document.getElementById('light').addEventListener('click',()=>close())
  node.addEventListener('keydown',e=>{
    if(e.code==='Escape'){e.stopPropagation();close(true)}
    if(e.target.type==='range' && e.code.startsWith('Arrow'))e.stopPropagation()
  })
  sync()
  return {
    close,
    time(period){lights.time(period);sync()},
    view(finished,mode){
      const returning=finished&&!lights.delivery
      lights.view(finished,mode)
      if(returning)sunlight.setPeriod(lights.period)
      sync()
    },
  }
}
