export const motionTiming = { micro: 0.14, standard: 0.2, page: 0.26 }
export const motionEase = [0.22, 1, 0.36, 1] as const
export function entrance(
  reduced: boolean | null,
  duration = motionTiming.standard,
) {
  return {
    initial: reduced ? (false as const) : { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : duration, ease: motionEase },
  }
}
