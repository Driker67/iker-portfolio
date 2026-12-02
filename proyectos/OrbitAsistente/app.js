const $=id=>document.getElementById(id);
let tasks=[], currentFilter='all';
const now=new Date();
$('today-label').textContent=now.toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
$('date-big').textContent=now.toLocaleDateString('es-ES',{day:'numeric',month:'long'});

function showView(view){
 const target = view === 'home' ? 'home-view' : view === 'tasks' ? 'tasks-view' : 'gestures-view';
 const section = $(target);
 if(section) section.scrollIntoView({behavior:'smooth', block:'start'});
 document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('selected',b.dataset.view===view));
}
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.go)));

let voiceEnabled = true;
function reply(msg){
 $('assistant-reply').textContent=msg;
 if(voiceEnabled && 'speechSynthesis' in window){
  window.speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(msg);
  speech.lang = 'es-ES';
  speech.rate = 1;
  speech.pitch = 1;
  window.speechSynthesis.speak(speech);
 }
}
function addTask(name){
 name=name.trim(); if(!name)return false;
 tasks.push({name,done:false});render();return true;
}
function render(){
 $('nav-count').textContent=tasks.length;
 const pending=tasks.filter(t=>!t.done).length, completed=tasks.length-pending;
 $('pending-number').textContent=pending;
 $('task-total').textContent=tasks.length;
 const percent=tasks.length?Math.round(completed/tasks.length*100):0;
 $('progress-fill').style.width=percent+'%';
 $('progress-label').textContent=tasks.length?`${completed} de ${tasks.length} completadas · ${percent}%`:'Empieza añadiendo tu primera tarea.';
 const preview=$('preview-list');preview.innerHTML='';
 if(!tasks.length){preview.innerHTML='<p class="empty-preview">Todavía no hay tareas. Añade una desde el asistente.</p>'}
 else tasks.slice(0,3).forEach(t=>{const item=document.createElement('div');item.className='preview-item';const dot=document.createElement('b');dot.style.background=t.done?'#aab5a5':'#b6d77e';const label=document.createElement('span');label.textContent=t.name;if(t.done)label.style.textDecoration='line-through';item.append(dot,label);preview.append(item)});
 const list=$('task-list');list.innerHTML='';
 const shown=tasks.map((t,i)=>({...t,index:i})).filter(t=>currentFilter==='all'||(currentFilter==='pending'&&!t.done)||(currentFilter==='done'&&t.done));
 shown.forEach(t=>{
  const row=document.createElement('div');row.className='task-row'+(t.done?' done':'');
  const check=document.createElement('input');check.type='checkbox';check.checked=t.done;check.addEventListener('change',()=>{tasks[t.index].done=check.checked;render()});
  const label=document.createElement('span');label.textContent=t.name;
  const del=document.createElement('button');del.className='remove';del.textContent='×';del.title='Eliminar tarea';del.addEventListener('click',()=>{tasks.splice(t.index,1);render()});
  row.append(check,label,del);list.append(row);
 });
 $('empty-state').classList.toggle('hidden',shown.length>0);
}
function processCommand(raw){
 const command=raw.trim(), low=command.toLowerCase();if(!command)return;
 if(/^(añadir|agregar|crear) tarea/.test(low)){
  const name=command.replace(/^(añadir|agregar|crear) tarea\s*/i,'');
  if(addTask(name))reply(`He añadido "${name}" a tu lista.`);else reply('Dime qué tarea quieres añadir.');
 }else if(low.includes('mostrar tareas')||low.includes('ver tareas')||low==='mis tareas'){
  reply(tasks.length?`Tienes ${tasks.length} tareas en tu lista.`:'Todavía no tienes tareas pendientes.');showView('tasks');
 }else if(low.startsWith('completar tarea')){
  const name=command.replace(/^completar tarea\s*/i,'').toLowerCase(),t=tasks.find(x=>x.name.toLowerCase()===name);
  if(t){t.done=true;render();reply(`He marcado "${t.name}" como completada.`)}else reply('No encuentro esa tarea. Comprueba el nombre.');
 }else if(low.includes('eliminar todas las tareas')||low.includes('borrar todas las tareas')){
  tasks=[];render();reply('He eliminado todas las tareas.');
 }else if(low.includes('modo oscuro')){document.body.classList.add('dark');$('theme-toggle').textContent='☀';reply('Modo oscuro activado.')}
 else if(low.includes('modo claro')){document.body.classList.remove('dark');$('theme-toggle').textContent='◐';reply('Modo claro activado.')}
 else reply('No he reconocido el comando. Prueba añadir tarea, mostrar tareas o modo oscuro.');
}
$('command-form').addEventListener('submit',e=>{e.preventDefault();processCommand($('command-input').value);$('command-input').value=''});
$('task-form').addEventListener('submit',e=>{e.preventDefault();if(addTask($('task-input').value)){reply('Tarea añadida correctamente.');$('task-input').value=''}});
$('theme-toggle').addEventListener('click',()=>{document.body.classList.toggle('dark');$('theme-toggle').textContent=document.body.classList.contains('dark')?'☀':'◐'});
$('voice-toggle').addEventListener('click',()=>{
 voiceEnabled=!voiceEnabled;
 $('voice-toggle').textContent=voiceEnabled?'🔊 Voz activada':'🔇 Voz desactivada';
 $('voice-toggle').classList.toggle('off',!voiceEnabled);
 if(!voiceEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
});
document.querySelectorAll('.example').forEach(b=>b.addEventListener('click',()=>{processCommand(b.dataset.command)}));
document.querySelectorAll('.filter').forEach(b=>b.addEventListener('click',()=>{currentFilter=b.dataset.filter;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));render()}));
$('mic-button').addEventListener('click',()=>{
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){$('voice-status').textContent='Tu navegador no admite voz. Escribe el comando.';return}
 const rec=new SR();rec.lang='es-ES';rec.interimResults=false;
 $('mic-button').classList.add('listening');$('voice-title').textContent='Te estoy escuchando...';
 $('voice-status').textContent='Habla ahora';
 rec.onresult=e=>{const phrase=e.results[0][0].transcript;$('command-input').value=phrase;processCommand(phrase);$('voice-title').textContent='He entendido esto';$('voice-status').textContent=phrase};
 rec.onerror=()=>{$('voice-status').textContent='No he podido reconocerte. Inténtalo otra vez.'};
 rec.onend=()=>{$('mic-button').classList.remove('listening');if($('voice-title').textContent==='Te estoy escuchando...')$('voice-title').textContent='Te escucho cuando quieras'};
 rec.start();
});
render();


