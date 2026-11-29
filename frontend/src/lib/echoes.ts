/**
 * Values a component has written to the address, so their late arrival back isn't taken
 * for a change made elsewhere.
 *
 * React Router applies address changes as low-priority updates, so while someone types,
 * the address can come back a step behind: "n" can arrive after "ne" was typed. Taking it
 * as new would throw away the "e".
 */
export class Echoes {
  private pending: string[] = [];

  /** Remember a value just written. */
  sent(value: string): void {
    this.pending.push(value);
  }

  /**
   * True when `value` is one of ours arriving back: it, and anything written before it,
   * have now arrived. False for a change from elsewhere, such as Back, which also
   * forgets what was waiting.
   */
  isEcho(value: string): boolean {
    const index = this.pending.indexOf(value);
    if (index < 0) {
      this.pending = [];
      return false;
    }
    this.pending = this.pending.slice(index + 1);
    return true;
  }

  /** Whether newer values are still on their way back. */
  get waiting(): boolean {
    return this.pending.length > 0;
  }
}
