import {CultureScene} from './CultureScene';
import {Landscape,Detail} from './StoryDetails';
import {Tree} from './PaperTree';

const clay='#bb5240',cream='#fff0c8',ink='#294a4c',blue='#387199';
function Neighbour({x,flip=false}:{x:number;flip?:boolean}){
  return <g transform={'translate('+x+' 327) scale('+(flip?-1:1)+' 1)'}>
    <path d="M-19 0L-10-66H10L21 0Z" fill={flip?clay:ink}/>
    <path d="M-19 0L-10-66H8L0 0Z" fill={flip?'#ea8051':'#528384'}/>
    <path d="M-6-52L6-31L32-40" fill="none" stroke="#f1bb77" strokeWidth="9"/>
    <circle cy="-79" r="15" fill="#ffcc90"/><path d="M-14-68Q-29-102 8-95L18-84H-4Z" fill="#613e34"/>
    <circle cx="9" cy="-79" r="2" fill={ink}/>
  </g>
}
function Elevation({site,page}:{site:string;page:number}){
  if(site==='cinema')return <g>
    <path d="M225 282V111H266V79H494V111H535V282Z" fill="#edc591" stroke={cream} strokeWidth="7"/>
    {page<2?<>{[290,340,390,440].map(x=><g key={x}>
      <rect x={x} y="125" width="30" height="84" fill={page?ink:clay} stroke={cream} strokeWidth="6"/>
      <circle cx={x+15} cy="103" r="7" fill={ink}/></g>)}
      <path d="M305 282V228H455V282Z" fill={ink}/><path d="M270 218H490L508 235H252Z" fill={cream}/>
      {page===0&&<g transform="translate(165 158) rotate(-17)">
        <path d="M0 0H120V14Q102 27 120 40V55H0V40Q18 27 0 14Z" fill={clay}/>
        <text x="60" y="36" textAnchor="middle" fill={cream} fontSize="25">1944</text></g>}
    </>:<><path d="M247 282V112H513V282Z" fill={ink}/>
      <path d="M247 282V112H513V282L449 280Q500 161 380 147Q260 161 311 280Z" fill={clay}/>
      <path d="M355 149L308 270H456L406 149Z" fill="#ffd990" opacity=".8"/>
      <path d="M369 225V177L404 169V216" stroke={ink} strokeWidth="7" fill="none"/>
      <ellipse cx="360" cy="227" rx="13" ry="9" fill={ink}/><ellipse cx="395" cy="218" rx="13" ry="9" fill={ink}/></>}
  </g>
  if(site==='hospital')return page===0?<g>
    <path d="M121 257Q230 222 380 258T639 249L654 288H120Z" fill={blue}/>
    <path d="M258 222H504L458 264H303Z" fill="#804c31"/>
    <path d="M378 221V57L294 204H368M389 204V84L475 204Z" fill={cream}/>
    <path d="M380 57L446 69L380 82Z" fill={clay}/>
  </g>:<g fill="#eab969" stroke={cream} strokeWidth="5">
    <path d="M186 282V151H574V282Z"/><path d="M166 152L224 104H536L594 152Z" fill={clay}/>
    <path d="M326 282V126L380 84L434 126V282Z"/>
    <path d="M356 282V229A24 24 0 0 1 404 229V282Z" fill={ink}/>
    {[218,276,457,515].map(x=><path key={x} transform={'translate('+x+' 168)'} d="M0 0H26V37H0ZM0 55H26V92H0Z" fill={page===1?ink:'#fff5bb'}/>)}
    <path d="M380 134V179M357 156H403" stroke={ink} strokeWidth="12"/>
  </g>
  if(site==='panorama')return <g>
    <path d="M180 282V115L380 69L580 115V282Z" fill={page?clay:'#d4b28b'} stroke={cream} strokeWidth="6"/>
    <path d="M208 282V176H552V282Z" fill={ink}/>
    <text x="380" y="150" fontSize="31" fontWeight="bold" textAnchor="middle" fill={cream}>{page?'PANORAMA':'MERCO'}</text>
    {page===1&&[260,380,500].map((x,i)=><path key={x} transform={'translate('+x+' 180)'} d="M0 0L-59 100H59Z" fill={[cream,'#f8a132','#78c9c1'][i]} opacity=".77"/>)}
    {page===2&&<><path d="M291 279V193H469V279" fill="none" stroke={cream} strokeWidth="10"/>
      <path d="M291 279V193H469V279" fill="none" stroke={clay} strokeDasharray="15" strokeWidth="10"/>
      <circle cx="405" cy="238" r="21" fill="#ebaa3a" stroke={cream} strokeWidth="4"/></>}
  </g>
  if(site==='castle')return <g fill="#e1ad76" stroke="#986447" strokeWidth="3">
    <g transform={page===1?'rotate(32 430 280)':undefined}>
      {page<2&&<><path d="M321 263V70H346V89H370V70H393V89H417V70H443V263Z"/>
      <path d="M399 90H417V70H443V263H399Z" fill="#bd8355"/>
      <path d="M357 123V156M413 123V156" stroke={ink} strokeWidth="9"/></>}
    </g>
    {Array.from({length:11},(_,i)=><path key={i} transform={'translate('+(204+32*i)+' 282) scale(1 '+(page===2?.18+(i*7%5)*.09:1)+')'} d="M0 0V-97H19V-79H32V0Z"/>)}
    {page<2&&<path d="M353 282V237Q380 199 407 237V282" fill={ink}/>}
  </g>
  if(site==='market')return <>
    {page===2&&<path d="M169 276V136L266 94L366 136L470 94L580 136V276Z" fill="#dcab6e" stroke={cream} strokeWidth="8"/>}
    {[257,433].map(x=><g key={x} transform={'translate('+x+' 0)'}>
      <path d="M0 285V166H146V285" stroke="#824f35" strokeWidth="8" fill="none"/>
      <path d="M-7 231H154V286H-7Z" fill="#c98149"/>
      {Array.from({length:7},(_,i)=><path key={i} d="M0 0L9-46H29L22 0Q11 14 0 0" transform={'translate('+(i*22-4)+' 188)'} fill={i%2?cream:x===257?clay:ink}/>)}
    </g>)}
  </>
  const villa=site==='hall'||site==='rino',rino=site==='rino',chapel=site==='chapel';
  return <g stroke={cream} strokeWidth="5" fill={villa?rino?'#96bfd2':'#df897b':cream}>
    <path d="M245 282V149L380 92L515 149V282Z"/>
    <path d="M214 155L380 79L546 155Z" fill={clay}/>
    {(villa?[291,380,469]:[380]).map(x=><g key={x} transform={'translate('+x+' 0)'}>
      <path d="M-36 194V141L0 95L36 141V194Z"/>
      <path d="M-44 147L0 89L44 147" stroke={clay} strokeWidth="11" fill="none"/>
      <path d="M-15 183V155Q0 130 15 155V183Z" fill={ink}/>
      <path d="M-21 282V227Q0 193 21 227V282Z" fill={x===380&&page===2?ink:'#98533a'} stroke="#d4ab71"/>
    </g>)}
    {(rino||site==='mercy')&&<><path d="M211 281V98H286V281Z"/><path d="M199 98L248 20L297 98Z" fill={clay}/>
      <path d="M230 167V129Q248 99 266 129V167Z" fill={ink}/><path d="M248 120V167"/></>}
    {!villa&&<path d="M380 93V34M360 55H400" stroke="#cb9448" strokeWidth="10"/>}
    {chapel&&page>0&&[270,299,435,464].map(x=><path key={x} transform={'translate('+x+' 175)'} d="M0 0h27v80H0ZM0 40L14 17L27 40L14 63Z" fill={blue}/>)}
  </g>
}
export function LocalScene({site,page}:{site:string;page:number}){
  if(site==='arts'||site==='wine'||site==='hotel')return <CultureScene site={site} page={page}/>;
  return <>
    <svg viewBox="0 0 760 380" className="story-card story-far">
      <Landscape site={site} page={page}/>
    </svg>
    <svg viewBox="0 0 760 380" className="story-card story-middle">
      {page===1?<Detail site={site}/>:<Elevation site={site} page={page}/>}
      {page!==1&&!['panorama','cinema','hospital','market'].includes(site)&&<><Tree x={163} y={293} h={147}/><Tree x={595} y={288} h={198}/><Tree x={639} y={294} h={131}/></>}
    </svg>
    <svg viewBox="0 0 760 380" className="story-card story-near">
      {page!==1&&(page===2||site!=='hospital')&&<Neighbour x={210+page*32}/>}{page===2&&<Neighbour x={510} flip/>}
      {page!==1&&(site==='market'||site==='mercy'&&page===2)&&<g>
        {[354,371,388,405,363,380,397].map((x,i)=><circle key={i} cx={x} cy={i<4?293:280} r="10" fill={i%3?clay:'#ecad43'}/>)}
        <path d="M337 295H423L408 326H351Z" fill={page===1?blue:'#b47139'} stroke={cream} strokeWidth="4"/>
      </g>}
      {site==='rino'&&page!==1&&[0,1].map(i=><path key={i} transform={'translate('+(i?560:200)+' 315) scale('+(i?-1:1)+' 1)'} stroke={ink} strokeWidth="5" fill="none" d={page===2?'M0 0V-84':'M0 0V-84H81V0ZM21 0V-84M42 0V-84M63 0V-84'}/>)}
      {(site==='conceicao'||site==='chapel')&&<path d="M105 306Q322 288 385 322T665 304" fill="none" stroke={blue} strokeWidth="11"/>}
    </svg>
  </>
}
