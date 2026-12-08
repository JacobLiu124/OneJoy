// The nativity at night, drawn after the classic silhouette: an open stable with crossed rafters
// and braces, Mary kneeling in a veil, Joseph standing with a shepherd's crook, a cross-legged
// manger and a sheep each side, under the OneJoy star. Colours come from the --n-* variables on
// .lp-night (landing.css), so it's a night sky in dark mode and navy ink on white in light mode.

const STAR =
  "50,1 51.6,46.1 73.3,26.7 53.9,48.4 99,50 53.9,51.6 73.3,73.3 51.6,53.9 50,99 48.4,53.9 26.7,73.3 46.1,51.6 1,50 46.1,48.4 26.7,26.7 48.4,46.1";

/**
 * The scene is drawn in a 1200-wide box, but the sky, hills and ground run 3,000 units past each
 * side (the svg is overflow-visible and .lp-night clips), so on any screen width the landscape
 * reaches both edges while the stable stays centred.
 */
const BLEED = 3000;

/** A sky full of small stars, kept clear around the big one. */
const SKY = Array.from({ length: 540 }, (_, k) => ({
  k,
  x: ((k * 137.5) % (1200 + 2 * BLEED)) - BLEED,
  y: ((k * 71) % 330) + 4,
})).filter(({ x, y }) => !(Math.abs(x - 600) < 90 && y < 200));

/** Rays from the manger, fanned over the top half like the star's points. */
const RAYS = Array.from({ length: 13 }, (_, k) => {
  const a = Math.PI + (k / 12) * Math.PI;
  const len = k % 2 ? 95 : 150;
  const w = 0.07;
  const pt = (ang: number) =>
    `${(600 + Math.cos(ang) * len).toFixed(1)},${(433 + Math.sin(ang) * len).toFixed(1)}`;
  return `600,433 ${pt(a - w)} ${pt(a + w)}`;
});

const line = { fill: "none", stroke: "#000", strokeLinecap: "round" } as const;

