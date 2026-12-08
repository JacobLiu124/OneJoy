"use client";

import { type PointerEvent, useEffect, useRef } from "react";
import { dragProgress, scrollProgress } from "@/lib/landing";

const STAR =
  "50,1 51.6,46.1 73.3,26.7 53.9,48.4 99,50 53.9,51.6 73.3,73.3 51.6,53.9 50,99 48.4,53.9 26.7,73.3 46.1,51.6 1,50 46.1,48.4 26.7,26.7 48.4,46.1";

const maxScroll = () => document.documentElement.scrollHeight - innerHeight;

/**
 * The scrollbar as a journey: the OneJoy star travels down the right edge as you read and comes to
 * rest over a manger at the end of the page. Wheel, keys and touch scroll as normal; the star can
 * also be dragged. Desktop only (landing.css hides it at 860px and below), and the native scrollbar
 * is hidden only while this is on the page.
 */
export function StarJourney() {
  const journey = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  const grab = useRef(0); // how far from the star's centre it was picked up

  useEffect(() => {
    let frame = 0;
    const follow = () => {
      frame = 0;
      const el = journey.current;
      if (!el) return;
      const p = scrollProgress(scrollY, maxScroll());
      el.style.setProperty("--p", p.toFixed(4));
      el.dataset.home = String(p > 0.995);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(follow);
    };
    follow();
    // Hide the native scrollbar while the star is here. Set in an effect (not a <style> tag) so it
    // is removed whenever the page goes away, including when Next keeps it mounted but hidden.
    const root = document.documentElement;
    root.dataset.starScroll = "";
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      delete root.dataset.starScroll;
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, []);

  const down = (e: PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect(); // its centre, whatever its spin
    grab.current = e.clientY - (box.top + box.height / 2);
    journey.current?.setAttribute("data-dragging", "true");
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const t = trail.current?.getBoundingClientRect();
    if (!t || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = dragProgress(e.clientY, grab.current, t.top, t.height);
    scrollTo({ top: p * maxScroll(), behavior: "instant" });
  };
  const up = () => journey.current?.removeAttribute("data-dragging");

  return (
    <>
      <div ref={journey} className="lp-journey" data-journey="" data-home="false" aria-hidden>
        <div ref={trail} className="lp-trail" />
        <svg
          className="lp-jstar"
          viewBox="0 0 100 100"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <polygon points={STAR} />
        </svg>
        <svg className="lp-jmanger" viewBox="-2 -2 30 26">
          <ellipse className="baby" cx="13" cy="6" rx="6" ry="2.6" />
          <path d="M3 8 L23 8 L19 14 L7 14 Z" fill="currentColor" />
          <path
            d="M8 13 L13 21 M13 13 L8 21 M18 13 L13 21 M13 13 L18 21"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </div>
    </>
  );
}
