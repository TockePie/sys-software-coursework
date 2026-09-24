export class SystemClock {
  public time = 0

  public advance(amount: number): void {
    this.time += amount
  }

  public setTime(newTime: number): void {
    this.time = newTime
  }
}
