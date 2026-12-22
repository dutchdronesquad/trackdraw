import * as THREE from "three";
import {
  getPanelFrameLadderLayout,
  resolvePanelFrameTextureMapping,
} from "@/lib/track/render3d-layout";
import { getLadderVisualSpec } from "@/lib/track/elements/visual";
import type { PanelFrameLadderVisualSpec } from "@/lib/track/elements/catalog";
import type { LadderShape } from "@/lib/types";
import {
  addBox,
  addCylinder,
  addPanelTexturePlane,
  cloneTextureForPanel,
  getGateLadderYawRadians,
  loadPanelTextures,
} from "./shared";
import { createUprightFrameModel } from "@/lib/track/obstacle-models";

async function createPanelFrameLadderGroup(
  shape: LadderShape,
  visual: PanelFrameLadderVisualSpec
): Promise<THREE.Group> {
  const { panels } = visual;
  const topPanel = panels.top;
  const panelTextures = await loadPanelTextures(visual.textures);
  const {
    bannerH,
    baseY,
    frameTube,
    frameZ,
    frontZ,
    leftPanelWidth,
    openingH,
    outerLeftX,
    outerRightX,
    outerW,
    panelDepth,
    rightPanelWidth,
    sections,
    totalH,
    w,
  } = getPanelFrameLadderLayout(shape, visual);
  const yaw = getGateLadderYawRadians(shape.rotation);
  const textureMapping = resolvePanelFrameTextureMapping(visual.textures, {
    left: panelTextures.left,
    right: panelTextures.right,
    top: panelTextures.top,
  });

  const group = new THREE.Group();
  group.position.set(shape.x, baseY, shape.y);
  group.rotation.y = yaw;

  const frameMat = new THREE.MeshStandardMaterial({
    color: "#e5e7eb",
    roughness: 0.82,
    metalness: 0.02,
  });
  const leftPanelMat = new THREE.MeshStandardMaterial({
    color: panels.left.color,
    emissive: panels.left.color,
    emissiveIntensity: 0.02,
    roughness: 0.7,
    metalness: 0.01,
  });
  const rightPanelMat = new THREE.MeshStandardMaterial({
    color: panels.right.color,
    emissive: panels.right.color,
    emissiveIntensity: 0.02,
    roughness: 0.7,
    metalness: 0.01,
  });
  const topPanelMat = topPanel
    ? new THREE.MeshStandardMaterial({
        color: topPanel.color,
        emissive: topPanel.color,
        emissiveIntensity: 0.04,
        roughness: 0.64,
        metalness: 0.03,
      })
    : null;
  addCylinder(
    group,
    frameTube / 2,
    totalH,
    [outerLeftX, totalH / 2, frameZ],
    [0, 0, 0],
    frameMat
  );
  addCylinder(
    group,
    frameTube / 2,
    totalH,
    [outerRightX, totalH / 2, frameZ],
    [0, 0, 0],
    frameMat
  );
  if (baseY > 0) {
    addCylinder(
      group,
      frameTube / 2,
      outerW,
      [0, 0, frameZ],
      [0, 0, Math.PI / 2],
      frameMat
    );
  }

  if (sections.at(-1)?.hasTopPanel ?? true) {
    for (const x of [outerLeftX, outerRightX]) {
      const elbow = new THREE.Mesh(
        new THREE.SphereGeometry(frameTube * 0.66, 16, 12),
        frameMat
      );
      elbow.position.set(x, totalH, frameZ);
      elbow.castShadow = true;
      group.add(elbow);
    }
  }

  for (const section of sections) {
    if (section.hasTopPanel) {
      addCylinder(
        group,
        frameTube / 2,
        outerW,
        [0, section.barY, frameZ],
        [0, 0, Math.PI / 2],
        frameMat
      );
    }
    if (section.hasTopPanel && topPanelMat && bannerH > 0) {
      addBox(
        group,
        [outerW, bannerH, panelDepth],
        [0, section.bannerMidY, 0],
        topPanelMat
      );
    }
    addBox(
      group,
      [leftPanelWidth, openingH, panelDepth],
      [-w / 2 - leftPanelWidth / 2, section.openingMidY, 0],
      leftPanelMat
    );
    addBox(
      group,
      [rightPanelWidth, openingH, panelDepth],
      [w / 2 + rightPanelWidth / 2, section.openingMidY, 0],
      rightPanelMat
    );
    addPanelTexturePlane(
      group,
      cloneTextureForPanel(textureMapping.right.texture, textureMapping.right),
      [leftPanelWidth, openingH],
      [-w / 2 - leftPanelWidth / 2, section.openingMidY, frontZ]
    );
    addPanelTexturePlane(
      group,
      cloneTextureForPanel(textureMapping.left.texture, textureMapping.left),
      [rightPanelWidth, openingH],
      [w / 2 + rightPanelWidth / 2, section.openingMidY, frontZ]
    );
    if (section.hasTopPanel && textureMapping.top && bannerH > 0) {
      addPanelTexturePlane(
        group,
        cloneTextureForPanel(textureMapping.top.texture, textureMapping.top),
        [outerW, bannerH],
        [0, section.bannerMidY, frontZ]
      );
    }
  }

  return group;
}

export async function addLadderSceneShapes(
  shape: LadderShape,
  scene: THREE.Scene
): Promise<void> {
  const ladderVisual = getLadderVisualSpec(shape);
  if (ladderVisual?.variant === "panel-frame") {
    scene.add(await createPanelFrameLadderGroup(shape, ladderVisual));
    return;
  }

  const levels = Math.max(1, shape.rungs ?? 3);
  const { group } = createUprightFrameModel({
    width: shape.width ?? 1.5,
    openingHeight: (shape.height ?? 6) / levels,
    levels,
    elevation: shape.elevation,
    thick: shape.thick,
    color: shape.color ?? "#3b82f6",
  });
  group.position.set(shape.x, 0, shape.y);
  group.rotation.y = getGateLadderYawRadians(shape.rotation);
  scene.add(group);
}
