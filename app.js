/* Página de microcapacitaciones. No guarda nada en el celular y no contiene nómina, video ni respuestas.
   Código común a todos los clientes; lo propio de cada uno está en <cliente>/config.js. Link general: /<cliente>/ ; directo a un tema: /<cliente>/?t=A1 */
if (window.top !== window.self) throw new Error('No se permite dentro de otra página');   // contra copias en un marco
const directo = new URLSearchParams(location.search).get('t'), m = document.getElementById('m');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
let token = '', urls = {}, datos = null, tema = null, viaje = 0;   // viaje: si la persona cambió de pantalla, lo que estaba cargando no la pisa
const MSJ = {
  dni: 'No encontramos ese DNI. Revisalo y probá de nuevo. Si sigue sin andar, avisale a tu supervisor.',
  bloqueado: 'Hubo muchos intentos con DNI equivocado. Esperá 10 minutos y probá de nuevo.',
  tema: 'Ese tema no está en tu lista.', sesion: 'Pasó mucho tiempo. Volvé a ingresar tu DNI.',
  tope: 'Llegaste al máximo de ingresos por hoy. Avisale a tu supervisor.',
  video: 'Primero tenés que ver el video completo.', red: 'No hay señal suficiente. Probá de nuevo en un rato.',
};
function el(t, txt, o) { const x = document.createElement(t); if (txt) x.textContent = txt; return Object.assign(x, o || {}); }
function ver(osc, ...n) { document.body.className = osc ? 'osc' : ''; m.replaceChildren(...n); scrollTo(0, 0); }
async function pedir(accion, extra, veces = 3) {
  for (let i = 0; i < veces; i++) {
    const c = new AbortController(), r = setTimeout(() => c.abort(), 45000);
    try { return await (await fetch(API, { method: 'POST', body: JSON.stringify({ accion, token, tema: tema && tema.id, ...extra }), signal: c.signal, cache: 'no-store', credentials: 'omit' })).json(); }
    catch (e) { await new Promise(s => setTimeout(s, 1500 * (i + 1))); } finally { clearTimeout(r); }
  }
  return { error: 'red' };
}
function boton(txt, f, clase) { return el('button', txt, { type: 'button', className: clase || '', onclick: () => f() }); }
function falla(e, otra) { if (e === 'sesion') return ingreso(e); ver(true, el('p', MSJ[e] || 'Algo falló. Probá de nuevo.', { className: 'err' }), boton('Probar de nuevo', otra), ...(datos ? [boton('Volver al inicio', inicio, 'sec')] : [])); }

function barra(hechos, total) { const b = el('div', '', { className: 'barra' }), i = el('i'); i.style.width = (total ? hechos / total * 100 : 0) + '%'; b.append(i); return b; }
function limpiar() { Object.values(urls).forEach(u => URL.revokeObjectURL(u)); token = ''; urls = {}; datos = null; tema = null; viaje++; }
function salir() { const t = token; limpiar(); if (t) fetch(API, { method: 'POST', body: JSON.stringify({ accion: 'salir', token: t }), keepalive: true, credentials: 'omit' }).catch(() => {}); ingreso(); }

function ingreso(error) {
  limpiar();
  const i = el('input', '', { inputMode: 'numeric', autocomplete: 'off', maxLength: 10, id: 'dni' }), l = el('label', 'Tu DNI, sin puntos', { htmlFor: 'dni' });
  const b = boton('Entrar', async () => {
    const dni = i.value.replace(/\D/g, ''); if (dni.length < 7) return ingreso('dni');
    b.disabled = true; b.textContent = 'Buscando...';
    const r = await pedir('entrar', { dni }); if (r.error) return ingreso(r.error);
    token = r.token; datos = r.inicio; confirmar(r.nombre);
  });
  i.onkeydown = e => { if (e.key === 'Enter') b.click(); };
  ver(true, el('p', EMPRESA, { className: 'rot' }), el('h1', 'Capacitaciones cortas'), el('p', 'Un video de pocos minutos y unas preguntas.'), ...(error ? [el('p', MSJ[error] || 'Algo falló. Probá de nuevo.', { className: 'err' })] : []),
    l, i, b, el('p', 'Tu DNI y tus respuestas los ve solo ' + EMPRESA + ', para registrar esta capacitación. Para corregir tus datos, avisale a tu supervisor.', { className: 'chico' }));
}
function confirmar(nombre) {
  const t = directo && datos.temas.find(x => x.id === directo);
  ver(false, el('h1', '¿Sos vos?'), el('h2', nombre), boton('Sí, soy yo', () => t ? abrir(t) : inicio(directo ? 'tema' : '')), boton('No, corregir DNI', salir, 'sec'));
}

