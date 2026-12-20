// Short synthesized sounds, mixed independently from the recorded narrator.
export class AbbeySound {
  private ctx?:AudioContext;
  private bus?:GainNode;
  private next=0;
  private foot=0;
  enabled=false;
  start(){
    if(!window.AudioContext)return;
    const c=this.ctx??=new AudioContext();
    if(!this.bus){
      const bus=this.bus=c.createGain();
      bus.connect(c.destination);
      const echo=c.createConvolver();
      const tail=c.createBuffer(1,c.sampleRate*1.6,c.sampleRate);
      const samples=tail.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*(1-i/samples.length)**3;
      echo.buffer=tail;bus.connect(echo);echo.connect(c.destination);
    }
    void c.resume().catch(()=>{});
    this.enabled=true;
    this.bus.gain.value=.65;
  }
  mute(){
    this.enabled=false;
    if(this.bus)this.bus.gain.value=0;
  }
  tone(hz:number,end:number,duration:number,volume:number,delay=0,kind:OscillatorType='sine'){
    const c=this.ctx;
    if(!c||!this.enabled||!this.bus)return;
    const time=c.currentTime+delay;
    const source=c.createOscillator(),gain=c.createGain();
    source.type=kind;
    source.frequency.setValueAtTime(hz,time);
    source.frequency.exponentialRampToValueAtTime(end,time+duration);
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(volume,time+Math.min(.08,duration*.15));
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    source.connect(gain);gain.connect(this.bus);source.start(time);source.stop(time+duration);
  }
  chime(){
    for(const n of [1,2.01,2.75,4.12])this.tone(294*n,294*n,3,.12/n);
  }
  tick(room:number,moving:boolean){
    if(!this.ctx||!this.enabled)return;
    const t=this.ctx.currentTime;
    if(moving&&t>this.foot){
      this.foot=t+.36;this.tone(143,48,.19,.085,0,'triangle');
    }
    if(t<this.next)return;
    this.next=t+3.6;
    if([3,8,9].includes(room)){
      for(let j=0;j<20;j++){
        const hz=410+Math.random()*580;
        this.tone(hz,hz*1.55,.14,.012,j*.17);
        if(room===8)this.tone(130+Math.random()*90,42,.08,.028,j*.17,'sawtooth');
      }
      if(room!==8)this.tone(1800,2900,.43,.018,1.3);
    }else if(room===6)this.chime();
    else if(room===5||room===7)this.tone(230,110,.48,.045,0,'triangle');
    else for(const [j,n] of [146.83,164.81,196,164.81].entries()){
      this.tone(n,n,1.65,.042,j*.85,'triangle');
      this.tone(n*1.5,n*1.5,1.6,.019,j*.85);
    }
  }
  dispose(){void this.ctx?.close()}
}
