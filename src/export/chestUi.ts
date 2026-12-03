import shellSlices from "../../public/template/Quests_RP/textures/tzgq/start_shell.json";
import sidebarSlices from "../../public/template/Quests_RP/textures/tzgq/start_sidebar.json";
import { CANVAS_X, CANVAS_Y } from "../editor/geometry";
import { resolveForeground } from "../skin/vanilla-icons";
import type { BuiltPage } from "./layout";
import { CLAIMABLE, COMPLETE, FRAME_PREFIX, LOCKED } from "./contract";
import type { UiBinding, UiControl } from "./jsonUi";

const COLLECTION = "container_items";
const normalized = "(#hover_text - '§f' - '§o' - '§r')";
const details = { binding_type: "collection_details", binding_collection_name: COLLECTION, binding_condition: "once" };
const hover = { binding_type: "collection", binding_collection_name: COLLECTION, binding_name: "#hover_text" };
const bind = (source_property_name: string, target_property_name: string): UiBinding => ({
  binding_type: "view", source_property_name, target_property_name,
});
const box = (offset: [number, number], size: [number, number], layer = 0): UiControl => ({
  offset, size, layer, anchor_from: "top_left", anchor_to: "top_left",
});
const image = (texture: string, offset: [number, number], size: [number, number], layer = 0): UiControl => ({
  ...box(offset, size, layer), type: "image", texture,
});
const label = (text: string, offset: [number, number], size: [number, number], center = false): UiControl => ({
  ...box(offset, size, 4), type: "label", text, localize: true, text_alignment: center ? "center" : "left",
});
const clickMappings = ["button.menu_select", "button.menu_ok"].map((from_button_id) => ({
  from_button_id, to_button_id: "button.container_auto_place", mapping_type: "pressed",
}));

export function chestTitle(layoutId: string) {
  // The engine keeps the title for routing but the formatting codes have no glyphs.
  return `§r§0§f${[...layoutId].map((digit) => `§${digit}`).join("")}§r`;
}

export function buildChestUi(pages: BuiltPage[], uploadedIcons: ReadonlySet<string>) {
  const screens = Object.fromEntries(pages.map((page) => [`tzgq_page_${page.layoutId}`, {
    type: "screen", gamepad_cursor: true,
    anchor_from: "center", anchor_to: "center",
    button_mappings: [
      { from_button_id: "button.menu_cancel", to_button_id: "button.menu_exit", mapping_type: "global" },
      { from_button_id: "button.menu_inventory_cancel", to_button_id: "button.menu_exit", mapping_type: "global" },
    ],
    controls: [{ tzgq_data: {
      type: "collection_panel", collection_name: COLLECTION, size: ["100%", "100%"],
      controls: [{ content: pageUi(page, uploadedIcons) }],
    } }],
  } satisfies UiControl]));
  return {
    namespace: "chest",
    small_chest_screen: {
      "$new_container_title|default": "$container_title",
      modifications: [{
        array_name: "variables", operation: "insert_back", value: pages.map((page) => ({
          requires: `($new_container_title = '${chestTitle(page.layoutId)}')`,
          $screen_content: `chest.tzgq_page_${page.layoutId}`,
          $screen_bg_content: "common.screen_background",
        })),
      }],
    },
    ...screens,
  };
}

