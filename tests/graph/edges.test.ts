import { describe, expect, it } from "vitest";
import { edgePolyline, routeBends } from "../../src/editor/edgeGeometry";
import { pageEdges } from "../../src/schema/edges";
import { loadSampleConfig } from "../../src/schema/sample";

describe("edge geometry", () => {
  it("follows a moved node and leaves the other line alone", () => {
    const config = loadSampleConfig();
    const quests = config.campaigns[0].quests;
    const [toSupplies, toHunter] = pageEdges(config, "trail", "start", "route");
    const beforeSupplies = edgePolyline(quests, toSupplies);
    const beforeHunter = edgePolyline(quests, toHunter);
    quests.find((quest) => quest.id === "supplies")!.x += 8;
    const afterSupplies = edgePolyline(quests, toSupplies);
    const afterHunter = edgePolyline(quests, toHunter);
    expect(afterSupplies[afterSupplies.length - 1]).not.toEqual(beforeSupplies[beforeSupplies.length - 1]);
    expect(afterHunter).toEqual(beforeHunter);
    expect(afterSupplies[0]).toEqual(beforeSupplies[0]);
  });
});

describe("orthogonal edge routing", () => {
  const from = { id: "a", shape: "circle", x: 40, y: 70 } as const;
  const points = (x: number, y: number) => edgePolyline([from, { id: "b", shape: "circle", x, y }], { from: "a", to: "b", route: "orthogonal" });

  it("connects aligned nodes directly, and uses a horizontal-first elbow when offset", () => {
    expect(points(100, 70)).toEqual([{ x: 57, y: 70 }, { x: 83, y: 70 }]);
    expect(points(90, 20)).toEqual([{ x: 57, y: 70 }, { x: 90, y: 70 }, { x: 90, y: 37 }]);
    expect(points(40, 20)).toEqual([{ x: 40, y: 53 }, { x: 40, y: 37 }]);
    expect(points(100, 20)).toEqual([{ x: 57, y: 70 }, { x: 100, y: 70 }, { x: 100, y: 37 }]);
  });

  it("drops a bend inside a node and omits a segment between overlapping frames", () => {
    expect(points(48, 20)).toEqual([{ x: 48, y: 55 }, { x: 48, y: 37 }]);
    expect(points(58, 70)).toEqual([]);
  });
});

it("routes axis-first 45° and free-angle paths and retains manual points", () => {
  const start = { x: 20, y: 20 }, end = { x: 120, y: 60 };
  expect(routeBends(start, end, "diagonal")).toEqual([{ x: 80, y: 20 }]);
  expect(routeBends(start, end, "angled")).toEqual([{ x: 53, y: 20 }]);
  expect(routeBends(end, start, "diagonal")).toEqual([{ x: 60, y: 60 }]);
  expect(routeBends(start, end, "manual", [{ x: 35, y: 40 }])).toEqual([{ x: 35, y: 40 }]);
});
