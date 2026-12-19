// Forty-eight isolated poses per figure retain the movement of the source clips.
// Neighboring frames are arranged in eight columns and six rows in each atlas.
import {$,$$,reduce as reduced} from './common.js';
const arrival = $('.hero');
const jacket = $('#hero-volume .jacket');
const stage = $('.book-stage');
const volume = $('#hero-volume');
const cursor = {x:0, y:0, hover:0}, tilt = {...cursor};
const habitat = document.createElement('div');
habitat.className = 'cover-habitat';
habitat.setAttribute('aria-hidden', 'true');
arrival.prepend(habitat);

function makeFigure(species, container, extraClass = '') {
  const figure = document.createElement('span');
  figure.setAttribute('aria-hidden', 'true');
  figure.className = 'habitat-figure ' + extraClass;
  figure.dataset.species = species;
  container.append(figure);
  return figure;
}

const wing = makeFigure('butterfly', arrival, 'habitat-arrival');
const perch = makeFigure('butterfly', jacket, 'habitat-perch');
wing.hidden = perch.hidden = true;

// The field is distributed around the board so the moving silhouettes still
// leave black space between them. Each one wanders beyond its starting area.
const desktopField = [
  ['flower', .15, .31, .110, .31], ['jellyfish', .73, .18, .131, .33],
  ['butterfly', .89, .67, .077, .30], ['jellyfish', .16, .76, .093, .27],
  ['flower', .64, .88, .078, .29], ['butterfly', .37, .13, .055, .28],
  ['flower', .86, .39, .067, .25], ['butterfly', .33, .85, .066, .25],
  ['jellyfish', .30, .50, .064, .29], ['flower', .59, .10, .051, .25],
  ['butterfly', .08, .57, .061, .28], ['jellyfish', .83, .86, .062, .30],
  ['flower', .71, .54, .078, .25]
];
const phoneField = [
  [.17,.17], [.81,.16], [.88,.43], [.16,.76], [.80,.82],
  [.40,.89], [.48,.065], [.12,.46], [.55,.72]
];
const range = (low, high) => low + Math.random() * (high - low);
const waypoint = () => ({x: range(-1, 1), y: range(-1, 1)});
const figures = desktopField.map(([kind, x, y, size, opacity], index) => {
  const node = makeFigure(kind, habitat);
  node.style.opacity = opacity;
  return {
    node, kind, size, x, y, index,
    points: Array.from({length:4}, waypoint),
    movementStart: -range(0, 15), movementDuration: range(23, 42),
    phase: range(0, Math.PI * 2), circuit: range(17, 32),
    direction: Math.random() < .5 ? -1 : 1,
    poseDuration: kind === 'butterfly' ? range(9, 12) : range(15, 23),
    lastPose: -1
  };
});

// These three points sample the cover's projection near the fingertip.
// They follow perspective, rotation and the jacket's resting angle.
const contact = document.createElement('span');
contact.className = 'habitat-contact';
contact.setAttribute('aria-hidden', 'true');
const along = document.createElement('i');
const down = document.createElement('i');
contact.append(along, down);
jacket.append(contact);

const TAU = Math.PI * 2;
const flightDuration = 3.75;
const flyIn = !location.hash&&location.pathname==='/'&&!reduced.matches;
let visible = false, stamp = 0, compact = false;

let width = 0, height = 0, bookWidth = 0;
let time = 0, flightTime = flyIn ? 0 : flightDuration;
let frame = 0, lastPaint = 0;

function measure() {
  width = arrival.clientWidth;
  height = arrival.clientHeight;
  bookWidth = jacket.clientWidth;
  wing.style.width = (bookWidth * .27).toFixed(2) + 'px';
  compact = width < 820;
  const narrow = width < 680;
  for (const fig of figures) {
    fig.node.hidden = narrow && fig.index >= phoneField.length;
    if (fig.node.hidden) continue;
    const [x, y] = narrow ? phoneField[fig.index] : [fig.x, fig.y];
    fig.originX = x;
    fig.originY = y;
    fig.travelX = Math.min(.185, x + .025, 1.035 - x);
    fig.travelY = Math.min(.17, y + .025, 1.035 - y);
    const size = Math.min(width * fig.size * (narrow ? 1.85 : 1), height * fig.size * 1.64);
    fig.node.style.width = size.toFixed(1) + 'px';
  }
}

