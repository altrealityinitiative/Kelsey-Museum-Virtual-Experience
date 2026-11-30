import * as ecs from "@8thwall/ecs";

// Attached to each generated artifact model (content/registry.ts arSceneObjects).
// Tapping the model tells React which artifact was found.
ecs.registerComponent({
  name: "ArtifactTapHook",
  schema: {
    artifact: ecs.string,
  },
  schemaDefaults: {},
  data: {},

  add: (world, component) => {
    // ECS reuses this cursor for other entities; retain the string, not the cursor.
    const artifact = component.schema.artifact;
    world.events.addListener(component.eid, ecs.input.SCREEN_TOUCH_START, () => {
      window.dispatchEvent(new CustomEvent("AR_MODEL_CLICKED", {detail: {artifact}}));
    });
  },
});