// ---------- inicio ----------
const nomMes = x => MESES[Number(x.slice(5)) - 1] || '';
const delMes = () => datos.temas.filter(t => t.mes === datos.mes);
const siguiente = () => [...delMes(), ...datos.temas.filter(t => t.mes !== datos.mes)].find(t => t.estado !== 'aprobado');
function avance() { const d = delMes(), h = d.filter(t => t.estado === 'aprobado').length; return d.length ? [el('p', `${h} de ${d.length} ${d.length === 1 ? 'tema' : 'temas'} de ${nomMes(datos.mes)}`), barra(h, d.length)] : []; }
function fila(t) {
  const b = boton('', () => abrir(t), 'fila'), e = { aprobado: 'Aprobado', repetir: 'Para repetir', pendiente: 'Pendiente' }[t.estado];
  b.append(el('span', t.estado === 'aprobado' ? '✓' : '', { className: 'marca ' + t.estado }), el('span', t.titulo, { className: 'tit' }), el('span', e, { className: 'est ' + t.estado })); return b;
}
function grupo(titulo, ts, vacio) { return [el('h2', titulo, { className: 'sub' }), ...(ts.length ? ts.map(fila) : [el('p', vacio)])]; }
function inicio(aviso) {
  viaje++; tema = null;
  const cab = el('header'), iz = el('div'); iz.append(el('p', EMPRESA, { className: 'rot' }), el('h1', 'Hola, ' + datos.nombre), el('p', [datos.actividad, datos.frente].filter(Boolean).join(' · ')));
  cab.append(iz, boton('Salir', salir, 'txt'));
  const sig = siguiente(), dest = el('div', '', { className: 'tarj dest' }), d = delMes(), antes = datos.temas.filter(t => t.mes !== datos.mes);
  if (sig) dest.append(el('p', 'Seguí con este', { className: 'chico' }), el('h2', sig.titulo), el('p', `${sig.min} min · ${sig.preguntas} preguntas${sig.vence ? ' · hasta el ' + sig.vence : ''}`), boton(sig.estado === 'repetir' ? 'Repetir' : 'Empezar', () => abrir(sig)));
  else dest.append(el('h2', datos.temas.length ? '¡Estás al día!' : 'Todavía no tenés temas'), el('p', datos.temas.length ? 'Aprobaste todos tus temas. Podés volver a verlos cuando quieras.' : 'Avisale a tu supervisor si esperabas uno.'));
  const viejos = el('details'), falta = antes.filter(t => t.estado !== 'aprobado').length, caja = el('div', '', { className: 'ops' });
  caja.append(...antes.slice().reverse().map(fila)); viejos.append(el('summary', 'Meses anteriores' + (falta ? ` (${falta} sin aprobar)` : '')), caja);
  ver(false, cab, ...(aviso && MSJ[aviso] ? [el('p', MSJ[aviso], { className: 'err' })] : []), ...avance(), dest,
    ...grupo('Para todos', d.filter(t => t.paraTodos), 'Este mes no hay temas para todos.'),
    ...(datos.actividad ? grupo('De tu actividad: ' + datos.actividad, d.filter(t => !t.paraTodos), 'Este mes no hay temas de tu actividad.') : []), ...(antes.length ? [viejos] : []));
}
function abrir(t) { if (!history.state) history.pushState({ tema: 1 }, ''); tema = t; bajar(); }
addEventListener('popstate', () => { if (datos) inicio(); });   // "atrás" del celular vuelve al inicio, no cierra

