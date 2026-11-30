// Optional local deep link. The original default page remains unchanged.
function openLinkedPantry() {
  if (location.hash !== "#pantry") return;
  const tab = document.querySelector('button[data-go="pantry"]');
  if (!tab) return;
  tab.click();
  const panel = tab.closest("#app") || tab.closest("section") || tab.parentElement;
  panel.scrollIntoView({ block: "start", behavior: "instant" });
}
window.addEventListener("DOMContentLoaded", openLinkedPantry);
window.addEventListener("hashchange", openLinkedPantry);