// Catmull–Rom interpolation preserves velocity as a drifting figure reaches a waypoint.
function spline(a, b, c, d, t) {
  return .5 * (2*b + (-a+c)*t + (2*a-5*b+4*c-d)*t*t + (-a+3*b-3*c+d)*t*t*t);
}
function sprite(element, pose) {
  element.style.backgroundPosition = (pose % 8 * 100 / 7).toFixed(4) + '% ' + (Math.floor(pose / 8) * 20) + '%';
}
function poseAt(cycle) {
  return Math.round((1 - Math.cos(cycle * TAU)) * 23.5);
}
function drawDrifters() {
  for (const fig of figures) {
    if (fig.node.hidden) continue;
    let t = (time - fig.movementStart) / fig.movementDuration;
    if (t >= 1) {
      fig.movementStart += fig.movementDuration;
      fig.movementDuration = range(32, 48);
      fig.points.shift();
      fig.points.push(waypoint());
      t = (time - fig.movementStart) / fig.movementDuration;
    }
    const [a, b, c, d] = fig.points;
    // A wandering center carries an elliptical arc. Changing its radius and
    // angular speed lets a figure double back, bank and occasionally circle.
    const loop = fig.phase + fig.direction * (time * TAU / fig.circuit + .47 * Math.sin(time * .14 + fig.phase));
    const radius = .30 + .16 * Math.sin(time * .083 + fig.phase);
    const x = fig.originX + fig.travelX * (.76 * spline(a.x,b.x,c.x,d.x,t) + radius * Math.cos(loop));
    const y = fig.originY + fig.travelY * (.76 * spline(a.y,b.y,c.y,d.y,t) + radius * Math.sin(loop) + .14 * Math.sin(loop*2 + fig.phase));
    const roll = Math.sin(loop + fig.phase) * 11 + Math.sin(time * .10 + fig.phase) * 4;
    fig.node.style.transform = 'translate3d(' + (x*width).toFixed(2) + 'px,' + (y*height).toFixed(2) + 'px,0) translate(-50%,-50%) rotate(' + roll.toFixed(2) + 'deg)';
    const pose = poseAt(time / fig.poseDuration + fig.phase);
    if (pose !== fig.lastPose) { sprite(fig.node, pose); fig.lastPose = pose; }
  }
}

function drawVisitor() {
  const landed = flightTime >= flightDuration;
  if (wing.hidden !== landed) wing.hidden = landed;
  if (perch.hidden === landed) perch.hidden = !landed;
  const activeWing = landed ? perch : wing;
  // The brightest part of the body sits below the wings, on the fingertip.
  // Several short beats on approach unwind into the original resting cycle.
  const beat = time / 2.9 - 4 * (1 - flightTime / flightDuration)**2;
  const wingBeat = (1 - Math.cos(beat * TAU)) / 2;
  sprite(activeWing, Math.round(42 * wingBeat ** 1.6));
  if (landed) return;
  const f = flightTime / flightDuration;
  const u = 1 - (1-f)**1.72;
  const surface = arrival.getBoundingClientRect();
  const tip = contact.getBoundingClientRect();
  const tangent = along.getBoundingClientRect();
  const normal = down.getBoundingClientRect();
  const targetX = tip.left - surface.left;
  const targetY = tip.top - surface.top;
  const startX = Math.max(bookWidth*.092, targetX - Math.min(width*.36, bookWidth*1.16));
  const startY = targetY - Math.min(height*.245, bookWidth*.46);
  const sweep = Math.sin(Math.PI*u);
  const x = startX + (targetX-startX)*u + Math.sin(u*TAU)*sweep*bookWidth*.07;
  const y = startY + (targetY-startY)*u - sweep*bookWidth*.12 + Math.sin(u*TAU)*sweep*bookWidth*.076;
  wing.style.opacity = Math.min(1, f * 6);
  const angle = -8 + sweep*16;
  const size = .64 + .36*u;
  const settle = u*u*(3 - 2*u);
  const matrix = [
    1 + settle * ((tangent.left - tip.left) / 32 - 1),
    settle * (tangent.top - tip.top) / 32,
    settle * (normal.left - tip.left) / 32,
    1 + settle * ((normal.top - tip.top) / 32 - 1)
  ].map(n => n.toFixed(4)).join(',');
  wing.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0) matrix(' + matrix + ',0,0) rotate(' + angle.toFixed(2) + 'deg) scale(' + size.toFixed(4) + ') translate(-50%,-82%)';

}


