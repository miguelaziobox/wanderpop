import {Tree} from './PaperTree';

function Monk({x,y,flip=false}:{x:number;y:number;flip?:boolean}){
  return <g transform={'translate('+x+' '+y+') scale('+(flip?-1:1)+' 1)'}>
    <path d="M-21-83L-28-118Q-13-158 12-135L25-114L14-84L39 0H-39Z" fill="#d2af80"/>
    <path d="M-20-87L9-96L34-4H-35Z" fill="#fff5d8"/>
    <path d="M-17-89L10-91L18-6H-6Z" fill="#3c4239"/>
    <path d="M-20-106Q-20-142 10-131L19-114L24-110L18-107L16-96L-4-91Z" fill="#efb880"/>
    <path d="M-21-112Q-27-134-14-127L15-122L18-117L-5-117L-11-106Z" fill="#704f37"/>
    <path d="M-10-109L4-99L17-102L12-83L-4-90Z" fill="#74563b"/>
    <circle cx="10" cy="-112" r="2" fill="#2b372e"/>
    <path d="M-24-87L-2-82L6-61L38-68L42-48L-7-39Z" fill="#ebd5a5"/>
    <path d="M37-66L49-68L52-59L40-54Z" fill="#dd9c65"/>
  </g>
}

function Charter(){
  return <g transform="translate(380 181) rotate(-5)">
    <path d="M-110-92H114L97 92H-121Z" fill="#ffefc3" stroke="#ad7343" strokeWidth="3"/>
    <path d="M-108-91Q-132-100-111-113H119Q139-98 115-91ZM-120 94Q-142 83-116 72H92Q74 85 98 94Z" fill="#eac588" stroke="#a56b3b" strokeWidth="3"/>
    <path d="M-22-67L-13-56H10L21-67L14-44H-16Z" fill="#c08926"/>
    <text x="0" y="-8" textAnchor="middle" fontFamily="Georgia" fontSize="33" fontWeight="bold" fill="#77432d">1153</text>
    {Array.from({length:5},(_,i)=><path key={i} d={'M-79 '+(8+11*i)+'q28-6 55 0t'+(i===4?30:87)+' 0'} stroke="#ac8050" fill="none" strokeWidth="3"/>)}
    <g className="royal-seal">
      <path d="M43 69L27 135L45 128L54 141L68 76" fill="#a4362a"/>
      <circle cx="54" cy="82" r="27" fill="#993424" stroke="#c45539" strokeWidth="5"/>
      <path d="M38 74L47 79L54 69L61 79L70 74L65 92H43Z" fill="#ffcf78"/>
    </g>
  </g>
}

function Arch({x,building=false}:{x:number;building?:boolean}){
  return <g transform={'translate('+x+' 0)'}>
    {[-1,1].map(side=><g key={side} transform={'scale('+side+' 1)'}>
      <path d="M77 302V166H103V302Z" fill="#d1ac77"/>
      <path d="M80 302V166H93V302Z" fill="#ffeac1"/>
      {[190,220,250,280].map(y=><path key={y} d={'M77 '+y+'h26'} stroke="#ab7f55" strokeWidth="2"/>)}
      <path d="M70 297H109V310H70ZM69 155H108V172H69Z" fill="#f3ce91" stroke="#a67248" strokeWidth="2"/>
      <g className={building?'rising-stone':''}>
        <path d="M0 39Q101 87 103 154H76Q73 105 0 69Z" fill="#ffedc5" stroke="#b48b5c" strokeWidth="2"/>
        <path d="M15 72L26 54M42 92L58 75M59 111L80 96M71 134L95 122" stroke="#ba8c59" strokeWidth="2"/>
      </g>
    </g>)}
    <path className={building?'keystone':''} d="M-15 37L0 29L15 37L9 72H-9Z" fill="#eab866" stroke="#956135" strokeWidth="2"/>
  </g>
}

