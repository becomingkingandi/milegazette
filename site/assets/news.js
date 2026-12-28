document.querySelectorAll("form[data-signup]").forEach((f) => f.addEventListener("submit", async (e) => {
  e.preventDefault();
  const note = f.querySelector("[role=status]"), btn = f.querySelector("button");
  btn.disabled = true; note.textContent = "Saving…";
  try {
    const r = await fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.email.value.trim(), source: "milegazette" }) });
    if (!r.ok) throw 0;
    note.textContent = "You are on the list."; f.reset();
  } catch { note.textContent = "That did not save. Please try again in a minute."; }
  btn.disabled = false;
}));
const box = document.querySelector("[data-search]");
if (box) {
  const all = [...document.querySelectorAll("[data-find]")], count = document.getElementById("count");
  const draw = () => { const q = box.value.trim().toLowerCase(); let n = 0; all.forEach((a) => { a.hidden = Boolean(q) && !q.split(/\s+/).every((w) => a.dataset.find.includes(w)); if (!a.hidden) n++; }); count.textContent = q ? (n ? `${n} ${n === 1 ? "story" : "stories"}` : "Nothing matches that. Try one shorter word.") : ""; };
  box.value = new URLSearchParams(location.search).get("q") || ""; box.addEventListener("input", draw); draw();
}
const num = (f, n) => Number(f.elements[n].value) || 0;
document.querySelectorAll("[data-points-calculator]").forEach((f) => { const go = () => { const p = num(f, "points"); f.querySelector("[data-result]").textContent = `${(p ? ((num(f, "cash") - num(f, "fees")) / p) * 100 : 0).toFixed(2)}¢ per point`; }; f.addEventListener("input", go); f.addEventListener("submit", (e) => e.preventDefault()); go(); });
document.querySelectorAll("[data-fee-calculator]").forEach((f) => { const go = () => { const c = num(f, "cash"), t = num(f, "fees") + num(f, "other"); f.querySelector("[data-result]").textContent = `$${t.toFixed(2)} (${(c ? (t / c) * 100 : 0).toFixed(0)}% of cash fare)`; }; f.addEventListener("input", go); f.addEventListener("submit", (e) => e.preventDefault()); go(); });