// MediaPipe: control de tarjetas mediante gestos
// MediaPipe se carga bajo demanda al activar la cámara.
let HandLandmarker;
let FilesetResolver;
let DrawingUtils;

const video = $('video');
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const cameraStatus = $('status');
const gestureText = $('gesture');
const gestureCards = $('cards');
const startButton = $('startButton');

let handLandmarker;
let lastVideoTime = -1;
let lastGestureAction = 0;
let gestureCardCount = 0;
let gestureColorIndex = 0;
let gestureLargeMode = false;
let cameraStream;
let cameraStarted = false;
const gestureColors = ['#dcebc9','#f5e5c9','#e4def5','#d7ece7','#f5dce2'];

async function loadHandModel() {
 const mediaPipe = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14");
 HandLandmarker = mediaPipe.HandLandmarker;
 FilesetResolver = mediaPipe.FilesetResolver;
 DrawingUtils = mediaPipe.DrawingUtils;

 const vision = await FilesetResolver.forVisionTasks(
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
 );
 handLandmarker = await HandLandmarker.createFromOptions(vision, {
  baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task' },
  runningMode: 'VIDEO',
  numHands: 1
 });
}

async function startGestureCamera() {
 if (cameraStarted) return;
 startButton.disabled = true;
 startButton.textContent = 'Preparando cámara…';
 try {
  await loadHandModel();
  cameraStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
  video.srcObject = cameraStream;
  await video.play();
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  cameraStarted = true;
  cameraStatus.textContent = 'Cámara activa. Muestra tu mano.';
  startButton.textContent = 'Cámara activada';
  const drawingUtils = new DrawingUtils(ctx);
  detectGestureHands(drawingUtils);
 } catch(error) {
  console.error(error);
  cameraStatus.textContent = 'No se pudo activar la cámara. Revisa los permisos y utiliza localhost o HTTPS.';
  startButton.disabled = false;
  startButton.textContent = 'Volver a intentar';
 }
}
startButton.addEventListener('click', startGestureCamera);

