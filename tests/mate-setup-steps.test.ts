import { describe, expect, it } from "bun:test";
import { actionableSteps, buildSetupSteps, isSetupFacts, type SetupFacts } from "@/lib/mate-setup-steps";

const facts = (over: Partial<SetupFacts> = {}): SetupFacts => ({ activeOfferings: 0, activeSlots: 0, verification: "UNVERIFIED", ...over });
const byId = (steps: ReturnType<typeof buildSetupSteps>, id: string) => steps.find((step) => step.id === id)!;

describe("mate setup steps", () => {
  it("starts with everything to do, and sends availability to courses first", () => {
    const steps = buildSetupSteps(facts());
    expect(steps.map((s) => s.state)).toEqual(["todo", "todo", "todo"]);
    expect(byId(steps, "availability").href).toBe("/student/academic-mate/offerings");
    expect(actionableSteps(steps)).toHaveLength(3);
  });

  it("opens availability once there is a course", () => {
    const steps = buildSetupSteps(facts({ activeOfferings: 2 }));
    expect(byId(steps, "offerings").state).toBe("done");
    expect(byId(steps, "availability").state).toBe("todo");
    expect(byId(steps, "availability").href).toBe("/student/academic-mate/availability");
  });

  it("marks steps done as the facts change", () => {
    const steps = buildSetupSteps(facts({ activeOfferings: 1, activeSlots: 3, verification: "VERIFIED" }));
    expect(steps.every((s) => s.state === "done")).toBe(true);
    expect(actionableSteps(steps)).toHaveLength(0);
  });

  it("treats pending verification as waiting, not as work to do", () => {
    const steps = buildSetupSteps(facts({ activeOfferings: 1, activeSlots: 1, verification: "PENDING" }));
    expect(byId(steps, "verification").state).toBe("waiting");
    expect(actionableSteps(steps)).toHaveLength(0);
  });

  it("asks for attention when verification was rejected", () => {
    const steps = buildSetupSteps(facts({ activeOfferings: 1, activeSlots: 1, verification: "REJECTED" }));
    expect(byId(steps, "verification").state).toBe("attention");
    expect(actionableSteps(steps).map((s) => s.id)).toEqual(["verification"]);
  });

  it("validates the facts the server sends", () => {
    expect(isSetupFacts({ activeOfferings: 1, activeSlots: 0, verification: "PENDING" })).toBe(true);
    expect(isSetupFacts({ activeOfferings: "1", activeSlots: 0, verification: "PENDING" })).toBe(false);
    expect(isSetupFacts({ activeOfferings: 1, activeSlots: 0, verification: "MAYBE" })).toBe(false);
    expect(isSetupFacts(null)).toBe(false);
  });
});
