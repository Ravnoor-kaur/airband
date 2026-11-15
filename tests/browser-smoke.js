import { makeHand } from './fixtures/hands.js';
// Development-only harness: uses the actual app DOM, lifecycle and single audio
// engine. Vite's production entry remains index.html, so this is not bundled.
const resultEl=document.querySelector('#check-results'), run=document.querySelector('#run-checks');
const parsed=new DOMParser().parseFromString(await (await fetch('/')).text(),'text/html');
for(const child of [...parsed.body.children]) if(child.tagName!=='SCRIPT') document.body.append(child);
const app=await import('../src/main.js');
const {default:piano}=await import('../src/instruments/piano.js');
const {default:guitar}=await import('../src/instruments/guitar.js');
const {default:drums}=await import('../src/instruments/drums.js');
const {default:theremin}=await import('../src/instruments/theremin.js');
const looper=await import('../src/audio/looper.js');
const {startAudio}=await import('../src/audio/audioEngine.js');
run.disabled=false; resultEl.textContent='Ready. Click Run integration checks.';
const click=id=>document.querySelector(id).click();
const assert=(value,message)=>{if(!value) throw new Error(message);};
const key=(value,type='keydown')=>document.body.dispatchEvent(new KeyboardEvent(type,{key:value,bubbles:true}));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const events=type=>looper.getEvents().filter(e=>e.type===type);
function frameSequence(instrument,hands,duration=450) {
  const start=performance.now();
  for(let t=0;t<=duration;t+=30) instrument.update(hands,start+t);
}
run.addEventListener('click',async()=>{
  run.disabled=true; resultEl.textContent='Running…';
  const passed=[];
  const check=async(name,fn)=>{
    click('#stop'); click('#clear');
    await fn();
    passed.push(name); resultEl.textContent=passed.map(s=>`PASS ${s}`).join('\n');
    click('#stop'); await wait(180);
  };
  try {
    assert(await startAudio(),'Audio initialization failed'); click('#demo'); await wait(100);
    await check('Easy default, manual keys, and blocked pose navigation',()=>{
      app.switchInstrument('piano'); click('[data-mode="easy"]');
      assert(piano.getMode()==='easy','Piano mode');
      assert(document.querySelector('#gesture-switch').disabled,'Easy navigation must be disabled');
      click('#record'); key('a'); key('a','keyup'); click('#record');
      assert(events('noteOn')[0]?.value==='C4','Piano keyboard mapping');
      assert(events('noteOff').length===1,'Keyboard release');
    });
    await check('Ten-finger mapping, mode release and no duplicate attacks',()=>{
      app.switchInstrument('piano'); click('[data-mode="easy"]'); click('#record');
      frameSequence(piano,[makeHand({side:'Left',x:.2,curled:['index']}),makeHand({side:'Right',x:.8,curled:['thumb']})]);
      assert(events('noteOn').map(e=>e.value).sort().join(',')==='A4,F4','Physical-hand notes');
      click('[data-mode="classic"]');
      assert(events('noteOff').length===2,'Mode change releases all Easy notes');
      assert(piano.activeNotes.size===0,'No stuck notes'); click('#record');
    });
    await check('Finger-count chords and preserved keyboard strumming',()=>{
      app.switchInstrument('guitar'); click('[data-mode="easy"]');
      frameSequence(guitar,[makeHand({curled:['ring','pinky']})],600);
      assert(guitar.getChord()==='Am','Three fingers select Am');
      click('#record'); key('x'); key('ArrowDown'); click('#record');
      assert(guitar.getChord()==='G','Manual chord override');
      assert(events('noteOn').length===3 && events('noteOff').length===3,'Chord note lifecycle');
    });
    await check('Playback survives keyboard switching, mode changes, and camera shutdown',async()=>{
      app.switchInstrument('piano'); click('#record'); key('a'); await wait(450); key('a','keyup'); click('#record'); click('#play');
      key('3'); assert(looper.isPlaying(),'Instrument switch stopped playback');
      click('[data-mode="classic"]'); assert(looper.isPlaying(),'Mode change stopped playback');
      app.stopCamera(); assert(looper.isPlaying(),'Camera shutdown stopped playback');
      await wait(600); assert(!looper.isPlaying(),'Playback did not finish');
    });
    await check('Drums still produce and record hits',()=>{
      key('1'); click('#record');
      const hand=makeHand({side:'Right'}), now=performance.now(); hand.points[8]={x:.14,y:.4,z:0}; drums.update([hand],now);
      hand.points[8]={x:.14,y:.65,z:0}; drums.update([hand],now+100);
      click('#record'); assert(events('drum').length===1,'Drum event missing');
    });
    await check('Theremin still sustains and releases recorded notes',()=>{
      key('4'); click('#record'); const hand=makeHand(); hand.points[8].x=.5;
      theremin.update([hand]); theremin.update([]); click('#record');
      assert(events('noteOn').length===1 && events('noteOff').length===1,'Theremin lifecycle');
    });
    await check('Camera shutdown releases live Easy notes',()=>{
      app.switchInstrument('piano'); click('[data-mode="easy"]'); click('#record');
      frameSequence(piano,[makeHand({curled:['thumb','middle']})]);
      app.stopCamera(); assert(piano.activeNotes.size===0,'Camera shutdown left notes held');
      assert(events('noteOn').length===events('noteOff').length,'Camera note releases'); click('#record');
    });
    resultEl.textContent += `\n\n${passed.length} browser integration checks passed. Synthetic landmarks; not physical webcam or speaker validation.`;
  } catch(error) {
    resultEl.textContent += `\nFAIL ${error.stack}`;
  } finally { click('#stop'); run.disabled=false; }
});
