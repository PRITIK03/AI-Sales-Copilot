export const SCENE_BUDGETS = {
  high: { ratio: 2, pixels: 1_200_000, activeFps: 60, idleFps: 30 },
  balanced: { ratio: 1.5, pixels: 650_000, activeFps: 45, idleFps: 30 },
  low: { ratio: 1, pixels: 300_000, activeFps: 30, idleFps: 12 },
} as const;
export type SceneQuality = keyof typeof SCENE_BUDGETS;

// Measure rAF delivery rather than guessing performance from the browser name.
// Lower quality is sticky for this mount, so resolution cannot oscillate.
export class RenderBudget {
  quality: SceneQuality = "balanced";
  private elapsed = 0;
  private frames = 0;
  private slow = 0;
  private canUpgrade = true;

  resetWindow() {
    this.elapsed = this.frames = this.slow = 0;
  }

  sample(milliseconds: number) {
    if (milliseconds <= 0 || !Number.isFinite(milliseconds)) {
      this.resetWindow();
      return false;
    }
    // Long stalls count as overload, but one stall cannot fill a whole window.
    // Visibility/scroll pauses reset this window at the renderer's boundary.
    this.elapsed += Math.min(milliseconds, 250);
    this.frames++;
    if (milliseconds > 40) this.slow++;
    if (this.elapsed < 1500 || this.frames < 8) return false;
    const previous = this.quality;
    if (this.elapsed / this.frames > 28 || this.slow / this.frames > 0.15) {
      this.quality = this.quality === "high" ? "balanced" : "low";
      this.canUpgrade = false;
    } else if (
      this.canUpgrade &&
      this.elapsed / this.frames < 20 &&
      this.slow === 0
    ) {
      this.quality = "high";
    }
    this.resetWindow();
    return previous !== this.quality;
  }
}
