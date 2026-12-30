/* Página de microcapacitaciones. No guarda nada en el celular y no contiene nómina, video ni respuestas.
   Código común a todos los clientes; lo propio de cada uno está en <cliente>/config.js. Link por tema: /<cliente>/?t=A1 */
if (window.top !== window.self) throw new Error('No se permite dentro de otra página');   // contra copias en un marco
const tema = new URLSearchParams(location.search).get('t') || 'A1', m = document.getElementById('m');
let token = '', url = '';
const MSJ = {
  dni: 'No encontramos ese DNI. Revisalo y probá de nuevo. Si sigue sin andar, avisale a tu supervisor.',
  bloqueado: 'Hubo muchos intentos con DNI equivocado. Esperá 10 minutos y probá de nuevo.',
  tema: 'Este tema no está disponible. Avisale a tu supervisor.', sesion: 'Pasó mucho tiempo. Volvé a ingresar tu DNI.',
  tope: 'Llegaste al máximo de ingresos por hoy. Avisale a tu supervisor.',
  video: 'Primero tenés que ver el video completo.', red: 'No hay señal suficiente. Probá de nuevo en un rato.',
};
function el(t, txt, o) { const x = document.createElement(t); if (txt) x.textContent = txt; return Object.assign(x, o || {}); }
function ver(osc, ...n) { document.body.className = osc ? 'osc' : ''; m.replaceChildren(...n); scrollTo(0, 0); }
async function pedir(accion, datos, veces = 3) {
  for (let i = 0; i < veces; i++) {
    const c = new AbortController(), r = setTimeout(() => c.abort(), 45000);
    try { return await (await fetch(API, { method: 'POST', body: JSON.stringify({ accion, token, ...datos }), signal: c.signal, cache: 'no-store', credentials: 'omit' })).json(); }
    catch (e) { await new Promise(s => setTimeout(s, 1500 * (i + 1))); } finally { clearTimeout(r); }
  }
  return { error: 'red' };
}
function boton(txt, f, clase) { return el('button', txt, { type: 'button', className: clase || '', onclick: f }); }
function falla(e, otra) { if (e === 'sesion') return ingreso(e); ver(true, el('p', MSJ[e] || 'Algo falló. Probá de nuevo.', { className: 'err' }), boton('Probar de nuevo', otra)); }