export function NativitySvg() {
  return (
    <svg
      viewBox="0 0 1200 520"
      role="img"
      aria-label="The nativity at night: Mary and Joseph at the manger under the OneJoy star"
      className="mx-auto block w-full max-w-[78rem] overflow-visible"
    >
      <defs>
        <radialGradient id="n-halo">
          <stop offset="0" stopColor="#fbe106" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#fbe106" stopOpacity="0.16" />
          <stop offset="1" stopColor="#fbe106" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="n-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbe106" stopOpacity="0.45" />
          <stop offset="0.7" stopColor="#fbe106" stopOpacity="0.08" />
          <stop offset="1" stopColor="#fbe106" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="n-ray" gradientUnits="userSpaceOnUse" cx="600" cy="433" r="150">
          <stop offset="0" stopColor="#feec57" stopOpacity="0.7" />
          <stop offset="0.45" stopColor="#fbe106" stopOpacity="0.18" />
          <stop offset="1" stopColor="#fbe106" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="n-ground" x1="0" y1="0" x2="0" y2="1">
          <stop className="n-g1" offset="0" />
          <stop className="n-g2" offset="1" />
        </linearGradient>
        {/* A bright band that slides down the beam: the one animation that keeps going. */}
        <linearGradient id="n-glint" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.35" stopColor="#fff6a8" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff6a8" stopOpacity="0.55" />
          <stop offset="0.65" stopColor="#fff6a8" stopOpacity="0" />
          <animateTransform
            attributeName="gradientTransform"
            type="translate"
            from="0 -0.7"
            to="0 0.7"
            dur="3.2s"
            repeatCount="indefinite"
          />
        </linearGradient>
      </defs>

      <g>
        {SKY.map(({ k, x, y }) => (
          <circle
            key={k}
            className="n-sky"
            cx={x}
            cy={y}
            r={k % 7 === 0 ? 1.8 : 1}
            opacity={0.4 + (k % 5) * 0.12}
          />
        ))}
      </g>
      {/* hills */}
      <path
        d="M-3000 392 C -2000 380 -1000 410 0 400 Q 180 330 380 372 T 760 360 T 1200 380 C 2200 372 3200 400 4200 386 V520 H-3000Z"
        className="n-hill"
      />
      {/* foreground: its top sits just above the feet (y 473), so everyone stands in it */}
      <path
        d="M-3000 460 C -2000 456 -1000 464 0 462 Q 300 452 600 466 Q 900 452 1200 458 C 2200 452 3200 462 4200 458 V520 H-3000Z"
        className="n-ground"
        fill="url(#n-ground)"
      />
      {/* distant palms */}
      <g className="n-palms" fill="none" strokeWidth="5" strokeLinecap="round">
        <g id="n-palm-l">
          <path d="M175 380 Q 170 330 182 292" />
          <path d="M182 292 q -30 -6 -46 12 M182 292 q 28 -10 46 6 M182 292 q -12 -24 -34 -26 M182 292 q 14 -24 36 -22" />
        </g>
        <g id="n-palm-r">
          <path d="M1030 390 Q 1036 340 1024 304" />
          <path d="M1024 304 q -30 -6 -46 12 M1024 304 q 28 -10 46 6 M1024 304 q -12 -24 -34 -26 M1024 304 q 14 -24 36 -22" />
        </g>
        {/* more palms further out, seen only on wide screens */}
        <use href="#n-palm-l" transform="translate(-560 16)" />
        <use href="#n-palm-r" transform="translate(600 8)" />
      </g>
      {/* the star's light falling on the stable */}
      <polygon className="n-beam" points="600,110 540,440 660,440" fill="url(#n-beam)" />
      <polygon className="n-glint" points="600,130 560,440 640,440" fill="url(#n-glint)" />
      {/* light from the manger: soft rays, like the star's */}
      <g className="n-rays">
        {RAYS.map((points) => (
          <polygon key={points} points={points} fill="url(#n-ray)" />
        ))}
      </g>
      <g className="n-sil">
        {/* stable: crossed rafters, posts, tie beam, struts and corner braces */}
        <g {...line}>
          <path d="M386 326 L 624 200 M814 326 L 576 200" strokeWidth="15" />
          <path d="M440 300 V 474 M760 300 V 474" strokeWidth="12" />
          <path d="M426 300 H 774" strokeWidth="8" />
          <path d="M520 300 V 258 M680 300 V 258" strokeWidth="6" />
          <path d="M440 344 L 478 302 M760 344 L 722 302" strokeWidth="6" />
        </g>
        {/* Mary, kneeling, veiled, hands together */}
        <path d="M546 377 C 559 377 566 389 563 401 L 560 413 L 577 409 L 575 421 L 566 430 C 569 445 574 458 579 473 L 499 473 C 507 451 515 431 519 410 C 522 391 532 377 546 377 Z" />
        {/* Joseph, standing, hooded, leaning on his crook */}
        <circle cx="664" cy="368" r="11" />
        <path d="M671 358 L 681 371 L 674 381 Z" />
        <path d="M659 380 C 649 385 644 397 644 412 L 640 440 C 638 452 636 462 634 473 L 690 473 C 690 450 688 420 684 396 C 682 386 676 380 668 380 Z" />
        <path d="M680 392 L 699 404" {...line} strokeWidth="8" />
        <path d="M701 473 V 350 C 701 336 687 334 685 345" {...line} strokeWidth="4" />
        {/* the manger, with straw and crossed legs */}
        <path d="M570 438 L 576 433 L 581 437 L 588 431 L 594 436 L 600 430 L 606 436 L 612 431 L 619 437 L 624 433 L 630 438 L 622 451 L 578 451 Z" />
        <path
          d="M579 449 L 592 473 M592 449 L 579 473 M608 449 L 621 473 M621 449 L 608 473"
          {...line}
          strokeWidth="4"
        />
        {/* sheep, one each side */}
        <g id="n-sheep">
          <ellipse cx="372" cy="455" rx="22" ry="10" />
          <circle cx="362" cy="449" r="9" />
          <circle cx="374" cy="446" r="10" />
          <circle cx="385" cy="449" r="9" />
          <ellipse cx="349" cy="455" rx="8" ry="5.5" transform="rotate(-25 349 455)" />
          <path d="M360 462 V 473 M366 462 V 473 M380 462 V 473 M386 462 V 473" {...line} strokeWidth="3" />
        </g>
        <use href="#n-sheep" transform="translate(1200 0) scale(-1 1) translate(-20 0)" />
      </g>
      <ellipse className="n-babe" cx="600" cy="433" rx="15" ry="5.5" fill="#fff6a8" />
      <ellipse className="n-warm" cx="600" cy="433" rx="34" ry="14" fill="url(#n-halo)" />
      {/* the OneJoy star over Bethlehem */}
      <circle className="n-halo" cx="600" cy="110" r="150" fill="url(#n-halo)" />
      <g transform="translate(540 50) scale(1.2)">
        <polygon className="n-star" points={STAR} fill="#fbe106" />
      </g>
    </svg>
  );
}
