/** The speeds a listener can choose, in the order the button goes round them. */
export const SPEEDS = [1, 1.25, 1.5];
export const nextSpeed = (speed: number) => SPEEDS[SPEEDS.indexOf(speed) + 1] ?? SPEEDS[0]!;

/**
 * The rate to ask a voice for, to hear it at this speed. Windows voices have 21 steps, each about 12% faster than the last,
 * and Chrome turns a rate into the step 10 × log10(rate), rounded down. So 1.25 changed nothing and 1.5 very little.
 */
export function rateFor(speed: number, windowsVoice: boolean) {
  if (!windowsVoice || speed === 1) return speed;
  const step = Math.round(10 * (Math.log(speed) / Math.log(3)));
  return 10 ** ((step + 0.5) / 10);
}
