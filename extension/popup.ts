const ui = (id: string) => document.getElementById(id)!;
const form = document.querySelector("form")!;
const input = document.querySelector<HTMLInputElement>("#code")!;
async function send(type: string) {
  const state = await chrome.runtime.sendMessage({
    type,
    code: type === "pair" ? input.value.trim() : undefined,
  });
  if (state === "Invalid pairing code") {
    input.setCustomValidity(state);
    input.reportValidity();
    return;
  }
  const connected = state === "Connected";
  if (type === "pair" || type === "forget") input.value = "";
  ui("status").textContent = state;
  ui("status").classList.toggle("online", connected);
  form.hidden = connected;
  ui("controls").hidden = state === "Not paired";
  ui("retry").hidden = connected;
  ui("guide").textContent = connected
    ? "Open a LeetCode or NeetCode problem and press Track Current Problem on your Stream Deck."
    : "Open AlgoDeck → Library on this computer and generate a browser pairing code.";
}
input.oninput = () => input.setCustomValidity("");
form.onsubmit = (e) => {
  e.preventDefault();
  void send("pair");
};
ui("forget").onclick = () => void send("forget");
ui("retry").onclick = () => void send("retry");
void send("retry");
setInterval(() => void send("status"), 1000);