function detectGestureHands(drawingUtils) {
 if (!cameraStarted) return;
 if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
  lastVideoTime = video.currentTime;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const result = handLandmarker.detectForVideo(video, performance.now());
  if (result.landmarks && result.landmarks.length) {
   const hand = result.landmarks[0];
   drawingUtils.drawConnectors(hand, HandLandmarker.HAND_CONNECTIONS,{color:'#8ebc49',lineWidth:3});
   drawingUtils.drawLandmarks(hand,{color:'#e58b65',lineWidth:1,radius:4});
   recognizeGesture(hand);
  } else {
   gestureText.textContent = 'Gesto: ninguno';
  }
 }
 requestAnimationFrame(()=>detectGestureHands(drawingUtils));
}

function isGestureFingerUp(hand,tip,pip) { return hand[tip].y < hand[pip].y; }
function recognizeGesture(hand) {
 const indexUp=isGestureFingerUp(hand,8,6);
 const middleUp=isGestureFingerUp(hand,12,10);
 const ringUp=isGestureFingerUp(hand,16,14);
 const pinkyUp=isGestureFingerUp(hand,20,18);
 const pinchDistance=Math.hypot(hand[4].x-hand[8].x,hand[4].y-hand[8].y);
 const pinch=pinchDistance<0.06;
 const thumbUp=hand[4].y<hand[3].y&&!indexUp&&!middleUp&&!ringUp&&!pinkyUp;
 const openPalm=indexUp&&middleUp&&ringUp&&pinkyUp;
 const fist=!indexUp&&!middleUp&&!ringUp&&!pinkyUp;
 const pointing=indexUp&&!middleUp&&!ringUp&&!pinkyUp;
 let gesture='Ninguno';
 if(pinch) gesture='Pellizco';
 else if(thumbUp) gesture='Pulgar arriba';
 else if(openPalm) gesture='Mano abierta';
 else if(pointing) gesture='Índice';
 else if(fist) gesture='Puño';
 gestureText.textContent='Gesto: '+gesture;
 const now=Date.now();
 if(now-lastGestureAction<1200) return;
 if(gesture==='Mano abierta') createGestureCard();
 else if(gesture==='Puño') deleteGestureCard();
 else if(gesture==='Índice') changeGestureCardColor();
 else if(gesture==='Pulgar arriba') toggleGestureTheme();
 else if(gesture==='Pellizco') toggleGestureCardSize();
 else return;
 lastGestureAction=now;
}
function createGestureCard() {
 gestureCardCount++;
 $('emptyMessage')?.remove();
 const card=document.createElement('article');
 card.className='gesture-card';
 card.textContent='Idea '+gestureCardCount;
 gestureCards.appendChild(card);
}
function deleteGestureCard() {
 const last=gestureCards.querySelector('.gesture-card:last-child');
 if(last) last.remove();
 if(!gestureCards.querySelector('.gesture-card')) gestureCards.innerHTML='<p id="emptyMessage" class="empty-cards">No hay tarjetas. Abre la mano para crear una.</p>';
}
function changeGestureCardColor() {
 const last=gestureCards.querySelector('.gesture-card:last-child');
 if(!last) return;
 gestureColorIndex=(gestureColorIndex+1)%gestureColors.length;
 last.style.backgroundColor=gestureColors[gestureColorIndex];
}
function toggleGestureTheme() {
 document.body.classList.toggle('dark');
 $('theme-toggle').textContent=document.body.classList.contains('dark')?'☀':'◐';
}
function toggleGestureCardSize() {
 gestureLargeMode=!gestureLargeMode;
 gestureCards.classList.toggle('large',gestureLargeMode);
}
