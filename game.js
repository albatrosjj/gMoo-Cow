const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const playBtn = document.getElementById('playBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');

let running=false, paused=false;
let score = 0, best = Number(localStorage.getItem('gmoo_best') || 0);
bestEl.textContent = "Best: " + best;

const cowImg = new Image();
cowImg.src = "assets/cow.png";

const cow = { x: 150, y: H/2, w: 96, h: 96, speed: 6 };
let target = {x:cow.x, y:cow.y};
let candies = [];
let milks = [];
let spawnCandyTimer=0, spawnMilkTimer=0;
let last = 0;

function rand(a,b){ return Math.random()*(b-a)+a; }
function clamp(v,a,b){ return Math.max(a, Math.min(b,v)); }
function aabb(a,b){ return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }

function sayGMoo() {
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance('g moo');
    u.rate = 1.1; u.pitch = 0.7; u.volume = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return;
  }
  try {
    const actx = new (window.AudioContext||window.webkitAudioContext)();
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.connect(g); g.connect(actx.destination);
    o.type="sawtooth"; o.frequency.value = 160;
    g.gain.setValueAtTime(0.12, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.25);
    o.start(); o.stop(actx.currentTime + 0.25);
  } catch {}
}
function hitSFX(){
  try{
    const a = new (window.AudioContext||window.webkitAudioContext)();
    const o=a.createOscillator(), g=a.createGain(); o.connect(g); g.connect(a.destination);
    o.type='square'; o.frequency.value=120; g.gain.setValueAtTime(0.15, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime+0.3);
    o.start(); o.stop(a.currentTime+0.3);
  }catch{}
}

function spawnCandy(){ candies.push({x: rand(120,W-40), y: rand(40,H-40), w: 22, h: 22, t: 0}); }
function spawnMilk(){
  const size = 38;
  const side = Math.floor(rand(0,4));
  let x,y,vx,vy;
  const speed = 2.2 + score*0.01;
  if (side===0){ x=rand(0,W-size); y=-size; vx=rand(-0.5,0.5); vy=speed; }
  if (side===1){ x=W+size; y=rand(0,H-size); vx=-speed; vy=rand(-0.5,0.5); }
  if (side===2){ x=rand(0,W-size); y=H+size; vx=rand(-0.5,0.5); vy=-speed; }
  if (side===3){ x=-size; y=rand(0,H-size); vx=speed; vy=rand(-0.5,0.5); }
  milks.push({x,y,w:size,h:size,vx,vy,rot:rand(0,Math.PI*2)});
}

