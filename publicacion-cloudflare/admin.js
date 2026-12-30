const login = document.querySelector('#admin-login');
const status = document.querySelector('#admin-status');
const results = document.querySelector('#admin-results');
const list = document.querySelector('#admin-list');
const search = document.querySelector('#admin-search');
const filter = document.querySelector('#admin-filter');
const logout = document.querySelector('#admin-logout');
let password = '', username = '', respuestas = [], personas = [];

function analizarPersonas() {
  personas = [];
  respuestas.forEach((respuesta, responseIndex) => {
    personas.push({ nombre: respuesta.nombre, responseIndex, role: 'Titular', matches: [] });
    if (respuesta.asistencia === 'si' && Array.isArray(respuesta.acompanantes)) {
      respuesta.acompanantes.forEach(nombre => personas.push({ nombre, responseIndex, role: 'Acompañante', matches: [] }));
    }
  });
  for (let i = 0; i < personas.length; i++) for (let j = i + 1; j < personas.length; j++) {
    const relation = compararNombres(personas[i].nombre, personas[j].nombre);
    if (relation) {
      personas[i].matches.push({ nombre: personas[j].nombre, relation, responseIndex: personas[j].responseIndex });
      personas[j].matches.push({ nombre: personas[i].nombre, relation, responseIndex: personas[i].responseIndex });
    }
  }
}
function elemento(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function render() {
  const query = normalizarNombre(search.value);
  const visible = personas.filter(person => {
    const respuesta = respuestas[person.responseIndex];
    return (!query || normalizarNombre(person.nombre).includes(query)) && (filter.value === 'todas' || (filter.value === 'duplicados' ? person.matches.length : respuesta.asistencia === filter.value));
  });
  document.querySelector('#visible-count').textContent = `${visible.length} ${visible.length === 1 ? 'persona en el listado' : 'personas en el listado'}`;
  list.replaceChildren();
  for (const person of visible) {
    const respuesta = respuestas[person.responseIndex];
    const card = elemento('article', 'guest-card');
    const main = elemento('div', 'guest-main');
    const avatar = elemento('span', 'guest-avatar', person.nombre.trim().charAt(0).toLocaleUpperCase('es'));
    avatar.setAttribute('aria-hidden', 'true');
    const detail = elemento('div', 'guest-detail');
    detail.append(elemento('h3', '', person.nombre), elemento('p', 'guest-role', `${person.role}${person.role === 'Acompañante' ? ` de ${respuesta.nombre}` : ''}`));
    main.append(avatar, detail);
    const meta = elemento('div', 'guest-meta');
    meta.append(elemento('span', `status-pill ${respuesta.asistencia === 'si' ? 'attending' : 'declined'}`, respuesta.asistencia === 'si' ? 'Asistirá' : 'No asistirá'));
    const time = elemento('time', '', new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' }).format(new Date(respuesta.fecha)));
    time.dateTime = respuesta.fecha; meta.append(time);
    card.append(main, meta);
    if (person.role === 'Titular' && respuesta.asistencia === 'si') card.append(elemento('p', 'guest-group', `Confirmó ${respuesta.personas} ${respuesta.personas === 1 ? 'persona' : 'personas'} en total`));
    if (person.role === 'Titular' && respuesta.asistencia === 'si' && respuesta.personas > 1 && !Array.isArray(respuesta.acompanantes)) card.append(elemento('p', 'guest-group', `${respuesta.personas - 1} acompañante(s) sin nombre (respuesta anterior)`));
    if (person.matches.length) {
      const warning = elemento('div', 'guest-warning');
      warning.append(elemento('strong', '', 'Posible coincidencia · revisar'));
      const descriptions = person.matches.slice(0, 5).map(match => `${match.nombre} (${match.relation}${match.responseIndex === person.responseIndex ? ', misma respuesta' : ', otra respuesta'})`);
      if (person.matches.length > 5) descriptions.push(`y ${person.matches.length - 5} más`);
      warning.append(elemento('p', '', `Coincide con: ${descriptions.join('; ')}.`));
      card.append(warning);
    }
    list.append(card);
  }
  if (!visible.length) list.append(elemento('p', 'empty-state', respuestas.length ? 'No encontramos personas con esos filtros.' : 'Aún no hay confirmaciones. Aquí aparecerán cuando respondan tus invitados.'));
}
async function refresh() {
  status.textContent = 'Cargando respuestas…';
  try {
    const response = await fetch('/api/admin/respuestas', { headers: { Authorization: `Basic ${btoa(`${username}:${password}`)}` }, cache: 'no-store' });
    if (!response.ok) throw new Error(response.status === 429 ? 'Demasiados intentos. Inténtalo más tarde.' : 'No fue posible acceder. Revisa el usuario y la contraseña.');
    ({ respuestas } = await response.json());
    analizarPersonas();
    const attending = respuestas.filter(item => item.asistencia === 'si');
    const duplicates = personas.filter(item => item.matches.length).length;
    document.querySelector('#stat-people').textContent = attending.reduce((sum, item) => sum + item.personas, 0);
    document.querySelector('#stat-yes').textContent = attending.length;
    document.querySelector('#stat-no').textContent = respuestas.length - attending.length;
    document.querySelector('#stat-duplicates').textContent = duplicates;
    document.querySelector('#duplicate-notice').hidden = !duplicates;
    render(); results.hidden = false; login.hidden = true; logout.hidden = false; status.textContent = '';
  } catch (error) { status.textContent = error.message; }
}
login.addEventListener('submit', event => {
  event.preventDefault(); username = document.querySelector('#admin-user').value; password = document.querySelector('#admin-password').value;
  document.querySelector('#admin-password').value = ''; refresh();
});
document.querySelector('#admin-refresh').addEventListener('click', refresh);
search.addEventListener('input', render); filter.addEventListener('change', render);
logout.addEventListener('click', () => {
  password = ''; username = ''; respuestas = []; personas = []; search.value = ''; filter.value = 'todas';
  results.hidden = true; logout.hidden = true; list.replaceChildren(); login.hidden = false; status.textContent = '';
  document.querySelector('#admin-user').focus();
});
