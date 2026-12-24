import type { CombatRules, Input } from './combat'
import type { Button } from './roster'

const actionKeys: Record<string, Button> = { KeyJ: 'punch', KeyK: 'kick', KeyL: 'weapon', KeyI: 'special', Space: 'dodge' }
const movement = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyU', 'ShiftLeft', 'ShiftRight'])
const TOUCH_ACTIONS = ['punch', 'kick', 'weapon', 'special', 'dodge']

export class Controls {
  private keys = new Set<string>()
  private pointers = new Map<number, string>()
  private pending: NonNullable<Input['presses']>[number][] = []
  private steering: number | null = null
  private bounds: DOMRect | null = null
  private readonly thumb: HTMLElement | null
  private x = 0
  private y = 0
  private active = false
  private rollChord = false

  constructor(private readonly stick: HTMLElement, actionArea: HTMLElement, private readonly rules: CombatRules = 'prototype') {
    this.thumb = stick.querySelector('.stick-thumb')
    const resize = new ResizeObserver(() => { this.bounds = null })
    resize.observe(stick)
    window.addEventListener('resize', () => { this.bounds = null })
    window.addEventListener('keydown', event => {
      if (!this.active) return
      const action = actionKeys[event.code]
      if (this.rules === 'lanka' && (action === 'weapon' || action === 'dodge')) return
      if (!action && !movement.has(event.code)) return
      event.preventDefault()
      this.keys.add(event.code)
      if (action && !event.repeat) this.press(action)
    })
    window.addEventListener('keyup', event => this.keys.delete(event.code))
    window.addEventListener('blur', () => this.clear())
    stick.addEventListener('pointerdown', event => {
      if (!this.active || this.steering !== null || event.button !== 0) return
      event.preventDefault()
      this.bounds = stick.getBoundingClientRect()
      this.steering = event.pointerId
      stick.setPointerCapture(event.pointerId)
      this.steer(event)
    })
    stick.addEventListener('pointermove', event => this.steer(event))
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      stick.addEventListener(type, event => {
        if (this.steering === event.pointerId) {
          this.steering = null
          this.drawStick(0, 0)
        }
      })
    }
    actionArea.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(button => {
      const action = button.dataset.action!
      if (this.rules === 'lanka' && !['punch', 'kick', 'special'].includes(action)) {
        button.remove()
        return
      }
      const pointer = (event: PointerEvent) => {
        event.preventDefault()
        if (!this.active || this.pointers.has(event.pointerId)) return
        button.setPointerCapture(event.pointerId)
        this.pointers.set(event.pointerId, action)
        button.classList.add('pressed')
        if (TOUCH_ACTIONS.includes(action)) this.press(action as Button)
      }
      const release = (event: PointerEvent) => {
        this.pointers.delete(event.pointerId)
        if (![...this.pointers.values()].includes(action)) button.classList.remove('pressed')
      }
      button.addEventListener('pointerdown', pointer)
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) button.addEventListener(type, release)
      button.addEventListener('click', event => {
        if (this.active && event.detail === 0 && TOUCH_ACTIONS.includes(action)) this.press(action as Button)
      })
    })
  }

  enable(active: boolean) {
    this.active = active
    this.clear()
  }

  read(): Input {
    const pressed = this.pending
    this.pending = []
    const move = this.horizontal()
    const vertical = this.vertical()
    const rolling = this.rules === 'lanka' && vertical < 0 && Math.abs(move) > .35
    const roll = rolling && !this.rollChord ? Math.sign(move) as -1 | 1 : undefined
    this.rollChord = rolling
    return {
      move,
      jump: vertical > 0,
      crouch: vertical < 0,
      block: this.rules === 'prototype' && (this.has('KeyU', 'ShiftLeft', 'ShiftRight') || [...this.pointers.values()].includes('block')),
      roll,
      presses: pressed,
    }
  }

  private has(...codes: string[]) { return codes.some(code => this.keys.has(code)) }

  private horizontal() {
    return this.x || Number(this.has('KeyD', 'ArrowRight')) - Number(this.has('KeyA', 'ArrowLeft'))
  }

  private vertical() {
    if (this.y < -.56 || this.has('KeyW', 'ArrowUp')) return 1
    if (this.y > .48 || this.has('KeyS', 'ArrowDown')) return -1
    return 0
  }

  private press(button: Button) {
    this.pending.push(this.rules === 'lanka' ? { button, move: this.horizontal(), vertical: this.vertical() } : button)
  }

  private clear() {
    this.keys.clear()
    this.pending = []
    this.pointers.clear()
    this.steering = null
    this.bounds = null
    this.rollChord = false
    this.drawStick(0, 0)
    document.querySelectorAll('.pressed').forEach(element => element.classList.remove('pressed'))
  }

  private steer(event: PointerEvent) {
    if (event.pointerId !== this.steering) return
    const bounds = this.bounds ??= this.stick.getBoundingClientRect()
    const dx = (event.clientX - bounds.x - bounds.width / 2) / (bounds.width * .36)
    const dy = (event.clientY - bounds.y - bounds.height / 2) / (bounds.height * .36)
    const divisor = Math.max(1, Math.hypot(dx, dy))
    this.drawStick(dx / divisor, dy / divisor)
  }

  private drawStick(x: number, y: number) {
    this.x = Math.abs(x) > .18 ? x : 0
    this.y = y
    if (this.thumb) this.thumb.style.transform = `translate3d(${(x * 73).toFixed(2)}%, ${(y * 73).toFixed(2)}%, 0)`
  }
}