function drawCow() {
  if (cowImg.complete) ctx.drawImage(cowImg, cow.x, cow.y, cow.w, cow.h);
  else { ctx.fillStyle='#fff'; ctx.fillRect(cow.x,cow.y,cow.w,cow.h); }
}
function drawCandy(c) {
  ctx.save();
  ctx.translate(c.x + c.w/2, c.y + c.h/2);
  ctx.rotate(Math.sin(c.t*0.005)*0.2);
  ctx.fillStyle = '#ec4899';
  ctx.beginPath();
  ctx.ellipse(0,0,12,8,0,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}
function drawMilk(m){
  ctx.save();
  ctx.translate(m.x+m.w/2, m.y+m.h/2);
  ctx.rotate(m.rot);
  ctx.fillStyle='#ffffff';
  ctx.fillRect(-m.w/2,-m.h/2,m.w,m.h);
  ctx.fillStyle='#0ea5e9';
  ctx.fillRect(-m.w/2,-m.h/2, m.w, 10);
  ctx.fillStyle='#111827';
  ctx.fillRect(0,-m.h/2, 6, 12);
  ctx.restore();
}

function resetGame(){
  running=false; paused=false;
  score=0; candies=[]; milks=[];
  cow.x=150; cow.y=H/2; target={x:cow.x,y:cow.y};
  updateHUD();
  playBtn.disabled=false; pauseBtn.disabled=true; resetBtn.disabled=true;
  last=performance.now();
}
function startGame(){
  if (running) return;
  running=true; paused=false; playBtn.disabled=true; pauseBtn.disabled=false; resetBtn.disabled=false;
  last = performance.now();
  requestAnimationFrame(loop);
}
function pauseGame(){
  if (!running) return;
  paused=!paused;
  pauseBtn.textContent = paused ? "Resume" : "Pause";
  if (!paused){ last=performance.now(); requestAnimationFrame(loop); }
}
function updateHUD(){ scoreEl.textContent = "Score: " + Math.floor(score); bestEl.textContent = "Best: " + best; }

window.addEventListener('mousemove', (e)=>{
  const r = canvas.getBoundingClientRect();
  target.x = clamp(e.clientX - r.left - cow.w/2, 0, W - cow.w);
  target.y = clamp(e.clientY - r.top - cow.h/2, 0, H - cow.h);
});
let keys = {};
window.addEventListener('keydown', (e)=>{ keys[e.key.toLowerCase()] = true; if(e.key===' ') e.preventDefault();});
window.addEventListener('keyup', (e)=>{ keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('touchstart', (e)=>{
  const t = e.changedTouches[0]; const r = canvas.getBoundingClientRect();
  target.x = clamp(t.clientX - r.left - cow.w/2, 0, W - cow.w);
  target.y = clamp(t.clientY - r.top - cow.h/2, 0, H - cow.h);
},{passive:true});
canvas.addEventListener('touchmove', (e)=>{
  const t = e.changedTouches[0]; const r = canvas.getBoundingClientRect();
  target.x = clamp(t.clientX - r.left - cow.w/2, 0, W - cow.w);
  target.y = clamp(t.clientY - r.top - cow.h/2, 0, H - cow.h);
},{passive:true});

function moveCow(dt){
  const sp = cow.speed * dt/16;
  if(keys['arrowup']||keys['w']) cow.y -= sp;
  if(keys['arrowdown']||keys['s']) cow.y += sp;
  if(keys['arrowleft']||keys['a']) cow.x -= sp;
  if(keys['arrowright']||keys['d']) cow.x += sp;
  cow.x += (target.x - cow.x)*0.12;
  cow.y += (target.y - cow.y)*0.12;
  cow.x = clamp(cow.x,0,W-cow.w);
  cow.y = clamp(cow.y,0,H-cow.h);
}

function loop(t){
  if (!running || paused) return;
  const dt = Math.min(32, t - last); last = t;

  spawnCandyTimer += dt; spawnMilkTimer += dt;
  if (spawnCandyTimer > 900) { spawnCandy(); spawnCandyTimer = 0; }
  if (spawnMilkTimer > Math.max(800 - score*3, 360)) { spawnMilk(); spawnMilkTimer = 0; }

  moveCow(dt);
  milks.forEach(m=>{ m.x += m.vx; m.y += m.vy; m.rot += 0.02; });
  candies.forEach(c=>{ c.t += dt; });

  // collect candies
  for (let i=candies.length-1;i>=0;i--){
    const c = candies[i];
    if (aabb({x:cow.x,y:cow.y,w:cow.w,h:cow.h}, c)){
      candies.splice(i,1);
      score += 5;
      sayGMoo();
      updateHUD();
    }
  }
  // hit milk
  for (let i=milks.length-1;i>=0;i--){
    const m = milks[i];
    if (aabb({x:cow.x,y:cow.y,w:cow.w,h:cow.h}, m)){
      // game over
      hitSFX();
      running=false; pauseBtn.disabled=true; playBtn.disabled=false;
      if (score > best){ best = score; localStorage.setItem('gmoo_best', String(best)); }
      updateHUD();
      alert("Spilled milk! Score: " + Math.floor(score));
      return resetGame();
    }
  }

  milks = milks.filter(m => m.x>-80 && m.x<W+80 && m.y>-80 && m.y<H+80);
  score += dt/1000; updateHUD();

  ctx.clearRect(0,0,W,H);
  candies.forEach(drawCandy);
  milks.forEach(drawMilk);
  drawCow();

  requestAnimationFrame(loop);
}

playBtn.addEventListener('click', startGame);
pauseBtn.addEventListener('click', pauseGame);
resetBtn.addEventListener('click', resetGame);
resetGame();
