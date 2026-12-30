// Generation fencing prevents a slow response from repainting a different case.
export class Poller {
  constructor(get, onValue, onError) {
    this.get = get;
    this.onValue = onValue;
    this.onError = onError;
    this.generation = 0;
    this.timer = null;
    this.failures = 0;
  }
  stop() {
    this.generation++;
    clearTimeout(this.timer);
    this.timer = null;
  }
  start() {
    this.stop();
    this.failures = 0;
    void this.run(this.generation);
  }
  async run(generation) {
    try {
      const value = await this.get();
      if (generation !== this.generation) return;
      this.failures = 0;
      if (this.onValue(value)) this.schedule(generation, 2000);
    } catch (error) {
      if (generation !== this.generation) return;
      const retry =
        !error.status || error.status === 429 || error.status >= 500;
      const delay = Math.min(
        60000,
        Math.max(
          error.retryAfter || 0,
          1000 * 2 ** Math.min(this.failures++, 5),
        ),
      );
      this.onError(error, retry, delay);
      if (retry) this.schedule(generation, delay);
    }
  }
  schedule(generation, delay) {
    this.timer = setTimeout(() => this.run(generation), delay);
  }
}
