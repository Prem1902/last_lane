// Cross-platform AdService (swap _simulateModal with Capacitor AdMob plugin later)
export class AdService {
  constructor({ onComplete, modalEls }) {
    this.onComplete = onComplete;
    this.els = modalEls;
    this.busy = false;
  }

  async showRewarded(placement, label) {
    if (this.busy) return false;
    this.busy = true;
    const ok = await this._simulateModal(label);
    this.busy = false;
    if (ok && this.onComplete) this.onComplete(placement);
    return ok;
  }

  _simulateModal(label) {
    return new Promise((resolve) => {
      const { modal, title, bar, timer, cancel } = this.els;
      if (!modal) {
        resolve(true);
        return;
      }
      const DURATION = 2400;
      const start = performance.now();
      let done = false;
      let raf = 0;

      title.textContent = label;
      bar.style.width = '0%';
      timer.textContent = '2.4s';
      modal.classList.remove('hidden');

      const finish = (granted) => {
        if (done) return;
        done = true;
        cancelAnimationFrame(raf);
        cancel.removeEventListener('click', onCancel);
        modal.classList.add('hidden');
        resolve(granted);
      };
      const onCancel = () => finish(false);
      cancel.addEventListener('click', onCancel);

      const step = (now) => {
        const p = Math.min(1, (now - start) / DURATION);
        bar.style.width = `${(p * 100).toFixed(1)}%`;
        timer.textContent = `${Math.max(0, (DURATION - (now - start)) / 1000).toFixed(1)}s`;
        if (p >= 1) {
          finish(true);
          return;
        }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
  }
}
