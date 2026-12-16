/** Injected everywhere that needs "now" so tests can freeze time. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

export const fixedClock = (iso: string | Date): Clock => {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return () => new Date(date.getTime());
};