// ---------- tema ----------
async function bajar() {
  const yo = ++viaje, t = tema; if (urls[t.id]) return video();
  const b = barra(3, 100);
  ver(true, el('p', t.titulo, { className: 'rot' }), el('h2', 'Cargando el video'), b, el('p', 'Con poca señal puede tardar unos minutos. No cierres la página.'), boton('Volver al inicio', inicio, 'sec'));
  const ps = [];
  for (let n = 0, tot = 1; n < tot; n++) {
    const r = await pedir('video', { parte: n }, 5); if (yo !== viaje) return; if (r.error) return falla(r.error, bajar);
    tot = r.partes; ps.push(Uint8Array.from(atob(r.datos), c => c.charCodeAt(0))); b.firstChild.style.width = (n + 1) / tot * 100 + '%';
  }
  urls[t.id] = URL.createObjectURL(new Blob(ps, { type: 'video/mp4' })); video();
}
function video() {
  viaje++; let max = 0; const v = el('video', '', { src: urls[tema.id], controls: true, playsInline: true, disablePictureInPicture: true });
  v.setAttribute('controlslist', 'nodownload noplaybackrate');
  const b = boton('Ir a las preguntas', quiz); b.disabled = true;
  v.ontimeupdate = () => { if (!v.seeking && v.currentTime < max + 1.5) max = Math.max(max, v.currentTime); };
  v.onseeked = () => { if (v.currentTime > max + 1.5) v.currentTime = max; };   // se puede volver atrás, no adelantar
  v.onratechange = () => { if (v.playbackRate > 1) v.playbackRate = 1; };
  v.onended = () => { if (max < v.duration - 2) return void (v.currentTime = max); b.disabled = false; b.focus(); };
  ver(true, el('p', tema.titulo, { className: 'rot' }), v, el('p', 'Mirá el video completo para pasar a las preguntas.'), b, boton('Volver al inicio', inicio, 'sec'));
}
async function quiz() {
  const yo = ++viaje;
  ver(false, el('h2', 'Cargando las preguntas...'));
  const r = await pedir('quiz'); if (yo !== viaje) return; if (r.error) return falla(r.error, r.error === 'video' ? video : quiz);
  const resp = {};
  (function paso(k) {
    if (k === r.preguntas.length) return enviar(resp);
    const q = r.preguntas[k], b = boton(k + 1 < r.preguntas.length ? 'Siguiente' : 'Terminar', () => paso(k + 1)); b.disabled = true;
    const ba = barra(k + 1, r.preguntas.length);
    const ls = Object.keys(q.opciones); for (let x = ls.length - 1; x > 0; x--) { const y = Math.floor(Math.random() * (x + 1)); [ls[x], ls[y]] = [ls[y], ls[x]]; }
    const g = el('div'); g.setAttribute('role', 'radiogroup'); g.className = 'ops';
    ls.forEach(l => { const o = boton(q.opciones[l], () => { g.childNodes.forEach(z => z.setAttribute('aria-checked', z === o)); resp[q.n] = l; b.disabled = false; }, 'op'); o.setAttribute('role', 'radio'); o.setAttribute('aria-checked', false); g.append(o); });
    ver(false, el('p', `Pregunta ${k + 1} de ${r.preguntas.length}`), ba, el('h2', q.pregunta), g, b);
  })(0);
}
async function enviar(respuestas) {
  const yo = ++viaje, quien = token;
  ver(false, el('h2', 'Guardando tus respuestas...'));
  const r = await pedir('responder', { respuestas }, 5); if (token !== quien) return;   // ya salió: no mostrar sus datos a quien entró después
  if (r.inicio) datos = r.inicio;
  if (yo !== viaje) { if (!tema) inicio(); return; }
  if (r.error) return falla(r.error, () => enviar(respuestas));
  const er = r.errores.map(e => { const d = el('div', '', { className: 'tarj' }); d.append(el('strong', e.pregunta), el('p', '✗ Tu respuesta: ' + e.elegida, { className: 'resp mal' }), el('p', '✓ Correcta: ' + e.correcta, { className: 'resp bien' }), el('p', e.explicacion, { className: 'chico' })); return d; });
  const sig = siguiente();
  ver(false, ...(r.aprobo ? [el('div', '✓', { className: 'ok' })] : []), el('h1', `${r.aprobo ? 'Aprobaste' : 'Todavía no'}: ${r.aciertos} de ${r.total}`),
    ...(r.aprobo ? [el('p', 'Ya quedó registrado.')] : []), ...(er.length ? [el('p', 'Repasá esto:')] : []), ...er,
    ...(r.aprobo ? [...avance(), ...(sig ? [el('p', `Siguiente tema: ${sig.titulo} · ${sig.min} min`, { className: 'tarj' }), boton('Ir al siguiente tema', () => abrir(sig))] : [el('h2', '¡Estás al día!')])]
      : [boton('Responder de nuevo', quiz), boton('Ver el video otra vez', video, 'sec')]),
    boton('Volver al inicio', inicio, 'sec'), boton('Salir', salir, 'txt'));
}
ingreso();
