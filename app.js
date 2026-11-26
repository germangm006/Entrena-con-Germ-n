'use strict';

const paths = {
  heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z',
  home:'m3 10 9-7 9 7v10H3z M9 20v-7h6v7', leaf:'M20 4C9 4 4 8 4 14a6 6 0 0 0 6 6c6 0 10-6 10-16Z M3 21l10-10',
  chart:'M4 4v16h16 M8 15v-3 M13 15V8 M18 15V5', settings:'M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1 M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0Z',
  cal:'M8 3v4m8-4v4M3 10h18 M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  lock:'M7 10V7a5 5 0 0 1 10 0v3 M4 10h16v11H4z M12 14v3', play:'m8 4 13 8-13 8z',
  trophy:'M7 3h10v8a5 5 0 0 1-10 0z M7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 4v5m-4 0h8',
  alert:'M12 3 2 21h20L12 3Z M12 9v5m0 3h.01'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(element => element.insertAdjacentHTML('afterbegin', icon(element.dataset.icon)));

const view = document.querySelector('#vista');
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const dateKey = date => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
const fromKey = key => new Date(key+'T12:00:00');
const format = (date, options) => date.toLocaleDateString('es-ES',options);
const today = () => dateKey(new Date());
const monday = date => {
  const start = new Date(date);
  start.setDate(date.getDate() - (date.getDay()+6)%7);
  return start;
};
const dayNames = ['Lunes','Miércoles','Viernes'];
const feel = ['Bien','Algo cansada','Muy cansada','Dolor o molestias','Mareo','Dolor u opresión en el pecho, falta de aire fuera de lo habitual o sensación de desmayo'];
const alarm = 'Detén el entrenamiento. Si tienes dolor u opresión en el pecho, dificultad para respirar fuera de lo habitual o sensación de desmayo, llama a emergencias (112 en España).';
const storage = 'entrena-conmigo-v1';
let storageError = false;
let state = { logs: [], habits: {}, draft: null };
try {
  const saved = JSON.parse(localStorage.getItem(storage));
  if (saved) state = {...state,...saved};
} catch {storageError = true;}
function save() {
  try { localStorage.setItem(storage, JSON.stringify(state)); return true; }
  catch { storageError = true; return false; }
}
const published = window.PLAN_ENTRENA;
const confirmed = published?.valoracion === true && published?.limitaciones === true;
const sessions = published?.sesiones || {};
const doneDays = () => new Set(state.logs.filter(log => log.status === 'Completada').map(log => log.date));
let week = monday(new Date());
let month = new Date();
let chosen = null;
let run = null;
let route = '';
const btn = (label, action, cls = '', attrs = '') => `<button type="button" class="btn ${cls}" data-action="${action}" ${attrs}>${label}</button>`;
const notice = (title, copy, urgent = false) => `<div class="notice ${urgent ? 'alarm' : ''}" role="status">${icon(urgent?'alert':'lock')}<div><strong>${title}</strong><p>${copy}</p></div></div>`;
function page(html, focus = true) {
  view.innerHTML = (storageError ? notice('Guardado local no disponible','Revisa los permisos o el espacio del navegador. Los cambios podrían perderse al cerrar la página.') : '') + html;
  if (focus) view.focus();
}
function days() {
  return [0,2,4].map(offset => {
    const date = new Date(week);
    date.setDate(date.getDate()+offset);
    return date;
  });
}
function moveWeek(amount) {
  week.setDate(week.getDate()+7*amount);
  home(false);
}
function validSession(session) {
  return typeof session?.nombre === 'string' && session.nombre.trim() && Number.isInteger(session.minutos) && session.minutos >= 1 &&
    session.minutos <= 30 && Array.isArray(session.ejercicios) && session.ejercicios.length > 0 && session.ejercicios.every(ex =>
      typeof ex.nombre === 'string' && ex.nombre.trim() && typeof ex.pasos === 'string' && ex.pasos.trim() &&
      Number.isInteger(ex.series) && ex.series >= 1 && ex.series <= 20 &&
      typeof ex.reps === 'string' && ex.reps.trim() && validSeconds(ex.segundos) && validSeconds(ex.descanso) && videoInfo(ex.video));
}
const validSeconds = value => Number.isInteger(value) && value >= 0 && value <= 600;
function videoInfo(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.replace(/^www\./,'');
    const id = host === 'youtu.be' ? url.pathname.slice(1) :
      host === 'youtube.com' ? url.searchParams.get('v') || url.pathname.split('/')[2] : null;
    if (id && /^[\w-]{11}$/.test(id)) return {embed:'https://www.youtube-nocookie.com/embed/'+id, link:url.href};
    if (/\.(mp4|webm)$/i.test(url.pathname)) return {source:url.href, link:url.href};
    return {link:url.href};
  } catch {return null;}
}
const active = key => confirmed && validSession(sessions[key]);
function home(focus = true) {
  const dates = days();
  const keys = dates.map(dateKey);
  const completed = new Set(state.logs.filter(log => log.status === 'Completada').map(log => log.planned || log.date));
  const count = keys.filter(key => completed.has(key)).length;
  const first = keys.find(key => key >= today() && active(key) && !completed.has(key)) ||
    keys.find(key => active(key) && !completed.has(key)) || keys.find(active);
  const lastDay = new Date(week);
  lastDay.setDate(lastDay.getDate()+6);
  const range = date => format(date, {day:'numeric', month:'short'});
  page(`<section class="hero"><div class="hero-content"><span class="eyebrow">${icon('heart')} Tu espacio para cuidarte</span>
    <h1>Entrena con Germán</h1><p>Muévete en casa, a tu ritmo, con el apoyo de tu entrenador.</p>
    ${btn(icon(first?'play':'lock')+' Empezar entrenamiento','start','',first ? `data-key="${first}"` : 'disabled')}
    </div><div class="hero-photo" role="img" aria-label="Mujer sentada en una silla en casa"></div></section>
    ${confirmed ? '' : notice('Pendiente de valoración inicial','Tu entrenador activará las sesiones cuando haya realizado la valoración y aclarado las limitaciones médicas.')}
    <section aria-labelledby="week-title"><div class="heading"><div><h2 id="week-title">Entrenamientos de la semana</h2><p>${range(week)} – ${range(lastDay)} · ${count} de 3 completados</p></div>
    <div class="actions" style="margin:0">${btn('Anterior','prev-week','secondary')}${btn('Siguiente','next-week','secondary')}</div></div>
    <div class="grid">${keys.map((key,i) => {
      const ready = active(key), done = completed.has(key);
      return `<article class="card workout"><span class="tile ${['','green','peach'][i]}">${icon('cal')}</span><div><h3>${dayNames[i]} <span class="small">${dates[i].getDate()}</span></h3>
      <p>${ready ? escape(sessions[key].nombre)+' · '+sessions[key].minutos+' min' : 'Entrenamiento en casa'}</p>
      <span class="pill ${done?'done':''}">${done?'Completado':ready?'Disponible':confirmed?'Sin sesión programada':'Pendiente de activación'}</span>
      ${ready ? '<div class="inline-button">'+btn('Ver sesión','start','secondary',`data-key="${key}"`)+'</div>' : ''}</div></article>`;
    }).join('')}</div></section>
    <div class="lower"><a class="card quick" href="#habitos"><span class="tile green">${icon('leaf')}</span><div><h3>Mis hábitos</h3><p>Paseos, agua, descanso y alimentación.</p></div></a>
    <a class="card quick" href="#progreso"><span class="tile">${icon('trophy')}</span><div><h3>Mi progreso</h3><p>${doneDays().size} puntos por constancia</p></div></a></div>`,focus);
}
function precheck(key) {
  if (!active(key)) return;
  chosen = key;
  page(`<section class="narrow"><h1>Antes de empezar</h1><p class="intro">${escape(sessions[key].nombre)} · ${sessions[key].minutos} min previstos</p>
  <form class="card" id="precheck"><label class="field">¿Cómo te encuentras ahora?
  <select name="feel" required><option value="">Elige una opción</option>${feel.map((text,i)=>`<option value="${i}">${text}</option>`).join('')}</select></label>
  <div id="pre-message"></div><div class="actions"><button class="btn" type="submit" disabled>Empezar entrenamiento</button>${btn('Volver','home','secondary')}</div></form></section>`);
}
function preMessage(index) {
  if (index === 5) return notice('Sesión bloqueada',alarm,true);
  if (index >= 2) return notice('Deja la sesión para otro momento','Cuéntale a tu entrenador cómo te encuentras antes de volver a entrenar.',true);
  return '';
}
function begin(index) {
  if (!chosen || !active(chosen) || ![0,1].includes(index)) return;
  run = {key:chosen, session:sessions[chosen], pre:feel[index], index:0, set:1, skipped:0, phase:'work', paused:false, until:null, left:0};
  phase('work',false);
}
function currentExercise() { return run.session.ejercicios[run.index]; }
function phase(type, auto) {
  const seconds = currentExercise()[type === 'work'?'segundos':'descanso'];
  run.phase = type;
  run.paused = false;
  run.left = seconds;
  run.until = auto && seconds ? Date.now()+1000*seconds : null;
  workout();
}
function timerLeft() { return run.until ? Math.max(0,Math.ceil((run.until-Date.now())/1000)) : run.left; }
const clock = n => `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;
function workout(focus = true) {
  const ex = currentExercise(), resting = run.phase === 'rest', video = videoInfo(ex.video);
  const steps = ex.pasos.split('\n').filter(line => line.trim());
  const left = timerLeft();
  const visual = video.embed ? `<div id="demonstration">${btn('Reproducir vídeo','embed','secondary')}</div>` : video.source ? `<video class="video" controls playsinline preload="none" src="${escape(video.source)}"></video>` : '';
  page(`<section class="narrow"><p class="intro">Ejercicio ${run.index+1} de ${run.session.ejercicios.length}</p>
    <h1>${resting?'Descansa':escape(ex.nombre)}</h1>
    <div class="metrics"><span class="pill">Serie ${run.set} de ${ex.series}</span><span class="pill">${escape(ex.reps)} repeticiones</span><span class="pill">${ex.descanso} s de descanso</span></div>
    <div class="card">${resting ? '<p>Respira con normalidad y tómate el tiempo que necesites.</p>' :
      `<h2>Cómo hacerlo</h2>${visual}<p><a href="${escape(video.link)}" target="_blank" rel="noopener noreferrer">Ver demostración (requiere internet)</a></p><ol>${steps.map(step=>'<li>'+escape(step)+'</li>').join('')}</ol><p>Suelta el aire al hacer el esfuerzo. Evita aguantar la respiración.</p>`}
    ${(resting || ex.segundos) ? `<div class="timer" id="timer" role="timer" aria-live="off">${clock(left)}</div><p id="timer-message" role="status">${left === 0?'Tiempo terminado.':run.paused?'En pausa.':''}</p>` : ''}
    <div class="actions">${run.paused ? btn('Continuar sesión','resume') : (!resting && ex.segundos && !run.until && left > 0 ? btn('Iniciar temporizador','timer-start') : '')}
    ${btn(resting?'Continuar al ejercicio':'Terminar serie','advance','secondary',run.paused || (resting && left > 0) ? 'disabled' : '')}
    ${run.paused?'':btn('Pausar','pause','secondary')}</div></div>
    <div class="actions">${resting?'':btn('Omitir ejercicio','skip','secondary')}${btn('Tengo un síntoma','symptom','danger')}${btn('Finalizar sesión','finish','secondary')}</div></section>`,focus);
}
function advance() {
  if (!run || run.paused) return;
  if (run.phase === 'rest') {
    if (timerLeft() > 0) return;
    if (run.set < currentExercise().series) { run.set++; phase('work', false); }
    else nextExercise();
  } else if (run.set < currentExercise().series || run.index+1 < run.session.ejercicios.length) {
    if (currentExercise().descanso > 0) phase('rest',true);
    else if (run.set < currentExercise().series) {run.set++; phase('work',false);}
    else nextExercise();
  } else nextExercise();
}
function nextExercise() {
  run.index++;
  run.set = 1;
  if (run.index >= run.session.ejercicios.length) feedback(run.skipped ? 'Parcial' : 'Completada');
  else phase('work',false);
}
function pause() {
  run.left = timerLeft();
  run.resumeTimer = !!run.until && run.left > 0;
  run.until = null;
  run.paused = true;
}
function symptom() {
  pause();
  page(`<section class="narrow"><h1>Entrenamiento detenido</h1>${notice('Para y descansa',alarm,true)}
    <form id="symptom" class="card"><label class="field">¿Qué has sentido?<select name="feel" required><option value="">Elige una opción</option>
    ${feel.slice(2).map(text=>'<option>'+escape(text)+'</option>').join('')}</select></label>
    <button class="btn danger" type="submit">Finalizar y registrar</button><div class="actions">${btn('Finalizar sin indicar síntoma','symptom-none','secondary')}</div></form></section>`);
}
function feedback(status, reason = '') {
  run.until = null;
  page(`<section class="narrow"><h1>${status==='Completada'?'¡Bien hecho!':'Sesión finalizada'}</h1>
    <p class="intro">${status==='Completada'?'Has completado tu entrenamiento.':'Puedes registrar cómo te has sentido.'}</p>
    <form id="feedback" class="card" data-status="${status}" data-reason="${escape(reason)}">
    <label class="field">¿Cómo te encuentras ahora?<select name="feel"><option value="">Prefiero no indicarlo</option>${feel.map((text,i)=>`<option value="${i}">${text}</option>`).join('')}</select></label>
    <div id="post-message"></div><label class="field">Algo que quieras contar (opcional)<textarea name="notes" maxlength="250" rows="3"></textarea></label>
    <button class="btn" type="submit">Guardar sesión</button></form></section>`);
}
function finishLog(form) {
  const data = new FormData(form);
  const feeling = data.get('feel');
  const status = form.dataset.status === 'Completada' && Number(feeling) >= 2 ? 'Finalizada con síntomas' : form.dataset.status;
  const log = {date:today(), planned:run.key, name:run.session.nombre, pre:run.pre, post:feeling === '' ? '' : feel[Number(feeling)],
    notes:data.get('notes').trim(), status, reason:form.dataset.reason, skipped:run.skipped, points:status === 'Completada' && !doneDays().has(today()) ? 1:0};
  state.logs.unshift(log);
  save();
  run = null;
  summary(log);
}
function summary(log) {
  const message = ['Entrena con Germán', 'Fecha: '+format(fromKey(log.date),{dateStyle:'long'}),'Sesión: '+log.name,
    'Resultado: '+log.status,'Antes: '+log.pre,log.post && 'Después: '+log.post,log.reason && 'Motivo de la parada: '+log.reason,
    log.skipped > 0 && 'Ejercicios omitidos: '+log.skipped,log.notes && 'Comentario: '+log.notes].filter(Boolean).join('\n');
  page(`<section class="narrow"><h1>${log.status==='Completada'?'¡Bien hecho!':'Resumen de la sesión'}</h1>
  <p class="intro">${log.points ? 'Has ganado un punto por constancia.' : escape(log.status)}</p>
  <div class="card"><label class="field">Mensaje para tu entrenador<textarea id="share" class="share-text" readonly>${escape(message)}</textarea></label>
    <div class="actions"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(message)}" target="_blank" rel="noopener noreferrer">Compartir por WhatsApp</a>
    ${btn('Copiar resumen','copy','secondary')}${btn('Volver al inicio','home','secondary')}</div><p id="copy-result" role="status"></p></div></section>`);
}

let habitDate = today();
function habits(focus = true) {
  const entry = state.habits[habitDate] || {};
  page(`<section class="narrow"><h1>Mis hábitos</h1><p class="intro">Anota cómo ha ido tu día.</p>
    <form class="card" id="habits"><label class="field">Día<input type="date" name="date" value="${habitDate}" max="${today()}" required></label>
    <label class="field">Paseo (minutos)<input type="number" inputmode="numeric" name="walk" min="0" max="1440" value="${escape(entry.walk)}"></label>
    <label class="field">Agua (vasos)<input type="number" inputmode="numeric" name="water" min="0" max="100" value="${escape(entry.water)}"></label>
    <label class="field">¿Cómo has descansado?<select name="sleep"><option value="">Sin registrar</option>${['Bien','Regular','Mal'].map(item=>`<option ${entry.sleep===item?'selected':''}>${item}</option>`).join('')}</select></label>
    <label class="field">¿Cómo han ido tus comidas?<textarea name="food" rows="3" maxlength="250">${escape(entry.food)}</textarea></label>
    <button class="btn" type="submit">Guardar hábitos</button><p id="habits-result" role="status"></p></form></section>`,focus);
}
function progress(focus = true) {
  const first = new Date(month.getFullYear(),month.getMonth(),1);
  const length = new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const points = doneDays(), title = format(first,{month:'long',year:'numeric'});
  page(`<section class="narrow"><h1>Mi progreso</h1><p class="intro">${points.size} ${points.size===1?'punto':'puntos'} por constancia. Un punto por día con una sesión completada.</p>
    <section class="card"><div class="heading" style="margin-top:0"><h2 style="text-transform:capitalize">${title}</h2><div class="actions" style="margin:0">
    ${btn('Anterior','prev-month','secondary')}${btn('Siguiente','next-month','secondary')}</div></div>
    <div class="cal" aria-label="Calendario de entrenamientos">${['L','M','X','J','V','S','D'].map(day=>'<span aria-hidden="true">'+day+'</span>').join('')}
    ${'<span aria-hidden="true"></span>'.repeat((first.getDay()+6)%7)}
    ${Array.from({length},(_,i)=>{
      const day = i+1;
      const hit = points.has(dateKey(new Date(first.getFullYear(),first.getMonth(),day)));
      return `<span class="${hit?'hit':''}" aria-label="${day} de ${title}${hit?', entrenamiento completado':''}">${day}</span>`;
    }).join('')}</div><p class="small"><span class="pill done">Completado</span></p></section>
    <div class="heading"><h2>Historial</h2></div><div class="stack">${state.logs.length ? state.logs.map((log,i)=>`<article class="card"><h3>${escape(log.name)}</h3>
    <p>${format(fromKey(log.date),{dateStyle:'medium'})} · ${escape(log.status)}</p><div class="actions">${btn('Ver resumen','log','secondary',`data-index="${i}"`)}</div></article>`).join('') : '<p>Tus sesiones guardadas aparecerán aquí.</p>'}</div></section>`,focus);
}

let editDate = dateKey(monday(new Date()));
const emptySession = () => ({nombre:'',minutos:10,ejercicios:[]});
const emptyExercise = () => ({nombre:'',pasos:'',series:1,reps:'',segundos:0,descanso:0,video:''});
function draft() {
  if (!state.draft) state.draft = JSON.parse(JSON.stringify(published || {valoracion:false,limitaciones:false,sesiones:{}}));
  return state.draft;
}
function field(label, name, value, type='text', attrs='') {
  return `<label class="field">${label}<input name="${name}" value="${escape(value)}" type="${type}" ${attrs}></label>`;
}
function trainer(focus = true) {
  const plan = draft(), session = plan.sesiones[editDate] || emptySession();
  page(`<section class="narrow editor"><h1>Panel del entrenador</h1><p class="intro">Prepara el plan aquí. Para enviarlo a la usuaria, descarga el archivo y publícalo siguiendo la guía de entrega.</p>
    <div class="stack"><section class="card"><h2>Valoración inicial</h2>
    <label class="check"><input type="checkbox" data-confirm="valoracion" ${plan.valoracion?'checked':''}> He realizado la valoración inicial.</label>
    <label class="check"><input type="checkbox" data-confirm="limitaciones" ${plan.limitaciones?'checked':''}> He aclarado las limitaciones médicas.</label></section>
    <section class="card"><h2>Editar un entrenamiento</h2>
    ${field('Fecha de la sesión','edit-date',editDate,'date')}<p class="small">Elige un lunes, miércoles o viernes.</p>
    ${field('Nombre de la sesión','nombre',session.nombre,'text','maxlength="80" data-session')}
    ${field('Duración prevista en minutos','minutos',session.minutos,'number','min="1" max="30" data-session')}
    ${session.ejercicios.map((ex,i)=>`<fieldset class="exercise-edit" data-exercise="${i}"><legend>Ejercicio ${i+1}</legend>
      ${field('Nombre del ejercicio','nombre',ex.nombre,'text','maxlength="80"')}
      <label class="field">Instrucciones (un paso por línea)<textarea name="pasos" rows="3" maxlength="700">${escape(ex.pasos)}</textarea></label>
      <div class="row">${field('Series','series',ex.series,'number','min="1" max="20"')}${field('Repeticiones','reps',ex.reps,'text','maxlength="32"')}</div>
      <div class="row">${field('Temporizador (segundos)','segundos',ex.segundos,'number','min="0" max="600"')}${field('Descanso (segundos)','descanso',ex.descanso,'number','min="0" max="600"')}</div>
      ${field('Enlace HTTPS al vídeo','video',ex.video,'url','maxlength="500"')}
      ${btn('Quitar ejercicio','remove-ex','secondary',`data-index="${i}"`)}</fieldset>`).join('')}
    <p class="small">Usa 0 para prescindir del temporizador o del descanso. Añade una demostración revisada por ti en cada ejercicio.</p>
    <div class="actions">${btn('Añadir ejercicio','add-ex','secondary')}${plan.sesiones[editDate]?btn('Eliminar sesión','remove-session','secondary'):''}</div>
    </section><section class="card"><h2>Publicar el plan</h2><p>Los cambios se guardan como borrador en este navegador. Descarga el archivo y sustituye el plan de la web para activar o actualizar las sesiones.</p>
    <div class="actions">${btn('Descargar plan.js','export')}${btn('Recargar plan publicado','reload','secondary')}</div><p id="editor-result" role="status"></p></section></div></section>`,focus);
}
function exportPlan() {
  const plan = draft();
  const invalid = Object.entries(plan.sesiones).find(([key,session])=>![1,3,5].includes(fromKey(key).getDay()) || !validSession(session));
  const status = document.querySelector('#editor-result');
  if (invalid) {
    status.textContent = 'Revisa la sesión del '+format(fromKey(invalid[0]),{dateStyle:'long'})+'. Completa todos los campos y añade un vídeo HTTPS a cada ejercicio.';
    return;
  }
  const blob = new Blob(['window.PLAN_ENTRENA = '+JSON.stringify(plan,null,2)+';\n'],{type:'text/javascript'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'plan.js';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  status.textContent = plan.valoracion && plan.limitaciones ? 'Plan listo para publicar. Las sesiones incluidas podrán iniciarse después de publicarlo.' : 'Plan descargado con el entrenamiento bloqueado.';
}
function renderRoute() {
  const next = location.hash.slice(1);
  if (run) {
    if (next !== route) location.replace('#'+route);
    return;
  }
  route = ['inicio','habitos','progreso','entrenador'].includes(next) ? next : 'inicio';
  document.querySelectorAll('nav a').forEach(link => {
    if (link.hash === '#'+route) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  ({inicio:home,habitos:habits,progreso:progress,entrenador:trainer})[route]();
}
function startTimer() {
  if (run.left > 0) run.until = Date.now()+run.left*1000;
  workout();
}
const actions = {
  'prev-week':()=>moveWeek(-1), 'next-week':()=>moveWeek(1),
  'prev-month':()=>moveMonth(-1), 'next-month':()=>moveMonth(1),
  home:()=> location.hash === '#inicio' || !location.hash ? home() : location.hash='#inicio',
  start:button=>precheck(button.dataset.key),
  'timer-start':startTimer, advance,
  embed:()=>{
    const video=videoInfo(currentExercise().video);
    if (video?.embed) document.querySelector('#demonstration').innerHTML =
      `<iframe class="video" title="Demostración del ejercicio" src="${video.embed}?autoplay=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
  },
  pause:()=>{pause();workout();},
  resume:()=>{run.paused=false;if(run.resumeTimer) startTimer();else workout();},
  skip:()=>{run.skipped++;nextExercise();},
  symptom,
  'symptom-none':()=>feedback('Detenida por síntomas','Síntoma sin especificar'),
  finish:()=>{if(confirm('¿Quieres finalizar la sesión ahora?')) feedback('Parcial');},
  log:button=>summary(state.logs[Number(button.dataset.index)]),
  copy:async ()=>{
    const message = document.querySelector('#share');
    try {
      await navigator.clipboard.writeText(message.value);
      document.querySelector('#copy-result').textContent = 'Resumen copiado.';
    } catch {
      message.focus();
      message.select();
      document.querySelector('#copy-result').textContent = 'Selecciona y copia el texto del resumen.';
    }
  },
  'add-ex':()=>{
    const sessions = draft().sesiones;
    (sessions[editDate] ||= emptySession()).ejercicios.push(emptyExercise());
    save();trainer(false);view.querySelector('fieldset:last-of-type input')?.focus();
  },
  'remove-ex':button=>{draft().sesiones[editDate].ejercicios.splice(Number(button.dataset.index),1);save();trainer();},
  'remove-session':()=>{if(confirm('¿Quieres eliminar esta sesión del borrador?')){delete draft().sesiones[editDate];save();trainer();}},
  reload:()=>{if(confirm('¿Quieres sustituir el borrador por el plan publicado?')){state.draft=null;save();trainer();}},
  export:exportPlan
};
function moveMonth(offset) {
  month = new Date(month.getFullYear(),month.getMonth()+offset,1);
  progress(false);
}
view.addEventListener('click',event=>{
  const button = event.target.closest('[data-action]');
  if (button && !button.disabled) actions[button.dataset.action]?.(button);
});
view.addEventListener('input',event=>{
  const field = event.target;
  const editor = field.closest('.editor');
  if (editor && (field.matches('[data-session]') || field.closest('[data-exercise]'))) {
    const session = draft().sesiones[editDate] ||= emptySession();
    const exercise = field.closest('[data-exercise]');
    const target = exercise ? session.ejercicios[Number(exercise.dataset.exercise)] : session;
    target[field.name] = field.type === 'number' ? (field.value === '' ? null : Number(field.value)) : field.value;
    save();
  }
});
view.addEventListener('change',event=>{
  const field = event.target;
  if (field.form?.id === 'precheck') {
    const index = field.value === '' ? -1 : Number(field.value);
    document.querySelector('#pre-message').innerHTML = preMessage(index);
    field.form.querySelector('[type=submit]').disabled = ![0,1].includes(index);
  } else if (field.form?.id === 'feedback' && field.name === 'feel') {
    document.querySelector('#post-message').innerHTML = preMessage(Number(field.value));
  } else if (field.form?.id === 'habits' && field.name === 'date' && field.value && field.checkValidity()) {
    habitDate = field.value;
    habits(false);
    view.querySelector('[name=date]').focus();
  } else if (field.name === 'edit-date') {
    if (field.value && [1,3,5].includes(fromKey(field.value).getDay())) {
      editDate = field.value;
      trainer(false);
      view.querySelector('[name=edit-date]').focus();
    } else {
      field.value=editDate;
      alert('Elige un lunes, miércoles o viernes.');
    }
  } else if (field.dataset.confirm) {
    draft()[field.dataset.confirm]=field.checked;
    save();
  }
});
view.addEventListener('submit',event=>{
  event.preventDefault();
  const form = event.target, data = new FormData(form);
  if (form.id === 'precheck' && data.get('feel') !== '') begin(Number(data.get('feel')));
  if (form.id === 'symptom') feedback('Detenida por síntomas',data.get('feel'));
  if (form.id === 'feedback') finishLog(form);
  if (form.id === 'habits') {
    state.habits[habitDate] = Object.fromEntries(data);
    document.querySelector('#habits-result').textContent = save() ? 'Hábitos guardados.' : 'No se ha podido guardar en este navegador.';
  }
});
setInterval(()=>{
  if (!run?.until) return;
  const left = timerLeft(), display = document.querySelector('#timer');
  if (display) display.textContent = clock(left);
  if (left === 0) {
    run.until = null;
    run.left = 0;
    const status = document.querySelector('#timer-message');
    if (status) status.textContent = 'Tiempo terminado.';
    if (run.phase === 'rest') view.querySelector('[data-action=advance]').disabled = false;
  }
},200);
window.addEventListener('hashchange',renderRoute);
window.addEventListener('beforeunload',event=>{
  if(run){event.preventDefault();event.returnValue='';}
});
renderRoute();
if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
