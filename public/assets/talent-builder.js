import {guildIcon} from './icons.js?v=theme-3';
import {planControls} from './public-plans.js?v=2';

export function validRanks(trees,ranks){
  const nodes=trees.flatMap(tree=>tree[3]);
  if(!Array.isArray(ranks)||ranks.length!==nodes.length||ranks.some((v,i)=>!Number.isInteger(v)||v<0||v>nodes[i][4]))return false;
  if(ranks.reduce((a,b)=>a+b,0)>51)return false;
  const points=new Map(nodes.map(([id],i)=>[id,ranks[i]]));
  return trees.every(([, , ,tree])=>tree.every(([id,,row,,,,,requires=[]])=>{
    if(!points.get(id))return true;
    const earlier=tree.reduce((sum,[key,,tier])=>sum+(tier<row?points.get(key):0),0);
    return earlier>=row*5 && requires.every(([key,min])=>points.get(key)>=min);
  }));
}

export function builder(layout){
  const el=id=>document.getElementById(id);
  const list=document.querySelector('.character-talent-trees');
  const picker=el('talentClass'),refund=el('refund'),detail=el('talentDetail');
  let activeClass,trees,nodes,ranks,buttons,totals;
  function preview(index,change){
    const next=ranks.slice();next[index]+=change;
    return validRanks(trees,next)?next:null;
  }
  function describe(index){
    const [,name,row,,max,,descriptions]=nodes[index];
    const value=ranks[index];
    const prefix=value===max?'Max rank':preview(index,1)?'Next rank':'Requires '+row*5+' points in earlier tiers and all prerequisites';
    detail.textContent=name+' · '+value+'/'+max+' · '+prefix+' — '+(descriptions[Math.min(value,max-1)]||'');
  }
  function draw(){
    el('planStatus').replaceChildren();
    const total=ranks.reduce((a,b)=>a+b,0);
    el('points').textContent=activeClass+' · '+total+' / 51 points · '+(51-total)+' available';
    let i=0;
    trees.forEach((tree,t)=>{
      const start=i;i+=tree[3].length;
      totals[t].textContent=ranks.slice(start,i).reduce((a,b)=>a+b,0);
    });
    buttons.forEach((button,index)=>{
      const [,name,,,max]=nodes[index],rank=ranks[index];
      button.dataset.state=rank===max?'maxed':rank?'learned':preview(index,1)?'available':'locked';
      button.lastChild.textContent=rank+'/'+max;
      button.setAttribute('aria-label',name+', rank '+rank+' of '+max);
    });
  }
  function change(i,delta){
    const next=preview(i,delta);
    if(!next){detail.textContent=delta<0?'Remove dependent talents first or choose a talent with points.':'Check the rank limit, available points, earlier tiers and prerequisites.';return;}
    ranks=next;draw();describe(i);
  }
  function open(plan){
    const className=plan?plan.className:'Priest';
    if(!Object.hasOwn(layout,className))throw Error('Unknown class');
    const data=layout[className];
    if(typeof plan?.digits==='string'){
      const count=data.reduce((n,tree)=>n+tree[3].length,0);
      plan={className,ranks:Array.from(plan.digits.padEnd(count,'0'),Number)};
    }
    if(plan&&!validRanks(data,plan.ranks))throw Error('Invalid allocation');
    activeClass=className;
    for(const choice of picker.children)choice.setAttribute('aria-pressed',String(choice.value===className));
    trees=data;nodes=trees.flatMap(tree=>tree[3]);
    ranks=plan?plan.ranks.slice():nodes.map(()=>0);
    buttons=[];totals=[];list.replaceChildren();
    detail.textContent='Click to add points. Right-click or select Remove to refund them.';
    for(const [name,,,tree] of trees){
      const card=document.createElement('section');card.className='character-talent-tree';
      const title=document.createElement('h4'),total=document.createElement('span');
      total.className='character-talent-points';totals.push(total);title.append(name,total);
      const grid=document.createElement('div');grid.className='character-talent-grid';
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 400 700');svg.classList.add('character-talent-connections');grid.append(svg);
      for(const [,label,row,col,,icon,,requires=[]] of tree){
        for(const [key] of requires){
          const parent=tree.find(entry=>entry[0]===key);if(!parent)continue;
          const path=document.createElementNS(svg.namespaceURI,'path');
          path.setAttribute('d','M'+(parent[3]*100+50)+' '+(parent[2]*100+50)+' V'+(row*100+50)+' H'+(col*100+50));svg.append(path);
        }
        const button=document.createElement('button'),image=document.createElement('img');
        button.className='character-talent-node';button.style.gridArea=(row+1)+' / '+(col+1);
        button.title=label;image.alt=label;image.src='https://wow.zamimg.com/images/wow/icons/medium/'+icon+'.jpg';
        button.append(image,document.createElement('span'));
        const i=buttons.length;buttons.push(button);
        button.onfocus=button.onmouseenter=()=>describe(i);
        button.onclick=()=>change(i,refund.getAttribute('aria-pressed')==='true'?-1:1);
        button.oncontextmenu=e=>{e.preventDefault();change(i,-1);};
        grid.append(button);
      }
      card.append(title,grid);list.append(card);
    }
    draw();
  }
  const drafts=new Map();
  for(const name of Object.keys(layout)){
    const choice=document.createElement('button');
    choice.type='button';
    choice.title=choice.value=name;
    choice.setAttribute('aria-label',name);
    choice.append(guildIcon('class',name));
    choice.onclick=()=>{
      if(!activeClass||activeClass===name)return;
      drafts.set(activeClass,ranks);
      open({className:name,ranks:drafts.get(name)||layout[name].flatMap(tree=>tree[3].map(()=>0))});
    };
    picker.append(choice);
  }
  refund.onclick=()=>refund.setAttribute('aria-pressed',String(refund.getAttribute('aria-pressed')!=='true'));
  el('resetRanks').onclick=()=>{ranks.fill(0);draw();detail.textContent='All points refunded.';};
  planControls('talent',()=>({className:activeClass,ranks:ranks.slice()}),open,{shareOnly:true});
}