export function FoundingScene({page}:{page:number}){
  const church=page===4;
  return <>
    <svg viewBox="0 0 760 380" className="story-card story-far">
      <path d="M68 280V180Q380-139 692 180V280Z" fill={church?'#315457':'#89b7b2'} stroke="#fff1ce" strokeWidth="5"/>
      {!church&&<>
        <circle cx="482" cy="123" r="68" fill="#ffdf91"/>
        <path d="M86 218L179 133L273 163L411 98L593 185L666 150V268H86Z" fill="#577c69"/>
        <path d="M70 209Q173 106 357 215Q584 112 690 185V290H70Z" fill="#90a65d"/>
        <path d="M62 258L273 192L578 260L691 228V289H62Z" fill="#d2a951"/>
        <path d="M218 83q12-8 22 5q8-11 20-7M270 65q10-6 17 4q6-10 15-6" fill="none" stroke="#334d41" strokeWidth="3"/>
        {[97,145,611,662].map((x,i)=><Tree key={x} x={x} y={290} h={[149,187,190,135][i]}/>)}
      </>}
      {church&&[190,380,570].map(x=><g key={x} transform={'translate('+x+' 0)'}>
        <path d="M-80 277V146Q-78 102 0 50Q78 102 80 146V277Z" fill="#456361"/>
        {[-38,0,38].map(dx=><path key={dx} transform={'translate('+dx+' '+(dx?28:0)+')'} d="M-13 228V146Q-13 125 0 110Q13 125 13 146V228Z" fill="#fff3ba" stroke="#d4ab69" strokeWidth="5"/>)}
      </g>)}
    </svg>
    <svg viewBox="0 0 760 380" className="story-card story-middle">
      {page===1&&<Charter/>}
      {page===2&&<>
        <path d="M69 287L252 204L607 236L674 291L393 337Z" fill="#9ea857"/>
        {[0,1,2,3].map(i=><path key={i} d={'M'+(211+i*39)+' 226l-103 61M'+(458+i*42)+' 246l52 48'} stroke="#567548" strokeWidth="11"/>)}
        <path d="M379 165C280 214 508 240 379 287L310 336" stroke="#fff1ca" strokeWidth="33" fill="none"/>
        <path d="M379 165C280 214 508 240 379 287L310 336" stroke="#347e81" strokeWidth="25" fill="none"/>
        <path className="paper-current" d="M379 165C280 214 508 240 379 287L310 336" stroke="#a3e4dc" strokeWidth="4" strokeDasharray="15 18" fill="none"/>
        <path d="M472 210V141H571V210Z" fill="#ffe9ba"/>
        <path d="M458 145L510 94L584 145Z" fill="#ad5735"/>
        <path d="M495 210V180Q509 154 523 180V210" fill="#794835"/>
      </>}
      {page===3&&<>
        <path d="M216 299V82M254 299V82M500 299V82M543 299V82M186 134H568M201 210H561M211 294L265 142M544 290L492 141" stroke="#8a512e" strokeWidth="9" fill="none"/>
        <Arch x={380} building/>
      </>}
      {church&&<>
        <path d="M53 309L196 250H564L707 309L380 354Z" fill="#dab079"/>
        {[190,380,570].map(x=><Arch key={x} x={x}/>)}
        <path className="church-light" d="M365 125L185 306L402 334L394 125Z" fill="#fff3be" opacity=".53"/>
      </>}
    </svg>
    <svg viewBox="0 0 760 380" className="story-card story-near">
      <Monk x={page===1?202:page===2?225:page===3?173:304} y={310}/>
      {page!==2&&<Monk x={church?456:564} y={312} flip/>}
      {page===3&&[0,1,2].map(i=><path key={i} transform={'translate('+(390+i*51)+' 282)'} d="M0 0H48V28H0ZM0 0L10-9H58L48 0M48 0L58-9V19L48 28" fill="#ffdfaa" stroke="#a3734c" strokeWidth="2"/>)}
    </svg>
  </>
}
