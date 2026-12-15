const blue='#2b6284',cream='#fff0ce',ink='#204d50',gold='#ecb14d',red='#bc5039';
export function Landscape({site,page}:{site:string;page:number}){
  const show=site==='cinema'||site==='panorama';
  const sea=(site==='hall'&&page===1)||(site==='hospital'&&!page);
  const city=site==='market'||site==='mercy'||site==='arts';
  const night=show||site==='castle'&&page===1||site==='hotel'&&page===2;
  return <g>
    <path d="M75 265V153Q75 53 198 53Q246 5 350 36Q467 -8 547 57Q679 56 684 171V265Z" fill={night?'#263c53':sea?'#85c4c0':city?'#f3bf85':site==='chapel'?'#86b4d2':'#ffe0a6'}/>
    {night?Array.from({length:26},(_,j)=><path key={j} d="M0 -6L2 -1L6 0L1 2L0 6L-2 1L-6 0L-1 -2Z" fill={cream} transform={'translate('+(145+j*97%471)+' '+(54+j*39%146)+')'}/>):<circle cx={177+page*190} cy={105-page*17} r="43" fill={cream}/>}
    {show?<>{[0,1].map(j=><g key={j} transform={j?'translate(760 0) scale(-1 1)':undefined}>
      <path d="M70 264V86L203 42Q210 161 129 195L183 274Z" fill={site==='cinema'?red:blue}/>
      <path d="M84 256V92L153 66Q123 161 103 181Z" fill="#121c313d"/><path d="M79 194L137 178" stroke={gold} strokeWidth="9"/>
    </g>)}</>:sea?<>{[0,1,2].map(j=><path key={j} transform={'translate(0 '+(195+j*30)+')'} d="M75 0Q120 -29 180 0T300 0T420 0T540 0T685 0V35H75Z" fill={['#629cb3',blue,ink][j]}/>)}</>:city?
      Array.from({length:8},(_,j)=><g key={j} transform={'translate('+(80+j*75)+' '+(144+j*37%54)+')'}>
        <path d="M0 94V0H76V94Z" fill={j%2?cream:'#e49861'}/><path d="M-5 0L38 -31L81 0Z" fill={j%2?red:ink}/>
        <path d="M14 13H28V43H14ZM44 13H58V43H44Z" fill={blue}/>
      </g>):<>
      <path d="M73 258L164 124L353 219L583 107L686 258Z" fill={night?'#45506b':'#56827a'}/>
      <path d="M73 258L220 170L450 262L602 166L686 258Z" fill={night?'#282d42':'#9ea965'}/>
      <path d="M78 256Q266 226 380 266T688 250" stroke={site==='conceicao'?blue:'#e4b477'} strokeWidth="15" fill="none"/></>}
  </g>
}
export function Detail({site}:{site:string}){
  if(site==='cinema')return <g transform="rotate(-6 380 169)">
    <path fill={blue} stroke={cream} strokeWidth="5" d="M201 62H559V274H201Z"/>
    <path stroke={cream} strokeWidth="3" fill="none" d="M226 243H534M241 241V130H274V91H486V130H519V241M259 195H501L514 209H246ZM322 242V210H438V242M216 124H544M270 79V264M490 79V264"/>
    {[306,348,390,432].map(x=><rect key={x} x={x} y="115" width="22" height="65" fill="none" stroke={cream} strokeWidth="4"/>)}
    <path d="M484 275L572 89L589 97L502 284L480 301Z" fill={gold} stroke="#754337" strokeWidth="4"/>
  </g>
  if(site==='chapel')return <g transform="translate(255 42)">
    {Array.from({length:16},(_,i)=><g key={i} transform={'translate('+(i%4*63)+' '+(Math.floor(i/4)*59)+')'}>
      <path d="M0 0H63V59H0Z" fill={cream} stroke={blue} strokeWidth="2"/>
      <path d="M31 3Q28 22 4 29Q27 36 31 56Q36 36 59 29Q36 23 31 3Z" fill={blue}/>
      <circle cx="31" cy="29" r="7" fill={cream}/>
    </g>)}
    <circle cx="126" cy="118" r="78" fill={cream} stroke={blue} strokeWidth="6"/>
    <path d="M69 145L126 91L184 145M87 129V165H165V129M125 95V58M110 73H141" stroke={blue} fill="none" strokeWidth="8"/>
  </g>
  if(site==='castle')return <g>
    <path fill="#c99560" stroke={cream} strokeWidth="5" d="M183 275V130H207V148H230V130H256V276ZM278 275V183H501V275Z"/>
    <g transform="rotate(31 465 267)"><path d="M420 274V49H451V69H480V49H510V274Z" fill="#edc593"/><path d="M450 103V171M478 103V171" stroke={ink} strokeWidth="11"/><path fill={red} d="M417 185L463 159L476 172L509 140L475 195L460 179Z"/></g>
    <path d="M153 284L290 251L367 270L479 233L600 286Z" fill="#996446"/>
    <text x="314" y="128" fill={cream} fontSize="36" fontFamily="Georgia">1755</text>
  </g>
  if(site==='hall')return <g>
    <path d="M124 169Q369 -9 607 152" stroke={cream} strokeDasharray="9 10" strokeWidth="5" fill="none"/>
    <path fill="#854830" d="M221 210H557L496 265H280Z"/>
    <path fill={cream} d="M375 42V201H244ZM392 77V201H510Z"/>
    <path d="M375 42L457 55L375 68Z" fill={red}/><path d="M259 228H516" stroke={gold} strokeWidth="6"/>
  </g>
  if(site==='market')return <g>
    <ellipse cx="395" cy="277" rx="211" ry="15" fill="#753b2b"/>
    <path d="M183 166Q274 -31 371 166" stroke="#985c39" strokeWidth="14" fill="none"/>
    {[224,264,298,342,274,318].map((x,i)=><circle key={x} cx={x} cy={i<4?159:122} r="23" fill={i%2?red:gold} stroke={cream} strokeWidth="3"/>)}
    <path fill="#ce884c" stroke="#80512f" strokeWidth="7" d="M185 165H373L343 264H216ZM197 199H360M211 231H352"/>
    <path d="M393 156H592Q569 281 491 268Q417 261 393 156" fill={cream} stroke={blue} strokeWidth="9"/>
    <path d="M410 184L443 211L470 184L498 211L526 184L553 211L575 184" fill="none" stroke={blue} strokeWidth="8"/>
  </g>
  if(site==='panorama')return <g>
    <path d="M230 79H261L460 282H275ZM525 79H551L494 282H303Z" fill="#ffdb8d99"/>
    <path d="M344 186V90L450 65V164M344 117L449 93" stroke={cream} strokeWidth="14" fill="none"/>
    <ellipse cx="321" cy="193" rx="31" ry="21" fill={gold}/><ellipse cx="426" cy="171" rx="31" ry="21" fill={gold}/>
    {Array.from({length:13},(_,i)=><path key={i} d="M0 0V-25A8 8 0 1 1 16 -25V0Z" fill={i%2?red:ink} transform={'translate('+(205+27*i)+' 295) scale(1 '+(1+i*3%5*.23)+')'}/>)}
  </g>
  if(site==='mercy'||site==='hospital')return <g>
    <path d="M171 251L313 143L380 164L456 131L585 235L515 290H249Z" fill={ink}/>
    <path d="M195 202L324 110L381 157L448 107L562 201L472 274H285Z" fill="#eead78" stroke={cream} strokeWidth="7"/>
    {site==='mercy'?<path d="M380 222L294 135C247 66 347 30 380 88C420 30 514 66 464 135Z" fill={red}/>:<><rect x="295" y="63" width="170" height="159" rx="14" fill={cream}/><path d="M380 91V192M329 141H431" stroke={red} strokeWidth="32"/></>}
  </g>
  return <g>
    <path d="M205 274L384 61L551 274Z" fill="#875839"/>
    <path d="M229 274L380 85L527 274Z" fill={site==='rino'?'#89bacc':cream}/>
    <path d="M318 276V204A62 62 0 0 1 442 204V276Z" fill={ink}/>
    {[0,1,2].map(i=><path key={i} d="M0 0V-218M-15 -164H15M-15 -102H15M-15 -40H15" transform={'translate('+(225+i*153)+' 287)'} stroke={gold} strokeWidth="8"/>)}
    <path d="M177 85H588M177 137H588" stroke={cream} strokeWidth="8"/>
  </g>
}
