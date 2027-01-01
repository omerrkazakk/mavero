export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const lowPower = () => matchMedia("(max-width: 700px)").matches || (navigator.hardwareConcurrency ?? 8) < 4;
