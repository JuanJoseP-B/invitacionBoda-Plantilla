const rsvpForm = document.querySelector("#rsvp-form");
const guestCount = document.querySelector("#guest-count");
const countField = document.querySelector("#guest-count-field");
const rsvpStatus = document.querySelector("#rsvp-status");
let responseId = crypto.randomUUID();

function updateCount(value) {
  const number = Number(value);
  guestCount.value = String(Math.min(20, Math.max(1, Number.isFinite(number) ? Math.floor(number) : 1)));
  document.querySelector("#guest-minus").disabled = Number(guestCount.value) <= 1;
  document.querySelector("#guest-plus").disabled = Number(guestCount.value) >= 20;
}

document.querySelector("#guest-minus").addEventListener("click", () => updateCount(Number(guestCount.value) - 1));
document.querySelector("#guest-plus").addEventListener("click", () => updateCount(Number(guestCount.value) + 1));
guestCount.addEventListener("change", () => updateCount(guestCount.value));
rsvpForm.addEventListener("change", () => {
  countField.hidden = rsvpForm.elements.asistencia.value !== "si";
});
updateCount(1);

rsvpForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!rsvpForm.reportValidity()) return;
  updateCount(guestCount.value);
  const submit = rsvpForm.querySelector("[type=submit]");
  const attendance = rsvpForm.elements.asistencia.value;
  submit.disabled = true;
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
      }),
    });
    if (!response.ok) throw new Error("No se pudo guardar");
    rsvpStatus.textContent = "¡Gracias! Recibimos tu confirmación.";
    rsvpForm.reset();
    countField.hidden = true;
    updateCount(1);
    responseId = crypto.randomUUID();
  } catch {
    rsvpStatus.textContent = "No fue posible enviar la confirmación. Inténtalo de nuevo.";
  } finally {
    submit.disabled = false;
  }
});
