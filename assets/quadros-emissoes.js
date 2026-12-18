// The portfolio ledger stays in its original vehicles. Only this dated presentation is grouped.
(()=>{
 const id=s=>document.getElementById(s);
 const fmt=(v,d=0)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
 const money=(c,d=0)=>(c<0?'-':'')+'R$\u00a0'+fmt(Math.abs(c)/100,d);
 const raw=c=>(c/100).toFixed(2);
 const sign=(cell,v)=>{cell.classList.remove('positive','negative');if(v)cell.classList.add(v>0?'positive':'negative');};
 const key=r=>r.veiculo.toLowerCase().replace(/ +/g,'-');
 const addRows=(tbody,items,fill)=>{
  const old=[...tbody.rows],template=old[0],firstKept=old.find(r=>r.classList.contains('total-row'));
  const next=items.map(item=>{const tr=template.cloneNode(true);fill(tr,item);return tr;});
  tbody.replaceChildren(...next,...old.slice(old.indexOf(firstKept)));
 };
 function render(){
  const comp=id('result-composition-values'),hist=id('history-head')?.closest('.table-card')?.querySelector('.card-head span');
  if(!comp?.rows.length||!comp.querySelector('.total-row'))return;
  const closing=window.confinaPorEmissao?.[id('date-selector')?.value];
  const available=!!closing?.plano && state.view==='gerencial';
  let box=id('confina-plano');
  if(available&&!box){
    box=document.createElement('div');
    box.id='confina-plano';
    box.innerHTML='<div class="plan-text"><strong></strong> <span></span></div><button type="button"></button>';
    id('summary-strip').before(box);
    box.querySelector('button').onclick=()=>{
      box.dataset.base=box.dataset.base==='sim'?'nao':'sim';
      window.confinaRefresh();
    };
  }
  if(box)box.hidden=!available;
  const plan=available&&box.dataset.base!=='sim';
  const p=plan?closing.plano:closing,active=Boolean(p),rows=p?.veiculos;
  if(available){
    box.querySelector('button').textContent=plan?'Ver fechamento de 16/12':'Ver plano de transferências';
    const b=box.querySelector('strong'),s=box.querySelector('span');
    b.textContent=plan?'Posição gerencial projetada':'Fechamento de 16/12/2026';
    const guarantee=rows.reduce((sum,r)=>sum+r.garantia,0);
    const debt=rows.reduce((sum,r)=>sum+r.funding,0);
    s.textContent=(plan?'Base de 16/12 com baixas de 17/12. As 13 transferências ainda não foram executadas. ':'Antes das baixas de 17/12 e das transferências. ')+
      'Cobertura: '+fmt(100*guarantee/debt,2)+'% | Excesso: '+money(guarantee-debt,2)+'. DATAGRO: 15/12.';
  }

  if(hist&&hist.dataset.baseCaption===undefined)hist.dataset.baseCaption=hist.textContent;
  if(hist)hist.textContent=hist.dataset.baseCaption+(active?' · Abertura histórica por veículo de origem':'');
  if(!active||comp.rows[0].dataset.paperId===key(rows[0]))return;
  const synthetic=id('result-table');
  const directRoll=new Map([...synthetic.querySelectorAll('tr[data-result-operation]')].map(r=>[r.dataset.resultOperation,Number(r.cells[4].dataset.resultRolling)]));
  addRows(comp,rows,(tr,r)=>{
   tr.dataset.paperId=key(r);tr.cells[0].textContent=r.veiculo;
   ['carteira','caixa','ativo','funding','sub'].forEach((k,i)=>{const cell=tr.cells[i+1];cell.textContent=money(r[k],2);cell.dataset.value=raw(r[k]);cell.classList.remove('positive','negative');if(k==='sub'||r[k]<0)sign(cell,r[k]);});
  });
  addRows(id('cash-table'),rows,(tr,r)=>{tr.cells[0].textContent=r.veiculo;tr.cells[1].textContent=money(r.caixa);});
  addRows(synthetic,rows,(tr,r)=>{
   tr.dataset.resultOperation=key(r);tr.cells[0].textContent=r.veiculo.startsWith('CPRF')?'BTG':'Ceres';tr.cells[1].textContent=r.veiculo;
   tr.cells[2].textContent=money(r.sub);sign(tr.cells[2],r.sub);
   const day=tr.cells[3],rolling=tr.cells[4];day.textContent=money(r.resultadoDia);day.dataset.resultDay=raw(r.resultadoDia);sign(day,r.resultadoDia);
   const source=({'CPRF 100MM':'confina-cprf-100','CPRF 50MM':'confina-cprf-50','CPRF 50MM - CRA 42':'confina-cra-42-50'})[r.veiculo];
   if(source){const v=directRoll.get(source);if(!Number.isFinite(v))throw Error('21 DU: '+source);rolling.dataset.resultRolling=v.toFixed(2);rolling.textContent=money(Math.round(v*100));sign(rolling,v);}
   else{delete rolling.dataset.resultRolling;sign(rolling,0);rolling.textContent='N/D';rolling.title='Série de 21 dias úteis não conciliada por emissão. O rendimento permanece no total.';}
  });
  const rowFor=(r,outside=false)=>{
   const h=r.cabecasPorStatus,v=r.valorPorStatus, cashCoverage=(r.caixaElegivel||0)/100;
   const coverageValue=roundMoney((v[0]+v[1]+v[2]+v[3])/100+cashCoverage);
   const fundingBalance=(r.funding||0)/100;
   const guarantee={receivablesMode:true,totalHeads:h[0],totalWeightKg:r.pesoVivoKg,value:v[0]/100,
     transitHeads:h[3],transitValue:v[3]/100,transitWeightKg:0,
     purchasedTransitHeads:h[1]+h[2],purchasedTransitWeightKg:0,purchasedTransitValue:(v[1]+v[2])/100,
     cashCoverage,coverageValue,fundingBalance,hasFunding:fundingBalance>0,coverage:fundingBalance?coverageValue/fundingBalance:0,
     surplus:roundMoney(coverageValue-fundingBalance),lots:h[0]?[{}]:[],transitLots:h[3]?[{}]:[],purchasedTransitLots:h[1]+h[2]?[{}]:[]};
   return {operation:{id:key(r),shortName:r.veiculo,biologicalOnly:outside},guarantee};
  };
  const covered=rows.map(r=>rowFor(r));
  const total={operation:{id:'controlled-total',shortName:'TOTAL dos veículos controlados'},guarantee:aggregateManagementGuarantees(covered)};
  for(const [target,print] of [['guarantee-management-table',false],['guarantee-management-print-table',true]]){
    const table=id(target),heading=table.querySelector('.guarantee-outside-heading');
    const other=p.outros? p.outros.filter(r=>r.cabecasPorStatus.some(Boolean)).map(r=>managementGuaranteeRow(rowFor(r,true),{print,outside:true})).join(''):
      [...table.querySelectorAll('.guarantee-outside-row')].map(tr=>tr.outerHTML).join('');
    const divider=heading?.outerHTML||'<tr class="guarantee-outside-heading"><td colspan="'+(print?10:13)+'">Fora da cobertura dos papéis</td></tr>';
    table.innerHTML=covered.map(r=>managementGuaranteeRow(r,{print})).join('')+
      managementGuaranteeRow(total,{print,total:true})+(other?divider+other:'');
  }
  if(available){
   const total=k=>rows.reduce((s,r)=>s+r[k],0);
   const totals=[total('carteira'),total('caixa'),total('ativo'),total('funding'),total('sub')];
   const cells=comp.querySelector('.total-row').cells;
   totals.forEach((value,i)=>{
     const cell=cells[i+1];cell.textContent=money(value,2);cell.dataset.value=raw(value);
     if(i===4)sign(cell,value);
   });
   [...id('cash-table').rows].slice(0,rows.length).forEach((tr,i)=>tr.cells[1].textContent=money(rows[i].caixa,2));
   id('cash-table').querySelector('.total-row').cells[1].textContent=money(totals[1],2);
   const sr=synthetic.querySelector('.total-row').cells[1];
   sr.textContent=money(totals[4]);sign(sr,totals[4]);
   if(plan){
    const cards=id('summary-strip').querySelectorAll('article');
    [totals[1],totals[0],totals[3],totals[4],total('ganhoSZ')].forEach((v,i)=>{
      cards[i].querySelector('strong').textContent=money(v,i===4?2:0);
    });
    cards[4].querySelector('span').textContent='Ganho de Stefan em 17/12';
    sign(cards[4].querySelector('strong'),total('ganhoSZ'));
    cards[4].querySelector('small').textContent='CRA 65';
    cards[5].querySelector('span').textContent='Resultado em 21 d.u. até 16/12';
    id('management-date').textContent='Projeção de caixa e sub após as transferências. Histórico e risco até 16/12.';
    if(nodes.resultCurrentHead)nodes.resultCurrentHead.textContent='Sub projetada';
   }
   for(const target of ['guarantee-management-table','guarantee-management-print-table']){
     const coveredRows=id(target).querySelectorAll('tr[data-guarantee-scope="controlled"]');
     coveredRows.forEach((tr,i)=>{
       const x=rows[i]||{garantia:total('garantia'),funding:totals[3]};
       if(x.funding)tr.cells[tr.cells.length-3].textContent=fmt(100*x.garantia/x.funding,2)+'%';
     });
   }
  }

 }
 const comp=id('result-composition-values');
 if(comp){new MutationObserver(render).observe(comp,{childList:true});render();}
})();
