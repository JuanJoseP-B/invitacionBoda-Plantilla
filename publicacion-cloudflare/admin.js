const login = document.querySelector("#admin-login");
const status = document.querySelector("#admin-status");
const results = document.querySelector("#admin-results");
const list = document.querySelector("#admin-list");
let password = "";
let username = "";

async function refresh() {
  status.textContent = "Cargando respuestas…";
  try {
    const token = btoa(`${username}:${password}`);
    const response = await fetch("/api/admin/respuestas", { headers: { Authorization: `Basic ${token}` }, cache: "no-store" });
    if (!response.ok) throw new Error(response.status === 429 ? "Demasiados intentos. Inténtalo más tarde." : "No fue posible acceder. Revisa el usuario y la contraseña.");
    const { respuestas } = await response.json();
    const attending = respuestas.filter(item => item.asistencia === "si");
    document.querySelector("#admin-total").textContent = `${attending.length} confirmaciones de asistencia · ${attending.reduce((sum, item) => sum + item.personas, 0)} personas`;
    list.replaceChildren();
    for (const item of respuestas) {
      const card = document.createElement("article");
      const name = document.createElement("h3");
      const detail = document.createElement("p");
      const date = document.createElement("time");
      name.textContent = item.nombre;
      detail.textContent = item.asistencia === "si" ? `Asistirá · ${item.personas} ${item.personas === 1 ? "persona" : "personas"}` : "No podrá asistir";
      date.dateTime = item.fecha;
      date.textContent = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }).format(new Date(item.fecha));
      card.append(name, detail, date);
      list.append(card);
    }
    if (!respuestas.length) list.textContent = "Aún no hay confirmaciones.";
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
document.querySelector("#admin-logout").addEventListener("click", () => {
  password = "";
  username = "";
  results.hidden = true;
  list.replaceChildren();
  login.hidden = false;
});
