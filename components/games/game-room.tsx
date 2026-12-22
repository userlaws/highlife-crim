'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { dataSpeedDefault, dataSpeedPresets, gameCatalog, GameId, timeLimitPresets } from '@/lib/games';
import { nameKey } from '@/lib/leaderboard';
import { CodeMatch } from './code-match';
import { DataCrack } from './data-crack';
import { MethCook } from './meth-cook';
import { VaultDrill } from './vault-drill';
import { VoltLab } from './volt-lab';
import { useGameKeys } from './use-game-input';
import { SubmitScore } from './submit-score';

type Phase='ready'|'running'|'success'|'failure';
const limitName=(value:number)=>value?`${value} seconds`:'No limit';
export function GameRoom({game}: {game:GameId}) {
  const config=gameCatalog[game];
  // Meth is scored on purity, not speed: its best is the highest on-target percentage.
  const graded=game==='meth';
  const [phase,setPhase]=useState<Phase>('ready');
  const phaseRef=useRef<Phase>('ready');
  const [duration,setDuration]=useState<number>(config.limit);
  const [difficulty,setDifficulty]=useState<number>(dataSpeedDefault);
  const [clock,setClock]=useState<number>(config.limit);
  const [round,setRound]=useState(0);
  const [message,setMessage]=useState('');
  const [resultTime,setResultTime]=useState(0);
  const [resultScore,setResultScore]=useState(0);
  const [best,setBest]=useState<number|null>(null);
  const [player,setPlayer]=useState('');
  const deadline=useRef(0);
  const started=useRef(0);
  const timed=duration>0;
  const storageKey=`how-to-crim-best-v2-${game}-${duration}-${game==='data'?difficulty:'standard'}`;
  useEffect(()=>{
    try {const value=Number(localStorage.getItem(storageKey));setBest(Number.isFinite(value)&&value>0?value:null);} catch {setBest(null);}
  },[storageKey]);
  useEffect(()=>{try{setPlayer(localStorage.getItem(nameKey)??'');}catch{}},[]);
  const finish=useCallback((success:boolean,reason:string,score?:number)=>{
    if(phaseRef.current!=='running') return;
    const now=performance.now();
    if(now>=deadline.current){success=false;reason='Time expired. Try another run.';}
    phaseRef.current=success?'success':'failure';setPhase(phaseRef.current);
    const elapsed=(now-started.current)/1000;
    setResultTime(elapsed);setClock(Number.isFinite(deadline.current)?Math.max(0,(deadline.current-now)/1000):elapsed);setMessage(reason);
    const value=graded?score??0:elapsed;
    setResultScore(value);
    const better=(old:number)=>graded?value>old:value<old;
    if(success&&value>0) {
      setBest(old=>old===null||better(old)?value:old);
      try {const old=Number(localStorage.getItem(storageKey));if(!Number.isFinite(old)||old<=0||better(old))localStorage.setItem(storageKey,String(value));}catch{}
    }
  },[storageKey,graded]);
  useEffect(()=>{
    if(phase!=='running')return;
    function tick(){
      const now=performance.now();
      if(!Number.isFinite(deadline.current)){setClock((now-started.current)/1000);return;}
      const left=Math.max(0,(deadline.current-now)/1000);setClock(left);if(left<=0)finish(false,'Time expired. Try another run.');
    }
    const timer=setInterval(tick,100);document.addEventListener('visibilitychange',tick);
    return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
  },[phase,finish]);
  function start(){started.current=performance.now();deadline.current=timed?started.current+duration*1000:Infinity;phaseRef.current='running';setClock(timed?duration:0);setMessage('');setRound(old=>old+1);setPhase('running');}
  // A penalty counts as time spent, so a run's time is always the limit minus what is left on the clock.
  function penalty(seconds:number){if(phaseRef.current!=='running')return;started.current-=seconds*1000;if(!timed)return;deadline.current-=seconds*1000;if(deadline.current<=performance.now())finish(false,'Wrong confirmation used the remaining time.');}
  const active=phase==='running';
  useGameKeys(active,()=>finish(false,'Hack aborted.'),['escape','backspace']);
  const props={active,clock,duration,onFinish:finish};
  const bestText=best===null?'None yet':graded?`${Math.round(best)}%`:`${best.toFixed(2)}s`;
  const finished=phase==='success'||phase==='failure';
  const won=phase==='success';
  const name=player.trim();
  const spare=won&&timed?` with ${clock.toFixed(2)}s to spare`:'';
  const shownClock=finished?resultTime:clock;
  const showNone=phase==='ready'&&!timed;
  const resultDetail=graded?'of the cook on target':`${limitName(duration)}${game==='data'?` · speed ${difficulty}`:''}`;
  function changeSetting(apply:()=>void){apply();setPhase('ready');phaseRef.current='ready';}
  const example=game==='volt'&&<p>For example: 6 × 50 + 6 × 10 + 5 × 1 = 365.</p>;
  const controls=<dl className="control-list">{config.controls.map(([keys,action])=><div key={action}><dt>{keys.map(key=><kbd key={key}>{key}</kbd>)}</dt><dd>{action}</dd></div>)}</dl>;
  return <div className="page-shell game-page"><ThemeToggle/><main className="game-content">
    <div className="game-topbar"><Link prefetch href="/" className="game-brand">How to <span>Crim</span></Link><Link prefetch className="back-link" href="/#practice">← Back to games</Link></div>
    <div className="game-heading">
      <div><h1>{config.title}</h1><p>{config.description}</p></div>
      <div className="run-clock" aria-label={timed&&!finished?`${clock.toFixed(1)} seconds remaining`:`${shownClock.toFixed(1)} seconds elapsed`}>
        <span>{finished?won?'Finished in':'Run lasted':showNone||(timed&&phase==='ready')?'Time limit':timed?'Time left':'Elapsed'}</span>
        <strong className={active&&timed&&clock<5?'time-critical':''}>{showNone?'None':<>{shownClock.toFixed(2)}<small>s</small></>}</strong>
      </div>
    </div>
    <div className="run-toolbar">
      {!graded&&<label>Time limit<select disabled={active} value={duration} onChange={e=>changeSetting(()=>{setDuration(Number(e.target.value));setClock(Number(e.target.value));})}>{timeLimitPresets.map(value=><option key={value} value={value}>{limitName(value)}{value===config.limit&&'limitLabel' in config?` - ${config.limitLabel}`:''}</option>)}</select></label>}
      {game==='data'&&<label>Bar speed<select disabled={active} value={difficulty} onChange={e=>changeSetting(()=>{setDifficulty(Number(e.target.value));setClock(duration);})}>{dataSpeedPresets.map(value=><option key={value} value={value}>{value}{value===dataSpeedDefault?' - Default':''}</option>)}</select></label>}
      {graded&&<span className="toolbar-note">Cook length 135 to 145s</span>}
      <span className="personal-best" title={`Saved on this device${graded?'':' for the current settings'}`}>{graded?'Best purity':'Your fastest clear'} <strong>{bestText}</strong></span>
      {active&&<Button variant="outline" onClick={()=>finish(false,'You ended the run.')}>End run</Button>}
    </div>
    {phase==='ready'?<section className="ready-panel">
      <div className="ready-copy"><h2>How to play</h2><p>{config.instructions}</p>{example}</div>
      <div className="ready-controls"><h3>Controls</h3>{controls}</div>
      <div className="ready-start"><Button size="lg" onClick={start}>Start game</Button><small>{timed?'The timer starts right away.':graded?'The cook timer starts once all three ingredients are in.':'No time limit. Your time starts right away.'}</small></div>
    </section>:<div className="stage-wrap">
      <section className="game-stage" inert={finished} onContextMenu={e=>e.preventDefault()} aria-label={`${config.title} game`} key={`${game}-${round}`}>{game==='code'?<CodeMatch {...props} onPenalty={penalty}/>:game==='data'?<DataCrack {...props} difficulty={difficulty}/>:game==='drill'?<VaultDrill {...props}/>:game==='volt'?<VoltLab {...props}/>:<MethCook {...props}/>}</section>
      {finished&&<div className="result-layer"><section className={`run-result ${phase}`} aria-label="Run result">
        <div role="status">
          <h2>{won?graded?'Batch complete':'Cleared':'Run over'}</h2>
          {won&&name&&<p className="result-player">{name}</p>}
          {won&&!graded&&<p className="result-detail">Finished in</p>}
          <p className="result-value">{won&&graded?`${Math.round(resultScore)}%`:`${resultTime.toFixed(2)}s`}</p>
          {won&&<p className="result-detail">{config.title} · {resultDetail}</p>}
          <p>{message}{spare&&` Done${spare}.`}</p>
        </div>
        {won&&<SubmitScore game={game} seconds={resultTime} purity={graded?resultScore:undefined} speed={game==='data'?difficulty:undefined} player={player} onPlayerChange={setPlayer} key={round}/>}
        <Button size="lg" onClick={start}>Play again</Button>
      </section></div>}
    </div>}
    {graded&&<details className="game-instructions meth-facts"><summary>How meth works on Highlife</summary><p>This trainer grades you on time spent on target, like the reference. On Highlife, each cook gets a Cook Score from 0 to 125 from your cooking and your recipe. Divide it by 33 (31, 29, or 27 with Let Him Cook) and round down for trays, capped by what your recipe can make. Recipes are scrambled every month and found by trial and error. Staying on green longer makes Cloudy more likely.</p><p><Link prefetch href="/resources#meth">Full meth breakdown and tray table →</Link></p></details>}
    {phase!=='ready'&&<details className="game-instructions"><summary>How to play</summary><p>{config.instructions}</p>{example}{controls}</details>}
    <p className="trainer-note">{graded?'The cook pauses if you switch tabs.':'The clock keeps running if you switch tabs.'} Browser recreation based on <a href={config.source} target="_blank" rel="noreferrer">{config.sourceName} ↗</a>. {game==='code'?'Highlife runs DES with no time limit; the timed options are extra practice.':graded?'Timings and grade thresholds follow the reference; ingredient amounts do not change the result there either.':'30 seconds is a trainer preset.'} Exact Highlife server settings may differ.</p>
  </main></div>;
}
