import {Landscape} from './StoryDetails';
import {Tree} from './PaperTree';

const ink='#263f41',wine='#80374a',red='#bc5039',gold='#efa741',cream='#fff0ce',oak='#b87945',blue='#53898d';
const row=(n:number)=>Array.from({length:n},(_,i)=>i);
function Barrel({x,y,size=1}:{x:number;y:number;size?:number}){
  return <g transform={`translate(${x} ${y}) scale(${size})`} stroke={ink} strokeWidth="4">
    <path d="M-50 -40Q-63 0 -50 40H45Q60 0 45 -40Z" fill={oak}/>
    {[-33,-7,22].map(a=><path key={a} d={`M${a} -40q-18 40 0 80`} strokeWidth="8" fill="none"/>)}
    <ellipse cx="42" rx="26" ry="40" fill="#e8aa66"/><path d="M34 -36v72m15 -74v76" stroke={oak}/><circle cx="45" cy="12" r="4" fill={ink}/>
  </g>
}
function Grapes(){
  return <g className="paper-letter" stroke={cream} strokeWidth="3">
    <path d="M0 5Q-4 -46 41 -59" stroke={ink} fill="none" strokeWidth="10"/>
    <path d="M-2 -12Q-44 -71 -98 -27Q-47 20 -2 -12M0 -4Q45 -57 82 -18Q56 24 0 -4" fill="#73864a"/>
    {row(4).map(j=>row(4-j).map(i=><circle key={i} cx={(i-(3-j)*.5)*29} cy={j*25+8} r="18" fill={[wine,'#984c56','#57334c'][(i+j)%3]}/>))}
  </g>
}
function Arts({page}:{page:number}){
  if(page===0)return <>
    <path d="M170 287V139L286 69L397 139V287Z" fill={cream}/>
    <path d="M150 143L286 55L423 143H380L286 88L192 143Z" fill={red}/>
    <path d="M223 285V217A64 64 0 0 1 351 217V285Z" fill={ink}/>
    <Barrel x={340} y={247}/><Barrel x={482} y={238} size={1.3}/>
  </>;
  if(page===1)return <>
    <path d="M181 66H577V284H181Z" fill={ink}/>
    <path d="M217 72H334L622 281H308Z" fill="#fbe1a2" className="church-light"/>
    <path d="M287 277L578 266L515 243L367 245Z" fill="#5f453b" opacity=".8"/>
    <g className="rising-stone">
      <path d="M293 268L375 68L420 147L362 268Z" fill={red}/>
      <path d="M375 68L471 259L420 268L387 211L420 147Z" fill={gold}/>
      <circle cx="356" cy="178" r="37" fill={blue} stroke={cream} strokeWidth="8"/>
    </g>
  </>;
  return <>
    <path d="M157 280V105H605V280Z" fill={cream}/>
    <path d="M149 99H611M163 98L228 45L305 98L380 45L455 98L532 45L600 98" fill="none" stroke={ink} strokeWidth="11"/>
    {[199,331,463].map((x,i)=><g key={x} transform={'translate('+x+' 129)'}>
      <rect width="99" height="112" fill={[wine,blue,gold][i]} stroke={oak} strokeWidth="8"/>
      <circle cx="63" cy="38" r="20" fill={cream}/>
      <path d="M4 88L34 50L60 79L94 56V108H4Z" fill={[red,ink,wine][i]}/>
    </g>)}
  </>;
}
function Wine({page}:{page:number}){
  if(!page)return <>
    {row(8).map(i=><path key={i} d={`M${103+i*79} 286L${288+i*27} 125`} stroke="#869342" strokeWidth="23" strokeDasharray="22 3"/>)}
    <path d="M404 228V116L493 66L581 116V228Z" fill={cream}/>
    <path d="M390 119L493 52L596 119Z" fill={red}/><circle cx="493" cy="96" r="12" fill={ink}/>
    <path d="M462 228V167H522V228Z" fill={wine}/>
    <g transform="translate(286 148) scale(1.38)"><Grapes/></g>
  </>;
  if(page===1)return <>
    <path d="M263 273V69H497V273M229 274H531" fill="none" stroke={ink} strokeWidth="25"/>
    <g className="press-screw">
      <path d="M380 28V169" stroke={oak} strokeWidth="26"/>
      {row(9).map(i=><path key={i} d={`M364 ${25+i*14}l32 10`} stroke={ink} strokeWidth="5"/>)}
      <path d="M298 26H462M288 162H472" stroke={red} strokeWidth="16"/>
    </g>
    <path d="M296 171H464L452 250H309Z" fill={oak}/>
    {row(8).map(i=><path key={i} d={`M${307+i*21} 173v76`} stroke={cream} strokeWidth="4"/>)}
    <path d="M292 185H469M299 230H469L546 246" fill="none" stroke={ink} strokeWidth="11"/>
    <path className="paper-current" d="M545 244q10 10 8 51" fill="none" stroke={wine} strokeDasharray="13 4" strokeWidth="8"/>
  </>;
  return <>
    <path d="M153 286V114L379 42L607 114V286Z" fill={ink}/>
    <path d="M133 120L379 35L626 120M166 122H593L380 42V122" fill="none" stroke={red} strokeWidth="14"/>
    <Barrel x={255} y={220} size={1.42}/><Barrel x={464} y={207} size={1.76}/>
    <g transform="translate(428 200) rotate(-13)">
      <rect x="-55" y="-57" width="110" height="138" fill={cream} stroke={gold} strokeWidth="6"/>
      <g transform="scale(.56)"><Grapes/></g>
      <text x="0" y="71" textAnchor="middle" fill={wine} fontSize="22" fontWeight="bold">1875</text>
    </g>
  </>;
}
function Hotel({page}:{page:number}){
  if(page===1)return <g>
    <rect x="176" y="54" width="401" height="221" rx="5" fill="#285777" stroke={cream} strokeWidth="9"/>
    {row(12).map(i=><path key={i} d={`M${200+31*i} 58V268`} stroke="#ffffff22"/>)}
    <path d="M226 90H501V242H226ZM256 115H340V217H256ZM373 115H471V217H373Z" fill="none" stroke={cream} strokeWidth="4"/>
    <path d="M209 166H537M355 73V254" strokeDasharray="7 5" stroke={gold} strokeWidth="3"/>
    <g transform="translate(458 220) rotate(-43)"><g className="rising-stone"><path d="M0 0L42 -15H205V15H42Z" fill={gold}/><path d="M0 0L22 -8V8Z" fill={ink}/><path d="M205 -15H234V15H205Z" fill={red}/></g></g>
  </g>;
  return <>
    <path d="M116 289V84L254 125H508L645 84V289Z" fill={page?'#dca166':cream}/>
    <path d="M103 89L156 61L258 98H505L614 60L654 89L511 132H251Z" fill={red}/>
    {row(7).map(i=><g key={i} transform={'translate('+(164+72*i)+' 281)'}>
      <path d="M-29 0V-52A29 29 0 0 1 29 -52V0Z" fill={ink} stroke={oak} strokeWidth="6"/>
      <path d="M-13 -103V-141H13V-103Z" fill={page&&i%2?gold:ink} stroke={cream} strokeWidth="4"/>
      {page&&i%2===1&&<circle cy="-122" r="31" className="church-light" fill="#ffe69685"/>}
      <path d="M0 -141V-103" stroke={cream} strokeWidth="3"/>
    </g>)}
    <Tree x={245} y={289} h={147}/><Tree x={518} y={288} h={163}/>
  </>;
}
export function CultureScene({site,page}:{site:string;page:number}){
  const arts=site==='arts',wineSite=site==='wine';
  return <>
    <svg viewBox="0 0 760 380" className="story-card story-far"><Landscape site={site} page={page}/></svg>
    <svg viewBox="0 0 760 380" className="story-card story-middle">
      {arts?<Arts page={page}/>:wineSite?<Wine page={page}/>:<Hotel page={page}/>}
    </svg>
    <svg viewBox="0 0 760 380" className="story-card story-near">
      {arts?<><path d="M112 302Q205 255 331 302T650 301" stroke={blue} strokeWidth="23" fill="none"/>
        <path className="paper-current" d="M112 302Q205 255 331 302T650 301" stroke={cream} strokeDasharray="38 28" strokeWidth="4" fill="none"/></>:
        wineSite?page===1?<path d="M510 283H589L577 329H524Z" fill={oak} stroke={ink} strokeWidth="5"/>:<Barrel x={186} y={297} size={.74}/>:
        page===1?<g transform="translate(214 265) rotate(-5)">
          <path d="M0 0H330V34H0Z" fill={gold}/>
          {row(33).map(i=><path key={i} d={`M${5+10*i} 0v${i%5?10:21}`} stroke={ink} strokeWidth="2"/>)}
        </g>:<g transform="translate(378 292)"><path d="M0 -62V30" stroke={ink} strokeWidth="6"/>
        <path d="M-78 -29L0 -66L77 -29Z" fill={cream}/><path d="M-78 -29L0 -66L-32 -29Z" fill={oak}/>
        <path d="M-40 1H40" stroke={red} strokeWidth="11"/></g>}
    </svg>
  </>
}
