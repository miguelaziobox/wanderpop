import {rooms,discoveryCount,type Progress} from './layout';

export function Collection({data,en,go}:{data:Progress;en:boolean;go?:(id:number)=>void}){
  const done=data.finished.length===rooms.length;
  return <div className="abbey-collection">
    <strong>{done?(en?'★ Little Monastery Explorer':'★ Pequeno Explorador do Mosteiro'):(en?'Monastery passport':'Passaporte do Mosteiro')}</strong>
    <p>{data.visited.length}/10 {en?'visited':'visitas'} · {data.finished.length}/10 {en?'stories':'histórias'} · {data.finds.length}/{discoveryCount} {en?'finds':'descobertas'}</p>
    <div>{rooms.map((r,i)=>{
      const earned=data.finished.includes(i);
      return <button key={i} disabled={!go} onClick={()=>go?.(i)} className={earned?'complete':data.visited.includes(i)?'seen':''}>
        <i aria-hidden="true">{r[2]}</i>
        {r[en?1:0]} {earned?'★':data.visited.includes(i)?'✓':''}
      </button>
    })}</div>
  </div>
}