function pageUi(page: BuiltPage, uploadedIcons: ReadonlySet<string>): UiControl {
  const { height } = page.screen;
  const [frameLeft, frameTop, frameRight, frameBottom] = shellSlices.nineslice_size;
  const [sidebarLeft, , , sidebarBottom] = sidebarSlices.nineslice_size;
  const footer = page.placed.filter(({ kind }) => !["chapter", "quest", "close"].includes(kind));
  const contentWidth = Math.max(page.width, footer.length * 32);
  const rightWidth = frameLeft + contentWidth + frameRight;
  // Adrift allocates 25% to chapters and 75% to the book viewport.
  const split = Math.max(74, Math.round(rightWidth / 3));
  const canvasX = split + frameLeft;
  const width = split + rightWidth;
  const full: [number, number] = [width, height];
  const canvasSize: [number, number] = [rightWidth, height];
  const footerStride = Math.min(48, Math.floor(contentWidth / footer.length));
  const shade = "textures/tzgq/chest_panel_shade";
  const centerTitle = label(page.chapterTitleKey, [canvasX, 5], [contentWidth, 14], true);
  const sidebarTitle = label("tzgq.ui.chapters", [sidebarLeft, 5], [split - sidebarLeft, 14], true);
  return {
    type: "panel", size: full,
    controls: [
      { sidebar_shade: { ...image(shade, [sidebarLeft, frameTop], [split - sidebarLeft, height - frameTop - sidebarBottom]), alpha: 0.8, keep_ratio: false } },
      { canvas_shade: { ...image(shade, [canvasX, frameTop], [contentWidth, height - frameTop - frameBottom]), alpha: 0.8, keep_ratio: false } },
      { sidebar: image("textures/tzgq/start_sidebar", [0, 0], [canvasX, height], 1) },
      { shell: image("textures/tzgq/start_shell", [split, 0], canvasSize, 1) },
      { campaign: label(page.campaignTitleKey, [9, CANVAS_Y + 4], [split - 13, 18]) },
      { title: { ...centerTitle, color: [0.137, 0.137, 0.137] } },
      { chapters: { ...sidebarTitle, color: [0.137, 0.137, 0.137] } },
      { graph: { ...box([canvasX, CANVAS_Y], [page.width, page.height], 2), type: "collection_panel", collection_name: COLLECTION, clips_children: true, controls: [
        ...page.edges.map((edge, index) => ({ [`edge_${index}`]: {
          ...image(`textures/tzgq/${edge.texture}_${LOCKED}`, [0, 0], [page.width, page.height]),
          collection_index: page.actions.length + index + 1, bindings: [hover, bind(normalized, "#texture")],
        } })),
        ...page.placed.filter((action) => action.kind === "quest").map((action) => ({
          [`action_${action.index}`]: actionUi(action, page, uploadedIcons, [action.offset[0] - CANVAS_X, action.offset[1] - CANVAS_Y]),
        })),
      ] } },
      ...page.placed.filter(({ kind }) => kind !== "quest").map((action) => {
        const key = `action_${action.index}`;
        const [, y] = action.offset;
        if (action.kind === "chapter") {
          return { [key]: actionUi({ ...action, size: [split - sidebarLeft - 4, action.size[1]] }, page, uploadedIcons, [sidebarLeft + 2, y]) };
        }
        if (action.kind === "close") return { [key]: actionUi(action, page, uploadedIcons, [width - 20, y]) };
        const index = footer.indexOf(action);
        const x = canvasX + index * footerStride;
        return { [key]: actionUi({ ...action, size: [footerStride - 2, action.size[1]] }, page, uploadedIcons, [x, y]) };
      }),
    ],
  };
}

function actionUi(action: BuiltPage["placed"][number], page: BuiltPage, uploadedIcons: ReadonlySet<string>, offset: [number, number]): UiControl {
  const { kind, size, index } = action;
  const slot = index + 1;
  const controls: Record<string, UiControl>[] = [];
  const icon = action.icon ?? "book";
  if (kind === "quest") {
    const prefix = `textures/tzgq/${FRAME_PREFIX}${action.shape}`;
    controls.push({ frame: {
      ...image(`${prefix}_${LOCKED}`, [0, 0], size, 2), collection_index: slot,
      bindings: [hover, bind(normalized, "#texture")],
    } });
    controls.push({ icon: image(resolveForeground(icon, uploadedIcons.has(icon)).texture, [7, 7], [20, 20], 3) });
    for (const Badge of [CLAIMABLE, COMPLETE]) controls.push({ [Badge]: {
      ...image(`textures/tzgq/start_badge_${Badge}`, [24, 0], [10, 10], 4),
      collection_index: slot, bindings: [hover, bind(`(${normalized} = '${prefix}_${Badge}')`, "#visible")],
    } });
  } else if (kind === "close") {
    controls.push({ close_icon: image("textures/tzgq/start_close", [6, 6], [5, 5], 3) });
  } else if (kind === "chapter") {
    if (action.id === page.chapterId) {
      controls.push({ selected: { ...image("textures/tzgq/start_hover", [0, 0], size, 2), alpha: 0.2 } });
    }
    controls.push({ icon: image(resolveForeground(icon, uploadedIcons.has(icon)).texture, [4, 4], [12, 12], 3) });
    controls.push({ caption: label(page.chapterTitles[action.id!] ?? "", [19, 4], [size[0] - 22, 13]) });
  } else {
    controls.push({ background: { ...image("textures/tzgq/start_hover", [0, 0], size, 2), alpha: 0.2 } });
    controls.push({ caption: label(kind === "claim_all" ? "tzgq.ui.claim_all_short" : `tzgq.ui.${kind}`, [2, 4], [Math.max(1, size[0] - 4), 13], true) });
  }
  controls.push({ press: {
    ...box([0, 0], size, 5), type: "button", collection_index: slot, bindings: [details],
    button_mappings: clickMappings, sound_name: "random.click", consume_hover_events: true, hover_control: "highlight",
    controls: [{ highlight: { ...image("textures/tzgq/start_hover", [0, 0], size, 5), alpha: 0.2 } }],
  } });
  return { ...box(offset, size, 3), type: "collection_panel", collection_name: COLLECTION, controls };
}