// The case and the original v30 sprite field share one clock. Only sample
// the projected fingertip while flying. At rest the jacket owns the pose.
function tick(now) {
  const dt = Math.min(.08, (now-stamp)/1000);
  stamp = now;
  time += dt;
  for (const k in tilt) tilt[k] += (cursor[k]-tilt[k])*(1-Math.exp(-dt*5.5));
  const turn = time*.82, drift = Math.sin(turn), q = tilt.hover;
  stage.style.translate = '0 '+(compact?4.2:6.5)*Math.cos(turn)+'px';
  volume.style.setProperty('--cover-pitch',17+drift*.82-2.2*q-tilt.y*1.45+'deg');
  volume.style.setProperty('--cover-yaw',-18+1.45*Math.sin(turn+.33)+3.8*q+tilt.x*2.3+'deg');
  volume.style.setProperty('--cover-roll',5.5+Math.cos(turn*.73)*.4-q*.7+'deg');
  volume.style.setProperty('--foil',45+drift*19+tilt.x*20+'%');
  const sample = now-lastPaint >= 1000/24;
  if (flightTime < flightDuration || sample) {
    flightTime = Math.min(flightDuration,flightTime+dt);
    drawVisitor();
  }
  if (sample) { drawDrifters(); lastPaint = now; }
  frame = requestAnimationFrame(tick);
}
function settle() {
  if (flightTime >= flightDuration) return;
  flightTime = flightDuration;
  drawVisitor();
}
function sync() {
  cancelAnimationFrame(frame);
  const pause = !visible || document.hidden || reduced.matches || !!$('dialog[open]');
  arrival.classList.toggle('away',pause);
  if (reduced.matches) {
    settle();
    stage.style.translate = '';
    volume.removeAttribute('style');
  }
  if (!pause) {
    stamp = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
function resize() { measure(); drawDrifters(); drawVisitor(); }
arrival.addEventListener('pointermove',e=>{
  if (e.pointerType === 'touch' || reduced.matches) return;
  cursor.x = 2*e.clientX/innerWidth-1;
  cursor.y = 2*e.clientY/innerHeight-1;
  cursor.hover = +!!e.target.closest('#cover-button');
});
arrival.addEventListener('pointerleave',()=>Object.assign(cursor,{x:0,y:0,hover:0}));
// Commit before cloning the case for the opening or closing hinge.
document.addEventListener('click',e=>{
  if (e.target.closest('[data-read],[href="#book"]')) settle();
},true);
new IntersectionObserver(([entry])=>{
  visible = entry.isIntersecting;
  if (!visible) settle();
  sync();
}).observe(arrival);
const observer = new ResizeObserver(resize);
observer.observe(arrival);
observer.observe(jacket);
for (const dialog of $$('dialog')) dialog.addEventListener('toggle',sync);
reduced.addEventListener('change',sync);
document.addEventListener('visibilitychange',sync);
window.addEventListener('pageshow',sync);
resize();
