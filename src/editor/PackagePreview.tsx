import { useEffect, useRef, useState, type ReactNode } from "react";
import { controlRect } from "./uiLayout";
import { previewScale } from "./editGeometry";
import { edgeVisual, localized, nodeVisual } from "./preview";
import { buildPackFiles } from "../export/mcaddon";
import { fetchAsset, loadTemplate } from "../export/loadTemplate";
import { DETAIL_TOKEN, LOCKED } from "../export/contract";
import { type UiControl, slotTag } from "../export/jsonUi";
import { skinView } from "../skin/vanilla-icons";
import { packageIconUrl } from "../skin/itemArt";
import { useEditor } from "../store/editorStore";
import { newIdentity } from "../store/progressMode";
import { pngSize, type Rect, type TextureMetadata } from "./nineSlice";
import { UiTexture, type Texture } from "./UiTexture";

const isControl = (value: UiControl | string | undefined): value is UiControl => !!value && typeof value === "object";
type Artifact = Awaited<ReturnType<typeof buildPackFiles>> & {
  controls: Record<string, UiControl | string>;
  textures: Map<string, Texture>;
};
type Slot = { index: number; label: string; texture?: string; icon?: string };
let previewTemplate: ReturnType<typeof loadTemplate> | undefined;
const UI_FILE = "Quests_RP/ui/tzgq/layouts.json";

const english = { prev: "Previous", next: "Next", back: "Back", list: "List", claim_all: "Claim all", close: "Close" };
const chinese = { prev: "上一页", next: "下一页", back: "返回", list: "列表", claim_all: "全部领取", close: "关闭" };

