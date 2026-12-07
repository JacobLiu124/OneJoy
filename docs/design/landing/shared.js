// Shared behaviour for the three landing concepts.

// Theme: follow the system, toggle from the concept bar.
(function () {
  const root = document.documentElement;
  root.dataset.theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-toggle-theme]");
    if (!t) return;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  });
})();

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Adds .in to [data-in] elements the first time they scroll into view; calls a handler if named. */
function watchIn(handlers = {}) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        const fn = handlers[e.target.dataset.in];
        if (fn) fn(e.target);
        io.unobserve(e.target);
      }
    },
    { threshold: 0.35 },
  );
  document.querySelectorAll("[data-in]").forEach((el) => io.observe(el));
}

const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));

/**
 * Types a reflection with an @ quote into a .compose box, then turns the quote into a link and
 * opens the card. `before` and `after` are plain text around the quote. `alive` returns false once
 * the typing should stop, e.g. the visitor has scrolled away.
 */
async function typeQuote(box, { before, quote, label, after, alive = () => true }) {
  const out = box.querySelector(".compose-text");
  const card = box.querySelector(".yv-card");
  out.innerHTML = "";
  const caret = document.createElement("span");
  caret.className = "caret";
  const plain = document.createTextNode("");
  const at = document.createElement("span");
  at.className = "typed-at";
  const tail = document.createTextNode("");
  out.append(plain, at, tail, caret);
  const type = async (node, text, speed) => {
    for (const ch of text) {
      if (!alive()) throw STOP;
      node.textContent += ch;
      await wait(speed + Math.random() * speed);
    }
  };
  const pause = async (ms) => {
    await wait(ms);
    if (!alive()) throw STOP;
  };
  try {
    await type(plain, before, 28);
    await pause(250);
    await type(at, quote, 70);
    await pause(450);
    // Recognised: the typed quote becomes the link it will be in the post.
    const link = document.createElement("span");
    link.className = "quote-link";
    link.textContent = label;
    at.replaceWith(link);
    await pause(500);
    card.classList.add("show");
    await pause(300);
    await type(tail, after, 28);
  } catch (e) {
    if (e !== STOP) throw e;
  }
}
const STOP = Symbol("stop");
