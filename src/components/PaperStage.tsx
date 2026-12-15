import {LocalScene} from './LocalScene';
import {Tree} from './PaperTree';
import {FoundingScene} from './FoundingScene';
function Figure({lady=false,king=false}:{lady?:boolean;king?:boolean}){
  return <g strokeLinejoin="round">
    <path d="M-39 0L-23-94Q-9-112 14-99L38 0Z" fill={lady?'#a43d3b':'#193d45'}/>
    <path d="M-36 0L-4-95L19-89L33 0Z" fill={lady?'#e78757':'#326e70'}/>
    <path d="M-12-98L-8-118H9L13-94L3-78Z" fill="#d89c70"/>
    <path d="M-20-125L-11-143L15-139L19-126L25-119L20-117L18-106L6-101L-9-106Z" fill="#ffd7a3"/>
    <path d="M-18-109L-25-132L-14-148L9-150L23-139L19-131L1-133L-9-116Z" fill="#503833"/>
    <circle cx="13" cy="-123" r="1.7" fill="#42342d"/>
    {lady?<path d="M-11-147Q-36-142-32-106L-49-69L-21-76L0-127L20-136L13-145Z" fill="#fff0cb"/>:
      <path d="M-7-119L5-110L20-114L18-102L8-96L-6-104Z" fill="#683d2c"/>}
    {(lady||king)&&<path d="M-19-143L-24-161L-10-153L-2-167L7-154L21-162L17-144Z" fill="#efb44f" stroke="#ffe0a2" strokeWidth="2"/>}
    <path d="M-25-90L-6-85L8-59L34-65L36-50L-4-43Z" fill={lady?'#bd4a3e':'#254e5b'}/>
    <path d="M34-63L44-67L49-60L36-53Z" fill="#ffce91"/>
    <path d="M-21-89L0-73L16-91M-35-5H36M31-65L34-50" fill="none" stroke="#f8ce84" strokeWidth="3"/>
    <circle cy="-73" r="5" fill="#e2a138"/>
  </g>
}
function Tomb(){
  return <g stroke="#94623e" strokeWidth="2" fill="#f3d9a8">
    <path d="M3 0H212L226 10H16V72H3ZM18 71L10 88H47L50 71M175 71V88H208L204 71" fill="#c29465"/>
    <path d="M15 10H226V70H15Z"/>
    <path d="M0 0H218L232 9H12ZM10 15H232V22H10ZM9 64H230V73H9Z" fill="#fff2cc"/>
    {Array.from({length:7},(_,i)=><g key={i} transform={'translate('+(21+i*29)+' 24)'}>
      <path d="M0 35V14Q0 6 12 0Q24 6 24 14V35Z" fill="#bb865a"/>
      <path d="M6 34L10 20L5 16L12 10L19 16L14 20L19 34" stroke="none"/>
    </g>)}
    <path d="M15 0V-21H65V0M38-8Q65-26 106-19L189-10L206 0H38Z"/>
    <path d="M31-2L23-20L42-29L51-24L57-25L62-15L51-5Z" fill="#fff2cc"/>
    <path d="M26-3L13-9L20-14L11-20L30-24Z" fill="#f0c271"/>
    <path d="M70-13L95-31L110-25L102-17L78-4" fill="#ffebbc"/>
  </g>
}
export function PaperStage({page,founding,site}:{site?:string;page:number;founding:boolean}){
  const outside=page<3;
  return <div className={'paper-stage scene-'+page} aria-hidden="true">
    <svg viewBox="0 0 760 380" className="story-base">
      <path d="M380 297L74 245L4 334L365 376H393L756 334L686 245Z" fill="#ae7350" stroke="#593d31" strokeWidth="6"/>
      <path d="M380 292L69 239L4 321L365 367H393L756 321L691 239Z" fill="#e5b681" stroke="#ffedc5" strokeWidth="6"/>
      <path d="M380 292L69 239L4 321L365 367Z" fill="#fff1d2"/>
      <path d="M380 292L691 239L756 321L395 367Z" fill="#fbe4b7"/>
      <path d="M380 294V368" stroke="#80563e" strokeWidth="3"/>
    </svg>
    {site?<LocalScene site={site} page={page}/>:founding?<FoundingScene page={page}/>:<>
    <svg viewBox="0 0 760 380" className="story-card story-far">
      <path d="M75 282V178Q380-137 685 178V282Z" fill={page===2?'#304757':outside?'#ffcd84':'#244953'} stroke="#ffe7bc" strokeWidth="5"/>
      <circle cx={page===2?430:380} cy="115" r="50" fill="#fff1c6"/>
      {outside?<g>
        <path d="M68 209L174 139L254 165L310 146L413 193L540 111L682 177V270H68Z" fill="#987056"/>
        <path d="M114 246V154H147V116H189V167H225V134H253V180H295V246M483 235V157H528V114H582V151H626V235" fill="#ffe2ae"/>
        <path d="M135 116L167 77L201 116M212 135L239 104L265 135M517 115L556 71L594 115" fill="#aa4736"/>
        {[158,175,236,540,558,576].map(x=><path key={x} d={'M'+x+' 128v13'} stroke="#704539" strokeWidth="7"/>)}
        <path d="M60 270V185Q218 159 358 221Q564 124 700 201V270Z" fill="#547263"/>
      </g>:<g>
        {[167,380,593].map(x=><g key={x} transform={'translate('+x+' 0)'}>
          <path d="M-100 270V183Q-100 120 0 49Q100 120 100 183V270" fill="#234350" stroke="#f1d8a4" strokeWidth="17"/>
          <path d="M-84 270V183Q-84 123 0 69Q84 123 84 183V270" fill="none" stroke="#b48158" strokeWidth="6"/>
          <circle cy="162" r="41" fill="#a55341" stroke="#f6ce89" strokeWidth="6"/>
          {Array.from({length:8},(_,i)=><ellipse key={i} cx="0" cy="142" rx="8" ry="15" transform={'rotate('+i*45+' 0 162)'} fill="#ffdfa1"/>)}
          <path d="M-106 270H106" stroke="#cf9962" strokeWidth="18"/>
        </g>)}
      </g>}
    </svg>
    <svg viewBox="0 0 760 380" className="story-card story-middle">
      {outside?<g>
        {[92,143,190,554,619,669].map((x,i)=><Tree key={x} x={x} y={290} h={[149,207,120,125,223,174][i]}/>)}
        <path d="M60 298L79 249L269 229L515 247L674 222L704 300Z" fill="#80905a"/>
        <path d="M411 236Q298 253 387 280T301 345L433 351Q529 313 411 278T433 236" fill="#619899" stroke="#ffecbe" strokeWidth="4"/>
      </g>:<path d="M45 311L92 245H668L715 311L380 339Z" fill="#d9b17a"/>}
      {page<4&&<g transform={page===3?'translate(246 311)':'translate(273 301)'}><Figure king={page===3}/></g>}
      {page===1&&<g transform="translate(487 301) scale(-1 1)"><Figure lady/></g>}
      {page===2&&<path d="M435 277Q491 232 533 284L470 298Z" fill="#fff4d8"/>}
      {page===3&&<g transform="translate(364 236)"><Tomb/></g>}
    </svg>
    <svg viewBox="0 0 760 380" className="story-card story-near">
      {page===1&&<g className="paper-letter"><path d="M349 272H411V311H349Z" fill="#fff5da" stroke="#be7a4d" strokeWidth="2"/><path d="M349 272L380 296L411 272" fill="#ebcd93"/><circle cx="380" cy="294" r="6" fill="#af3129"/></g>}
      {page===2&&[132,247,354,497,614].map(x=><circle key={x} className="paper-snow" cx={x} cy={70+x%90} r="5" fill="#ffefdb" style={{animationDelay:-x/100+'s'}}/>)}
      {page===4&&<>
        <g transform="translate(93 228)"><Tomb/></g>
        <g transform="translate(667 228) scale(-1 1)"><Tomb/></g>
        <path d="M380 270Q321 224 349 212Q368 204 380 225Q392 204 411 212Q439 224 380 270" fill="#bb4736" stroke="#ffe2a2" strokeWidth="4"/>
      </>}
    </svg>
    </>}
  </div>
}
