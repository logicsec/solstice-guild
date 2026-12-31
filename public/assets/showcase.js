const tabs = [...document.querySelectorAll('#tabs button')];
tabs.forEach(tab => tab.onclick = () => {
  for (const button of tabs) {
    button.setAttribute('aria-pressed',String(button===tab));
    document.getElementById(button.getAttribute('aria-controls')).hidden = button!==tab;
  }
});

(()=>{
const hero=document.querySelector('.macwall-home .home-banner')
const canvas=document.createElement('canvas')
canvas.className='solar';canvas.setAttribute('aria-hidden','true');hero.prepend(canvas);document.documentElement.classList.add("js-ready")
const c=canvas.getContext('2d'),toggle=document.querySelector('#motion')
if(!c)return;
toggle.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches
let t=0,last=0,id,w,h
const {sin,cos,PI}=Math
function paint(now){
 if(last)t+=Math.min(80,now-last)/1000
 last=now
 c.clearRect(0,0,w,h)
 c.globalCompositeOperation='lighter'
 const small=w<770
 const x=w*(small?.39:.23),y=h*(small?.87:.875),r=Math.max(w*.62,h*1.5)
 c.save();const px=x-.14*r,py=y+.012*r;c.translate(px,py);c.rotate(small?.41:.53);c.translate(-px,-py);const pulse=.5+.5*sin(t*.83)
 const halo=c.createRadialGradient(x,y+r,0,x,y+r,r+h*.66)
 for(const [d,a] of [[-r,0],[-h*.22,.01],[-20,.09],[0,.55],[6,.19],[35,.08],[h*.66,0]])halo.addColorStop((r+d)/(r+h*.66),'rgba(255,124,10,'+a+')')
 c.fillStyle=halo;c.fillRect(-w,-h,3*w,3*h)
 function glow(X,Y,R,A){
 const g=c.createRadialGradient(X,Y,0,X,Y,R)
 g.addColorStop(0,'rgba(255,190,67,'+A+')');g.addColorStop(.15,'rgba(255,133,0,'+A*.45+')');g.addColorStop(1,'rgba(255,90,0,0)')
 c.fillStyle=g;c.fillRect(X-R,Y-R,2*R,2*R)
 }
 const origin=x-.14*r+.014*r*sin(t*.4),base=y+.012*r
 glow(origin,base,h*.46,.26+pulse*.12)
 glow(origin,base,h*.095,.6)
 c.beginPath();c.arc(x,y+r,r,PI,2*PI);c.strokeStyle='#ffcf7680';c.lineWidth=1;c.stroke()
 for(let i=0;i<42;i++){
 const a=i/42,phase=t*.52+a*1.4
 const reach=h*(small?.48:.85)*(.19+.26*a+.055*sin(phase))
 c.beginPath()
 c.moveTo(origin+sin(i)*7,base)
 c.bezierCurveTo(origin-reach*(.68+.2*sin(phase)),base-reach*(1.45+.22*cos(phase)),origin+reach*(.38+.5*cos(phase)),base-reach*(1.62+.32*sin(phase)),x+.05*r+a*.09*r,y+.009*r)
 c.lineWidth=i%5===0?4:.8
 c.strokeStyle=i%5===0?'#ff790308':'#ff9c071a';c.stroke()
 }
 for(let i=0;i<72;i++){
 const f=(t*(.042+.025*sin(i))+i*.618)%1
 const X=origin+sin(7*i)*h*.7+f*h*.18,Y=base-h*.73*f
 glow(X,Y,1.4+2*(1+sin(i)),.52*sin(PI*f)**2)
 }
 c.restore();if(toggle.checked)id=requestAnimationFrame(paint)
}
function start(){cancelAnimationFrame(id);last=0;paint(performance.now())}
toggle.onchange=start
new ResizeObserver(()=>{
 w=hero.clientWidth;h=hero.clientHeight
 const d=Math.min(devicePixelRatio,1.5)
 canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0);start()
}).observe(hero)
})()