export function PackagePreview({ reference }: { reference: string | null }) {
  const state = useEditor();
  const viewport = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [error, setError] = useState("");
  const [bounds, setBounds] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const { config, lang, skinId, iconUrls, readUploads, projectId } = state;

  useEffect(() => {
    const element = viewport.current!;
    const observer = new ResizeObserver(([entry]) => setSpace({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let canceled = false;
    const urls: string[] = [];
    setArtifact(null);
    setError("");
    async function generate() {
      try {
        previewTemplate ??= loadTemplate().catch((error: unknown) => { previewTemplate = undefined; throw error; });
        const [template, uploads] = await Promise.all([previewTemplate, readUploads()]);
        const result = await buildPackFiles({
          config, lang, skin: skinView(skinId, Object.keys(iconUrls)), identity: newIdentity(),
          template, uploads, loadFrame: fetchAsset, confirmOverLimit: true,
        });
        if (canceled) return;
        const controls = readJson<Record<string, UiControl | string>>(result.files, UI_FILE)!;
        const textures = new Map<string, Texture>();
        for (const [path, bytes] of result.files) {
          if (!path.startsWith("Quests_RP/textures/") || !path.endsWith(".png")) continue;
          const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
          urls.push(url);
          textures.set(path.slice("Quests_RP/".length, -4), {
            url, pixels: pngSize(bytes), metadata: readJson<TextureMetadata>(result.files, path.replace(/\.png$/, ".json")),
          });
        }
        setArtifact({ ...result, controls, textures });
      } catch (failure) {
        if (!canceled) setError(failure instanceof Error ? failure.message : String(failure));
      }
    }
    void generate();
    return () => { canceled = true; urls.forEach(URL.revokeObjectURL); };
  }, [config, lang, skinId, iconUrls, projectId, readUploads]);

  const page = artifact?.built.pages.find((entry) =>
    entry.campaignId === state.campaignId && entry.chapterId === state.chapterId && entry.pageId === state.pageId);
  const campaign = config.campaigns.find(({ id }) => id === state.campaignId);
  const chapter = campaign?.chapters.find(({ id }) => id === state.chapterId);
  const activeDetail = detail && campaign?.quests.find((quest) => quest.id === detail && quest.pageId === state.pageId && quest.chapterId === state.chapterId);
  let content: ReactNode = <p className="preview-message" role={error ? "alert" : "status"}>{error || "正在生成包内预览…"}</p>;

  if (artifact && page && campaign && chapter) {
    const name = activeDetail ? `tzgq_${DETAIL_TOKEN.split("/").at(-1)}` : `tzgq_layout_${page.layoutId}`;
    const control = artifact.controls[name];
    const labels = state.locale === "zh_CN" ? chinese : english;
    const text = (key: string) => localized(lang, state.locale, key);
    const quests = new Map(campaign.quests.map((quest) => [quest.id, quest]));
    const pageControl = artifact.controls[`tzgq_layout_${page.layoutId}`];
    const template = isControl(pageControl) ? factoryTemplate(pageControl, artifact) : undefined;
    const controlsByName = Object.fromEntries(template?.controls?.flatMap((group) => Object.entries(group)) ?? []);
    const stateTexture = (texture: string | undefined, phase: string) => texture?.endsWith(`_${LOCKED}`)
      ? `${texture.slice(0, -LOCKED.length)}${phase}` : texture;
    const slots: Slot[] = page.actions.map((action, index) => {
      const chapter = campaign.chapters.find(({ id }) => id === action.id);
      const quest = action.id ? quests.get(action.id) : undefined;
      if (action.kind === "quest" && quest) {
        const frame = controlsByName[`tzgq_action_${index}`]?.controls?.find((group) => group.tzgq_frame)?.tzgq_frame;
        return { index, label: text(quest.titleKey), icon: quest.icon,
          texture: stateTexture(frame?.texture, nodeVisual(state.preview, quest.deps)) };
      }
      if (action.kind === "chapter" && chapter) {
        return { index, label: text(chapter.titleKey), icon: chapter.icon };
      }
      return { index, label: labels[action.kind as keyof typeof labels] ?? action.kind };
    });
    for (const [index, edge] of page.edges.entries()) {
      const from = quests.get(edge.from);
      const to = quests.get(edge.to);
      if (!from || !to) continue;
      slots.push({ index: page.actions.length + index, label: "", texture: stateTexture(controlsByName[`tzgq_edge_${index}`]?.texture, edgeVisual(state.preview, from.deps, to.deps)) });
    }
    const act = (slot: Slot) => {
      const action = page.actions[slot.index];
      if (!action) return;
      if (action.kind === "chapter") {
        const target = campaign.chapters.find(({ id }) => id === action.id);
        if (target) state.openPage(campaign.id, target.id, target.pages[0].id);
      } else if (action.kind === "quest" && action.id) {
        state.select({ kind: "quest", id: action.id });
        setDetail(action.id);
      } else if (action.kind === "prev" || action.kind === "next") {
        const index = chapter.pages.findIndex(({ id }) => id === state.pageId) + (action.kind === "prev" ? -1 : 1);
        if (chapter.pages[index]) state.openPage(campaign.id, chapter.id, chapter.pages[index].id);
      } else if (action.kind === "close") state.setDisplay("graph");
      else if (action.kind === "back" || action.kind === "list") state.setDisplay("list");
    };
    if (isControl(control)) {
      const rect = controlRect({ x: 0, y: 0, width: 0, height: 0 }, control);
      const scale = previewScale(space.width, rect.width, space.height, rect.height);
      if (scale > 0) content = <div className="package-scaled" style={{ width: rect.width * scale, height: rect.height * scale }}>
        <div className={`package-shell json-ui-scene ${bounds ? "show-ui-bounds" : ""}`} lang={state.locale}
          data-package-scale={scale} style={{ width: rect.width, height: rect.height, transform: `scale(${scale})` }}>
          {drawChildren(control, rect, {
            artifact, slots, page, text, act, reference, heading: text(chapter.titleKey), labels,
            detail: activeDetail ? { title: text(activeDetail.titleKey), description: text(activeDetail.descriptionKey), close: () => setDetail(null) } : undefined,
          })}
        </div>
      </div>;
    }
  }
  return <div className="package-preview">
    <label className="preview-boundaries"><input type="checkbox" checked={bounds} onChange={(event) => setBounds(event.target.checked)} />显示控件边界</label>
    <div ref={viewport} className="package-viewport">{content}</div>
  </div>;
}

type Scene = {
  artifact: Artifact;
  slots: Slot[];
  page: Artifact["built"]["pages"][number];
  act: (slot: Slot) => void;
  text: (key: string) => string;
  heading: string;
  labels: typeof english;
  reference: string | null;
  detail?: { title: string; description: string; close: () => void };
};

function factoryTemplate(control: UiControl, artifact: Artifact): UiControl | undefined {
  const children = control.controls?.flatMap((group) => Object.values(group)) ?? [];
  for (const entry of [control, ...children]) {
    const name = entry.factory?.control_ids.button.split(".").at(-1);
    const value = name ? artifact.controls[name] : undefined;
    if (isControl(value)) return value;
  }
}

function drawChildren(control: UiControl, parent: Rect, scene: Scene, slot?: Slot): ReactNode {
  const children = control.controls?.flatMap((group) => Object.entries(group)) ?? [];
  if (control.factory) {
    const factory = factoryTemplate(control, scene.artifact);
    if (!factory) return null;
    // Flatten one visible branch per factory instance. Each instance receives
    // the original ActionForm slot binding, just as it does in the pack.
    return scene.slots.map((entry) => {
      const visible = (factory.controls ?? []).filter((group) => Object.values(group).some((value) =>
        value.bindings?.some((binding) => binding.target_property_name === "#visible" &&
          binding.source_property_name?.endsWith(`= '${slotTag(entry.index)}')`))));
      return drawControl(`instance_${entry.index}`, { ...factory, controls: visible }, parent, scene, entry);
    });
  }
  return children.map(([name, value]) => drawControl(name, value, parent, scene, slot));
}

function drawControl(key: string, control: UiControl, parent: Rect, scene: Scene, slot?: Slot): ReactNode {
  const [name, reference] = key.split("@");
  const rect = controlRect({ x: 0, y: 0, width: parent.width, height: parent.height }, control);
  const style = { left: rect.x, top: rect.y, width: rect.width, height: rect.height, zIndex: control.layer ?? 0, opacity: control.alpha };
  const className = `json-ui-control ${name.replaceAll("_", "-")}`;
  if (rect.width <= 0 || rect.height <= 0) return null;
  const visible = control.bindings?.find(({ target_property_name, source_control_name }) => target_property_name === "#visible" && source_control_name);
  if (visible && slot && visible.source_property_name?.match(/^\(#texture = '(.+)'\)$/)?.[1] !== slot.texture) return null;

  if (reference === "server_form.long_form_panel" && scene.detail) return <div key={key} className={className} data-ui-control={name} style={style}>
    <button onClick={scene.detail.close} aria-label={scene.labels.close}>×</button>
    <strong>{scene.detail.title}</strong><p>{scene.detail.description}</p>
  </div>;
  if (reference === "common_buttons.light_text_button" && slot) {
    const action = scene.page.actions[slot.index];
    const normal = typeof control.$default_button_texture === "string" ? scene.artifact.textures.get(control.$default_button_texture) : undefined;
    const hover = typeof control.$hover_button_texture === "string" ? scene.artifact.textures.get(control.$hover_button_texture) : undefined;
    return <button key={key} type="button" className={`${className} json-ui-button`} data-ui-control={name} style={style}
      disabled={action?.kind === "claim_all"} aria-label={slot.label} onClick={() => scene.act(slot)}>
      {normal && <span className="json-ui-button-normal" style={{ opacity: Number(control.$default_button_alpha ?? 1) }}>
        <UiTexture texture={normal} width={rect.width} height={rect.height} /></span>}
      {hover && <span className="json-ui-button-hover"><UiTexture texture={hover} width={rect.width} height={rect.height} /></span>}
    </button>;
  }

  const action = slot && scene.page.actions[slot.index];
  const root = name.startsWith("tzgq_action_");
  const extraClass = root && action?.kind === "quest" ? " package-node" : root && action?.kind === "chapter" ? " package-chapter" : "";
  const textureBinding = control.bindings?.some(({ binding_name_override }) => binding_name_override === "#texture");
  const textureKey = (textureBinding ? slot?.texture : undefined) ?? control.texture;
  const texture = textureKey && scene.artifact.textures.get(textureKey);
  // Vanilla resources are provided by Minecraft rather than by the addon.
  const fallback = !texture && slot?.icon && (textureKey?.startsWith("textures/items/") || textureKey?.startsWith("textures/blocks/"))
    ? packageIconUrl(slot.icon) : undefined;
  const label = control.text === "#caption" ? slot?.label : control.text === "#form_text" ? scene.heading :
    control.localize && control.text ? scene.text(control.text) : control.text;
  return <div key={key} className={className + extraClass} data-ui-control={name} data-texture={textureKey} data-slot={root ? slot?.index : undefined}
    style={{ ...style, overflow: control.clips_children ? "hidden" : undefined, ...(name === "tzgq_canvas_tiles" && scene.reference ?
      { backgroundImage: `url("${scene.reference}")`, backgroundSize: "cover", backgroundPosition: "center" } : {}) }}>
    {!(name === "tzgq_canvas_tiles" && scene.reference) && (texture
      ? <UiTexture texture={texture} width={rect.width} height={rect.height} tiled={control.tiled} />
      : fallback && <img src={fallback} width={rect.width} height={rect.height} alt="" />)}
    {control.type === "label" && <span title={label}>{label}</span>}
    {drawChildren(control, rect, scene, slot)}
  </div>;
}

function readJson<T>(files: Map<string, Uint8Array>, path: string): T | undefined {
  const bytes = files.get(path);
  return bytes ? JSON.parse(new TextDecoder().decode(bytes)) as T : undefined;
}
