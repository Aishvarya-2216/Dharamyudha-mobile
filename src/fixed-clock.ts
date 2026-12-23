/** Preserve unconsumed simulation time across slow render frames and contact-pose holds. */
export class FixedClock {
  private pending = 0
  private frozen = 0
  constructor(private readonly hz = 60) {}
  reset() { this.pending = this.frozen = 0 }
  add(seconds: number) { if (Number.isFinite(seconds) && seconds > 0) this.pending += seconds }
  hold(seconds: number) { this.frozen = Math.max(this.frozen, seconds) }
  step() {
    const held = Math.min(this.pending, this.frozen)
    this.pending -= held
    this.frozen -= held
    const tick = 1 / this.hz
    if (this.pending + 1e-9 < tick) return false
    this.pending = Math.max(0, this.pending - tick)
    return true
  }
}
