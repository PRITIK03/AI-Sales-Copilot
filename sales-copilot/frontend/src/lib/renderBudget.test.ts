import { describe, expect, it } from "vitest";
import { RenderBudget } from "./renderBudget";

const feed = (budget: RenderBudget, ms: number, count: number) => {
  for (let i = 0; i < count; i++) budget.sample(ms);
};

describe("adaptive scene budget", () => {
  it("starts conservatively and permits crisp rendering after sustained smooth frames", () => {
    const budget = new RenderBudget();
    expect(budget.quality).toBe("balanced");
    feed(budget, 16.7, 95);
    expect(budget.quality).toBe("high");
  });

  it("reduces quality under sustained load without oscillating back up", () => {
    const budget = new RenderBudget();
    feed(budget, 16.7, 95);
    feed(budget, 50, 31);
    expect(budget.quality).toBe("balanced");
    feed(budget, 50, 31);
    expect(budget.quality).toBe("low");
    feed(budget, 8, 500);
    expect(budget.quality).toBe("low");
  });

  it("counts severe stalls as overload rather than ignoring a slow renderer", () => {
    const budget = new RenderBudget();
    feed(budget, 400, 8);
    expect(budget.quality).toBe("low");
  });

  it("does not carry a partial overload window across a visibility or scroll pause", () => {
    const budget = new RenderBudget();
    feed(budget, 80, 15);
    budget.resetWindow();
    feed(budget, 16.7, 95);
    expect(budget.quality).toBe("high");
  });
});
