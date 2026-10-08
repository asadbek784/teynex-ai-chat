import { useEffect, useSyncExternalStore } from "react";

/** Subscribes to a CSS media query. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => {};
      const mq = window.matchMedia(query);
      mq.addEventListener?.("change", cb);
      return () => mq.removeEventListener?.("change", cb);
    },
    () => (typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(query).matches),
    () => false,
  );
}

/** Phone-sized layout (below Tailwind's `md`). */
export const useIsMobile = () => useMediaQuery("(max-width: 767px)");

/**
 * Keeps `--app-height` equal to the *visible* viewport. On iOS the on-screen keyboard
 * overlays the page without shrinking `100dvh`, which would hide a bottom-pinned composer.
 */
export function useVisualViewportHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty("--app-height", `${Math.round(vv.height)}px`);
      // iOS may scroll the page when focusing an input; keep the app shell anchored.
      if (window.scrollY !== 0 && vv.height < window.innerHeight) window.scrollTo(0, 0);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => { vv.removeEventListener("resize", update); vv.removeEventListener("scroll", update); root.style.removeProperty("--app-height"); };
  }, []);
}
