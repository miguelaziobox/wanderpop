export function Tree({x,y,h}:{x:number;y:number;h:number}){
  return <g transform={`translate(${x} ${y}) scale(${h/180})`}>
    <path d="M0 0L-34-48-27-120 0-180 31-114 37-54Z" fill="#326055"/>
    <path d="M0 0L-34-48-27-120 0-180Z" fill="#71916a"/>
    <path d="M0 4V-117M0-51L-20-88M0-78L16-106" fill="none" stroke="#253f36" strokeWidth="4"/>
  </g>
}
