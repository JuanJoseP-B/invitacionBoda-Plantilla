const rsvpForm = document.querySelector("#rsvp-form");
const guestCount = document.querySelector("#guest-count");
const countField = document.querySelector("#guest-count-field");
const rsvpStatus = document.querySelector("#rsvp-status");
const guestNames = document.querySelector("#guest-names");
const successDialog = document.querySelector('#rsvp-success');
document.querySelector('#success-close').addEventListener('click', () => successDialog.close());
let responseId = crypto.randomUUID();

function updateCount(value) {
  const number = Number(value);
  guestCount.value = String(Math.min(20, Math.max(1, Number.isFinite(number) ? Math.floor(number) : 1)));
  document.querySelector("#guest-minus").disabled = Number(guestCount.value) <= 1;
  document.querySelector("#guest-plus").disabled = Number(guestCount.value) >= 20;
  const total = Number(guestCount.value) - 1;
  while (guestNames.children.length > total) guestNames.lastElementChild.remove();
  while (guestNames.children.length < total) {
    const index = guestNames.children.length + 1;
    const group = document.createElement("div");
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.id = `companion-${index}`;
    input.type = "text";
    input.placeholder = "Nombre y apellido";
    input.minLength = 2;
    input.maxLength = 120;
    input.required = true;
    label.htmlFor = input.id;
    label.textContent = `Acompañante ${index}`;
    group.append(label, input);
    guestNames.append(group);
  }
  for (const input of guestNames.querySelectorAll("input")) input.disabled = countField.hidden;
}

document.querySelector("#guest-minus").addEventListener("click", () => updateCount(Number(guestCount.value) - 1));
document.querySelector("#guest-plus").addEventListener("click", () => updateCount(Number(guestCount.value) + 1));
guestCount.addEventListener("change", () => updateCount(guestCount.value));
rsvpForm.addEventListener("change", () => {
  countField.hidden = rsvpForm.elements.asistencia.value !== "si";
  for (const input of guestNames.querySelectorAll("input")) input.disabled = countField.hidden;
});
updateCount(1);
rsvpForm.addEventListener("input", event => {
  if (event.target.matches('input[type="text"], input[name="nombre"]')) event.target.setCustomValidity("");
});

rsvpForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  updateCount(guestCount.value);
  for (const input of [rsvpForm.elements.nombre, ...guestNames.querySelectorAll("input:not(:disabled)")]) {
    input.setCustomValidity(input.value.trim().length < 2 ? "Escribe un nombre y apellido." : "");
  }
  if (!rsvpForm.reportValidity()) return;
  const submit = rsvpForm.querySelector("[type=submit]");
  const attendance = rsvpForm.elements.asistencia.value;
  submit.disabled = true;
  submit.classList.add('is-sending');
  submit.textContent = 'Enviando confirmación…';
  rsvpStatus.textContent = "Enviando tu confirmación…";
  try {
    const response = await fetch("/api/asistencia", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: responseId,
        nombre: rsvpForm.elements.nombre.value.trim(),
        asistencia: attendance,
        personas: attendance === "si" ? Number(guestCount.value) : 0,
        acompanantes: attendance === "si" ? Array.from(guestNames.querySelectorAll("input"), input => input.value.trim()) : [],
      }),
    });
    if (!response.ok) throw new Error("No se pudo guardar");
    rsvpStatus.textContent = "¡Gracias! Tu respuesta se guardó correctamente.";
    rsvpForm.reset();
    countField.hidden = true;
    updateCount(1);
    responseId = crypto.randomUUID();
    if (typeof successDialog.showModal === 'function' && !successDialog.open) {
      try { successDialog.showModal(); } catch { /* El mensaje de estado sigue visible. */ }
    }
  } catch {
    rsvpStatus.textContent = "No fue posible enviar la confirmación. Inténtalo de nuevo.";
  } finally {
    submit.disabled = false;
    submit.classList.remove('is-sending');
    submit.textContent = 'Enviar confirmación';
  }
});
