/* Wishlist heart on product cards: white on a dark picture, black on a light one.
   The heart comes from the Vitals app and is always white. This reads the part of the picture that is
   under the heart and sets data-vt-heart="on-dark" or "on-light" on the card. Colours are in vt-card-heart.css. */
(function () {
  if (window.vtCardHeart) return;
  window.vtCardHeart = true;
  const HEART = ".Vtl-WishlistIcon__Wrapper";
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 8;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const cache = new Map();

  function isDark(img, heart) {
    const box = img.getBoundingClientRect();
    const spot = heart.getBoundingClientRect();
    if (!box.width || !box.height || !spot.width) return null;
    const key = (img.currentSrc || img.src) + "|" + Math.round(box.width / 20);
    if (cache.has(key)) return cache.get(key);
    const fit = getComputedStyle(img).objectFit;
    const rx = box.width / img.naturalWidth;
    const ry = box.height / img.naturalHeight;
    let sx = rx, sy = ry;
    if (fit === "cover") sx = sy = Math.max(rx, ry);
    else if (fit === "contain" || fit === "scale-down") sx = sy = Math.min(rx, ry);
    const left = box.left + (box.width - img.naturalWidth * sx) / 2;
    const top = box.top + (box.height - img.naturalHeight * sy) / 2;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 8, 8);
    ctx.drawImage(img, (spot.left - left) / sx, (spot.top - top) / sy, spot.width / sx, spot.height / sy, 0, 0, 8, 8);
    const px = ctx.getImageData(0, 0, 8, 8).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) {
      const c = [px[i], px[i + 1], px[i + 2]].map((v) => Math.pow(v / 255, 2.2));
      sum += 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    }
    const dark = sum / 64 < 0.22;
    cache.set(key, dark);
    return dark;
  }

  function paint(card, hover) {
    const heart = card.querySelector(HEART + " svg");
    const img = (hover && card.querySelector("img.card__img--hover")) || card.querySelector("img.card__img:not(.card__img--hover)");
    if (!heart || !img) return;
    if (!img.complete || !img.naturalWidth) {
      if (!img.vtHeartWait) {
        img.vtHeartWait = true;
        img.addEventListener("load", () => paint(card, hover && card.matches(":hover")), { once: true });
      }
      return;
    }
    try {
      const dark = isDark(img, heart);
      if (dark !== null) card.dataset.vtHeart = dark ? "on-dark" : "on-light";
    } catch (e) { /* the picture cannot be read: keep the app's own colour */ }
  }

  let queued = false;
  function scan() {
    queued = false;
    document.querySelectorAll(HEART).forEach((w) => {
      const card = w.closest(".card__container");
      if (card && !card.dataset.vtHeart) paint(card, false);
    });
  }
  function queue() {
    if (queued) return;
    queued = true;
    setTimeout(scan, 120);
  }
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("load", queue);
  queue();

  if (window.matchMedia("(hover: hover)").matches) {
    const swap = (e, hover) => {
      const card = e.target.closest && e.target.closest(".card__container");
      if (!card || (e.relatedTarget && card.contains(e.relatedTarget)) || !card.querySelector("img.card__img--hover")) return;
      paint(card, hover);
    };
    document.addEventListener("mouseover", (e) => swap(e, true), { passive: true });
    document.addEventListener("mouseout", (e) => swap(e, false), { passive: true });
  }
})();
