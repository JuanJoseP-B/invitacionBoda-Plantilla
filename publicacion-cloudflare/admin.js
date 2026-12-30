const login = document.querySelector("#admin-login");
const status = document.querySelector("#admin-status");
const results = document.querySelector("#admin-results");
const list = document.querySelector("#admin-list");
let password = "";
let username = "";
let respuestas = [];
const search = document.querySelector("#admin-search");
const filter = document.querySelector("#admin-filter");

function render() {
  const query = search.value.trim().toLocaleLowerCase("es");
  const visible = respuestas.filter(item => (filter.value === "todas" || item.asistencia === filter.value) && [item.nombre, ...(item.acompanantes || [])].some(name => name.toLocaleLowerCase("es").includes(query)));
  list.replaceChildren();
  for (const item of visible) {
    const card = document.createElement("article");
    const name = document.createElement("h3");
    const detail = document.createElement("p");
    const date = document.createElement("time");
    name.textContent = item.nombre;
    detail.textContent = item.asistencia === "si" ? `Sí asistirá · ${item.personas} ${item.personas === 1 ? "persona" : "personas"} en total` : "No podrá asistir";
    date.dateTime = item.fecha;
    date.textContent = `Respondió el ${new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date(item.fecha))}`;
    card.append(name, detail);
    if (item.asistencia === "si" && item.personas > 1) {
      const heading = document.createElement("p");
      heading.className = "companions-label";
      heading.textContent = "Acompañantes";
      card.append(heading);
      if (Array.isArray(item.acompanantes) && item.acompanantes.length) {
        const names = document.createElement("ul");
        for (const companion of item.acompanantes) {
          const entry = document.createElement("li");
          entry.textContent = companion;
          names.append(entry);
        }
        card.append(names);
      } else {
        const pending = document.createElement("p");
        pending.textContent = `${item.personas - 1} ${item.personas === 2 ? "nombre pendiente" : "nombres pendientes"} (respuesta anterior)`;
        card.append(pending);
      }
    }
    card.append(date);
    list.append(card);
  }
  if (!visible.length) list.textContent = respuestas.length ? "No hay respuestas que coincidan con la búsqueda." : "Aún no hay confirmaciones.";
}

async function refresh() {
  status.textContent = "Cargando respuestas…";
  try {
    const token = btoa(`${username}:${password}`);
    const response = await fetch("/api/admin/respuestas", { headers: { Authorization: `Basic ${token}` }, cache: "no-store" });
    if (!response.ok) throw new Error(response.status === 429 ? "Demasiados intentos. Inténtalo más tarde." : "No fue posible acceder. Revisa el usuario y la contraseña.");
    ({ respuestas } = await response.json());
    const attending = respuestas.filter(item => item.asistencia === "si");
    document.querySelector("#admin-total").textContent = `${attending.reduce((sum, item) => sum + item.personas, 0)} personas asistirán · ${attending.length} respuestas afirmativas · ${respuestas.length - attending.length} no asistirán`;
    render();
    results.hidden = false;
    login.hidden = true;
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message;
  }
}

login.addEventListener("submit", event => {
  event.preventDefault();
  username = document.querySelector("#admin-user").value;
  password = document.querySelector("#admin-password").value;
  document.querySelector("#admin-password").value = "";
  refresh();
});
document.querySelector("#admin-refresh").addEventListener("click", refresh);
search.addEventListener("input", render);
filter.addEventListener("change", render);
document.querySelector("#admin-logout").addEventListener("click", () => {
  password = "";
  username = "";
  respuestas = [];
  search.value = "";
  filter.value = "todas";
  results.hidden = true;
  list.replaceChildren();
  login.hidden = false;
});
