import {describe,it,expect} from 'vitest';
import {bookLeaves} from '@/world/BookLeaves';
import {makeStoryNave} from '@/world/StoryNave';
import {chapters} from '@/components/storyChapters';
import {foundingChapters} from '@/components/foundingChapters';
import {keys,restore} from '@/components/passportData';
import {statSync} from 'node:fs';

describe('Pedro and Inês',()=>{
  it('cuts a card into two rigid halves without changing its area',()=>{
    const marks:number[]=[];
    let area=0;
    const emit=bookLeaves((pts,_,travel)=>{
      marks.push(Math.round(travel![3]*255));
      for(let i=0;i<pts.length;i++){
        const a=pts[i],b=pts[(i+1)%pts.length];
        area+=(a[1]*b[2]-a[2]*b[1])/2;
      }
    },-118.73735,-41.9655);
    emit([[0,-5,0],[0,5,0],[0,5,10],[0,-5,10]],'paper');
    expect(marks).toEqual([-126,-124]);
    expect(area).toBeCloseTo(100);
  });
  it('batches the opening scene into one finite mesh',()=>{
    const nave=makeStoryNave();
    const position=nave.geometry.getAttribute('position');
    expect(position.count).toBeGreaterThan(100);
    expect(position.array.every(Number.isFinite)).toBe(true);
    expect(nave.geometry.getAttribute('color').count).toBe(position.count);
    nave.geometry.dispose();nave.material.dispose();
  });
  it('has a minute of bilingual chapters and historical notes',()=>{
    expect(chapters.reduce((sum,c)=>sum+c.seconds,0)).toBe(62);
    for(const c of chapters)for(const copy of [c.title,c.text,c.note]){
      expect(copy).toHaveLength(2);
      expect(copy[0]).not.toEqual(copy[1]);
    }
  });
});


describe('Founding charter',()=>{
  it('keeps existing progress and reserves the tenth stamp for the new story',()=>{
    const old=keys.filter(k=>k!=='founding');
    expect(old).toHaveLength(9);
    const save=restore(JSON.stringify({stamps:old,streets:['Rua A']}));
    expect(save).toEqual({stamps:old,streets:['Rua A']});
    expect(restore(JSON.stringify({...save,stamps:[...old,'founding']})).stamps).toEqual(keys);
  });
  it('covers donation, construction and consecration with both narration tracks',()=>{
    expect(foundingChapters.reduce((sum,c)=>sum+c.seconds,0)).toBe(67);
    for(const lang of [0,1]){
      expect(foundingChapters.map(c=>c.title[lang]).join(' ')).toMatch(/1153.*1178.*1252/);
      foundingChapters.forEach((c,i)=>{
        expect(c.text[lang].length).toBeGreaterThan(50);
        expect(c.note[lang].length).toBeGreaterThan(50);
        expect(statSync('public/stories/founding/'+(lang?'en':'pt')+'-'+i+'.mp3').size).toBeGreaterThan(20000);
      });
    }
  });
  it('batches a distinct crown in the west portal',()=>{
    const crown=makeStoryNave(true),heart=makeStoryNave();
    expect(crown.geometry.attributes.position.count).not.toEqual(heart.geometry.attributes.position.count);
    for(const mesh of [crown,heart]){
      mesh.geometry.dispose();mesh.material.dispose();
    }
  });
});
