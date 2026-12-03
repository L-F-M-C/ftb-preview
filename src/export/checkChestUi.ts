import { chestTitle } from "./chestUi";
import { LOGICAL_VANILLA, VANILLA_ICONS } from "../skin/vanilla-icons";
import { normalizeNineSlice, pngSize } from "../editor/nineSlice";
import type { LayoutIndex } from "./checkJsonUi";
import type { UiControl } from "./jsonUi";

const path = "Quests_RP/ui/chest_screen.json";
const vanilla = new Set([...Object.values(VANILLA_ICONS), ...Object.values(LOGICAL_VANILLA)]);
const children = (control?: UiControl): [string, UiControl][] =>
  (control?.controls ?? []).flatMap(group => Object.entries(group));

export function checkChestUi(files: Map<string, Uint8Array>, layouts?: LayoutIndex): string[] {
  const errors: string[] = [];
  const fail = (message: string) => errors.push(`${path}：${message}`);
  const raw = files.get(path);
  if (!raw) return [`${path}：未生成容器界面`];
  try {
    const defs = JSON.parse(new TextDecoder().decode(files.get("Quests_RP/ui/_ui_defs.json")));
    if (defs.ui_defs?.filter((entry: unknown) => entry === "ui/chest_screen.json").length !== 1) {
      fail("ui/chest_screen.json 必须在 _ui_defs.json 登记一次");
    }
  } catch { fail("无法解析 _ui_defs.json"); }
  let doc;
  try { doc = JSON.parse(new TextDecoder().decode(raw)); }
  catch { return [`${path}：无法解析容器界面`]; }
  const routes = doc.small_chest_screen?.modifications?.[0]?.value;
  if (doc.namespace !== "chest" || !Array.isArray(routes)) fail("任务书标题路由缺失");
  const script = new TextDecoder().decode(files.get("Quests_BP/scripts/generated/chestTitles.js"));
  let titles: Record<string, string> = {};
  try { titles = JSON.parse(script.replace(/^export const chestTitles = /, "").replace(/;\s*$/, "")); }
  catch { fail("行为包标题表无法解析"); }
  for (const chapters of Object.values(layouts ?? {})) for (const pages of Object.values(chapters)) {
    for (const page of Object.values(pages)) {
      const id = page.token.split("/").at(-1);
      const name = `tzgq_page_${id}`;
      const collection = doc[name]?.controls?.[0]?.tzgq_data as UiControl | undefined;
      const root = collection?.controls?.[0]?.content;
      const title = chestTitle(id ?? "");
      const matches = Array.isArray(routes) ? routes.filter(route => route.$screen_content === `chest.${name}`) : [];
      if (collection?.collection_name !== "container_items" || !root || root.bindings?.length ||
          titles[page.token] !== title || matches.length !== 1 ||
          matches[0].requires !== `($new_container_title = '${title}')`) {
        fail(`${name} 缺少直接标题路由或容器集合`);
      }
      const clicks = new Set<number>();
      const edges = new Set<number>();
      function visit(key: string, control: UiControl, expectedSlot?: number) {
        if (/^action_\d+$/.test(key)) expectedSlot = Number(key.slice(7)) + 1;
        if (control.factory) fail(`${name}/${key} 不应创建控件工厂`);
        if (control.texture && !vanilla.has(control.texture) && !files.has(`Quests_RP/${control.texture}.png`)) {
          fail(`${name}/${key} 缺少贴图 ${control.texture}`);
        }
        const slot = Number(control.collection_index);
        if (control.type === "button") {
          if (slot !== expectedSlot || clicks.has(slot) || slot < 1 || slot > page.actions.length || !Number.isInteger(slot) ||
              !control.bindings?.some(binding => binding.binding_collection_name === "container_items") ||
              !Array.isArray(control.button_mappings) ||
              !control.button_mappings.some(mapping => mapping.to_button_id === "button.container_auto_place")) {
            fail(`${name}/${key} 的按钮槽 ${slot} 无效`);
          }
          clicks.add(slot);
        }
        if (/^edge_\d+$/.test(key)) {
          if (slot !== page.actions.length + Number(key.slice(5)) + 1) fail(`${name}/${key} 的连线槽 ${slot} 无效`);
          edges.add(slot);
        }
        for (const [child, value] of children(control)) visit(child, value, expectedSlot);
      }
      if (root) visit(name, root);
      if (clicks.size !== page.actions.length || edges.size !== page.edges.length) fail(`${name} 的容器槽与 layout.js 不一致`);
      if (page.actions.length + page.edges.length + 1 > 500) fail(`${name} 超过 500 个容器槽`);
    }
  }
  for (const [file, bytes] of files) {
    if (!file.startsWith("Quests_RP/textures/tzgq/") || !file.endsWith(".json")) continue;
    try {
      const png = files.get(file.replace(/\.json$/, ".png"));
      if (!png) throw Error("缺少同名 PNG");
      normalizeNineSlice(JSON.parse(new TextDecoder().decode(bytes)), pngSize(png));
    } catch (error) { errors.push(`${file}：${error instanceof Error ? error.message : error}`); }
  }
  return errors;
}
