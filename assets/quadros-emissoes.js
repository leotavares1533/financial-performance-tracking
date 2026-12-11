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
  const p=window.confinaPorEmissao?.[id('date-selector')?.value], active=Boolean(p), rows=p?.veiculos;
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
 }
 const comp=id('result-composition-values');
 if(comp){new MutationObserver(render).observe(comp,{childList:true});render();}
})();
