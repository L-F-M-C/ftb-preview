import { expect, it } from "vitest";
import { buildPackFiles } from "../../src/export/mcaddon";
import { selfCheck } from "../../src/export/selfCheck";
import { newIdentity } from "../../src/store/progressMode";
import { context, loadPublicFrame, loadSampleConfig, loadTemplate } from "../helpers";

it("exports the native chest route and rejects a swapped fixed container slot", async () => {
  const { lang, skin } = context();
  const { files, built } = await buildPackFiles({
    config: loadSampleConfig(), lang, skin, identity: newIdentity(),
    loadFrame: loadPublicFrame, template: loadTemplate(),
  });
  expect(files.has("Quests_RP/ui/server_form.json")).toBe(false);
  expect(files.has("Quests_RP/ui/tzgq/layouts.json")).toBe(false);
  const entityPath = "Quests_BP/entities/quest_book_view.json";
  const entity = JSON.parse(new TextDecoder().decode(files.get(entityPath)));
  expect(entity["minecraft:entity"].description).toMatchObject({ is_summonable: true, is_spawnable: false });
  const clientEntity = "Quests_RP/entity/quest_book_view.entity.json";
  const definition = JSON.parse(new TextDecoder().decode(files.get(clientEntity)));
  expect(definition["minecraft:client_entity"].description).toMatchObject({
    identifier: "tzgq:quest_book_view", render_controllers: ["controller.render.default"], enable_attachables: false,
  });
  expect(entity["minecraft:entity"].components["minecraft:collision_box"]).toEqual({ width: 0.01, height: 0.01 });
  expect(entity["minecraft:entity"].components["minecraft:custom_hit_test"].hitboxes[0]).toMatchObject({ width: 1, height: 1 });
  expect(files.has("Quests_RP/models/entity/quest_book_view.geo.json")).toBe(true);
  expect(files.has("Quests_RP/textures/tzgq_entity/quest_book_view.png")).toBe(true);
  const path = "Quests_RP/ui/chest_screen.json";
  const ui = JSON.parse(new TextDecoder().decode(files.get(path)));
  const route = built.pages.find(page => page.pageId === "route")!;
  const pageKey = `tzgq_page_${route.layoutId}`;
  const page = ui[pageKey].controls[0].tzgq_data.controls[0].content;
  const routes = ui.small_chest_screen.modifications[0].value;
  const match = routes.find((entry: { $screen_content: string }) => entry.$screen_content === `chest.${pageKey}`);
  expect(match.requires).toMatch(/^\(\$new_container_title = '(?:§[0-9a-fr])+'\)$/);
  const controls = Object.assign({}, ...page.controls);
  expect(controls.sidebar.size[1]).toBe(controls.shell.size[1]);
  expect(controls.shell.offset[0]).toBeLessThan(controls.sidebar.size[0]);
  expect(controls.canvas_shade).toMatchObject({ alpha: 0.8, texture: "textures/tzgq/chest_panel_shade" });
  expect(controls.sidebar_shade.alpha).toBe(controls.canvas_shade.alpha);
  expect(files.has("Quests_RP/textures/tzgq/chest_panel_shade.json")).toBe(true);
  const wide = built.pages.find(page => page.pageId === "layout_demo")!;
  const wideContent = ui[`tzgq_page_${wide.layoutId}`].controls[0].tzgq_data.controls[0].content;
  const wideControls = Object.assign({}, ...wideContent.controls);
  expect(wideControls.shell.offset[0] / wideContent.size[0]).toBeCloseTo(0.25, 2);
  const firstFooter = route.placed.find(({ kind }) => kind === "next")!;
  expect(controls[`action_${firstFooter.index}`].offset[0]).toBe(controls.graph.offset[0]);
  expect(page.bindings).toBeUndefined();
  expect(JSON.stringify(page)).not.toContain('"factory"');
  const first = page.controls.find((group: Record<string, unknown>) => group.action_0).action_0;
  first.controls.find((group: Record<string, unknown>) => group.press).press.collection_index = 2;
  files.set(path, new TextEncoder().encode(JSON.stringify(ui)));
  const required = [...files.keys()].filter(name => name.startsWith("Quests_RP/textures/tzgq/") && name.endsWith(".png"))
    .map(name => name.slice("Quests_RP/".length));
  expect(selfCheck(files, required).join("\n")).toMatch(/chest_screen.json.*按钮槽 2 无效/);
  entity["minecraft:entity"].description.is_summonable = false;
  files.set(entityPath, new TextEncoder().encode(JSON.stringify(entity)));
  expect(selfCheck(files, required).join("\n")).toMatch(/quest_book_view.json.*必须允许脚本召唤/);
});