function ingreso(error) {
  token = ''; const t = TITULOS[tema];
  if (!t) return ver(true, el('p', MSJ.tema, { className: 'err' }));
  const i = el('input', '', { inputMode: 'numeric', autocomplete: 'off', maxLength: 10, id: 'dni' }), l = el('label', 'Tu DNI, sin puntos', { htmlFor: 'dni' });
  const b = boton('Entrar', async () => {
    const dni = i.value.replace(/\D/g, ''); if (dni.length < 7) return ingreso('dni');
    b.disabled = true; b.textContent = 'Buscando...';
    const r = await pedir('entrar', { dni, tema }); if (r.error) return ingreso(r.error);
    token = r.token; confirmar(r);
  });
  i.onkeydown = e => { if (e.key === 'Enter') b.click(); };
  ver(true, el('p', EMPRESA, { className: 'rot' }), el('h1', t[0]), el('p', t[1]), ...(error ? [el('p', MSJ[error] || 'Algo falló. Probá de nuevo.', { className: 'err' })] : []),
    l, i, b, el('p', 'Tu DNI y tus respuestas los ve solo ' + EMPRESA + ', para registrar esta capacitación. Para corregir tus datos, avisale a tu supervisor.', { className: 'chico' }));
}
function confirmar(r) {
  ver(false, el('h1', '¿Sos vos?'), el('h2', r.nombre), ...(r.aprobado ? [el('p', 'Ya aprobaste este tema. Podés verlo de nuevo.')] : []),
    boton('Sí, soy yo', bajar), boton('No, corregir DNI', () => ingreso(), 'sec'));
}
async function bajar() {
  if (url) return video();
  const i = el('i'), b = el('div', '', { className: 'barra' }); b.append(i); i.style.width = '3%';
  ver(true, el('h2', 'Cargando el video'), b, el('p', 'Con poca señal puede tardar unos minutos. No cierres la página.'));
  const ps = [];
  for (let n = 0, tot = 1; n < tot; n++) {
    const r = await pedir('video', { parte: n }, 5); if (r.error) return falla(r.error, bajar);
    tot = r.partes; ps.push(Uint8Array.from(atob(r.datos), c => c.charCodeAt(0))); i.style.width = (n + 1) / tot * 100 + '%';
  }
  url = URL.createObjectURL(new Blob(ps, { type: 'video/mp4' })); video();
}
function video() {
  let max = 0; const v = el('video', '', { src: url, controls: true, playsInline: true, disablePictureInPicture: true });
  v.setAttribute('controlslist', 'nodownload noplaybackrate');
  const b = boton('Ir a las preguntas', quiz); b.disabled = true;
  v.ontimeupdate = () => { if (!v.seeking && v.currentTime < max + 1.5) max = Math.max(max, v.currentTime); };
  v.onseeked = () => { if (v.currentTime > max + 1.5) v.currentTime = max; };   // se puede volver atrás, no adelantar
  v.onratechange = () => { if (v.playbackRate > 1) v.playbackRate = 1; };
  v.onended = () => { if (max < v.duration - 2) return void (v.currentTime = max); b.disabled = false; b.focus(); };
  ver(true, v, el('p', 'Mirá el video completo para pasar a las preguntas.'), b);
}
async function quiz() {
  ver(false, el('h2', 'Cargando las preguntas...'));
  const r = await pedir('quiz'); if (r.error) return falla(r.error, r.error === 'video' ? video : quiz);
  const resp = {};
  (function paso(k) {
    if (k === r.preguntas.length) return enviar(resp);
    const q = r.preguntas[k], b = boton(k + 1 < r.preguntas.length ? 'Siguiente' : 'Terminar', () => paso(k + 1)); b.disabled = true;
    const ba = el('div', '', { className: 'barra' }), i = el('i'); i.style.width = (k + 1) / r.preguntas.length * 100 + '%'; ba.append(i);
    const ls = Object.keys(q.opciones); for (let x = ls.length - 1; x > 0; x--) { const y = Math.floor(Math.random() * (x + 1)); [ls[x], ls[y]] = [ls[y], ls[x]]; }
    const g = el('div'); g.setAttribute('role', 'radiogroup'); g.className = 'ops';
    ls.forEach(l => { const o = boton(q.opciones[l], () => { g.childNodes.forEach(z => z.setAttribute('aria-checked', z === o)); resp[q.n] = l; b.disabled = false; }, 'op'); o.setAttribute('role', 'radio'); o.setAttribute('aria-checked', false); g.append(o); });
    ver(false, el('p', `Pregunta ${k + 1} de ${r.preguntas.length}`), ba, el('h2', q.pregunta), g, b);
  })(0);
}
async function enviar(respuestas) {
  ver(false, el('h2', 'Guardando tus respuestas...'));
  const r = await pedir('responder', { respuestas }, 5); if (r.error) return falla(r.error, () => enviar(respuestas));
  const er = r.errores.map(e => { const d = el('div', '', { className: 'tarj' }); d.append(el('strong', e.pregunta), el('p', 'Tu respuesta: ' + e.elegida), el('p', 'Correcta: ' + e.correcta), el('p', e.explicacion, { className: 'chico' })); return d; });
  ver(false, ...(r.aprobo ? [el('div', '✓', { className: 'ok' })] : []), el('h1', `${r.aprobo ? 'Aprobaste' : 'Todavía no'}: ${r.aciertos} de ${r.total}`),
    ...(er.length ? [el('p', 'Repasá esto:')] : []), ...er,
    ...(r.aprobo ? [el('p', 'Ya quedó registrado. Podés cerrar la página.')] : [boton('Responder de nuevo', quiz), boton('Ver el video otra vez', video, 'sec')]));
}
ingreso();
