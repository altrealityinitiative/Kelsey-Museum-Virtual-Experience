// Discovers museum content from folders and checks it once at startup.
//   src/artifacts/<Key>/artifact.json, model.glb, thumbnail.png (optional), target/<image-target files>
//   src/characters/<key>/character.json, portrait.*, comic.*
// Adding a folder is all it takes to add an artifact or character; see src/artifacts/README.md.
import type {Artifact, ArtifactFile, ArtifactKey, Character, CharacterFile, CharacterKey, ImageTargetData, Region} from "./types";
import regionFile from "./regions.json";

// The engine tracks at most this many image targets at once.
const MAX_IMAGE_TARGETS = 32;
const DEFAULT_VIEWER = {orbit: "0deg 75deg 105%", orientation: "0deg 0deg 0deg"};

// Paths are compile-time literals so webpack can list the folders. JSON modules resolve to
// parsed objects; other files resolve to their served URL (config/asset-loader.js).
const artifactJson = require.context("../artifacts", true, /\.json$/);
const artifactFiles = require.context("../artifacts", true, /\.(glb|png|jpe?g|webp)$/i);
const characterJson = require.context("../characters", true, /\.json$/);
const characterFiles = require.context("../characters", true, /\.(png|jpe?g|webp)$/i);
const mapFiles = require.context("../assets/maps", false, /\.svg$/);

type Problems = string[];
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown) => typeof value === "string" && value.trim() !== "";
const finite = (value: unknown) => typeof value === "number" && Number.isFinite(value);
const vector = (value: unknown) => Array.isArray(value) && value.length === 3 && value.every(finite);

// Groups context keys ("./Jackal/target/x.json") by their top-level folder.
function byFolder(context: WebpackContext) {
  const folders = new Map<string, string[]>();
  for (const request of context.keys()) {
    const parts = request.split("/");
    if (parts.length < 3) continue; // a loose file beside the folders
    folders.set(parts[1], [...(folders.get(parts[1]) || []), parts.slice(2).join("/")]);
  }
  return folders;
}
const findFile = (files: string[], stem: string) => files.find(file => !file.includes("/") && file.replace(/\.[^.]+$/, "").toLowerCase() === stem);

function checkStrings(record: Record<string, unknown>, fields: string[], problems: Problems, where: string) {
  for (const field of fields) if (!text(record[field])) problems.push(`${where}: "${field}" must be a non-empty string`);
}

function loadRegions(problems: Problems): Record<string, Region> {
  const maps = new Set(mapFiles.keys().map(request => request.slice(2)));
  const regions: Record<string, Region> = {};
  for (const [name, value] of Object.entries(regionFile as Record<string, unknown>)) {
    const where = `src/content/regions.json "${name}"`;
    if (!isRecord(value)) {problems.push(`${where}: must be an object`); continue;}
    checkStrings(value, ["map", "mapAlt"], problems, where);
    if (text(value.map) && !maps.has(value.map as string)) problems.push(`${where}: map "${value.map}" is not in src/assets/maps/`);
    else regions[name] = {name, map: mapFiles(`./${value.map}`) as string, mapAlt: value.mapAlt as string};
  }
  return regions;
}

function loadCharacters(problems: Problems): Record<CharacterKey, Character> {
  const files = byFolder(characterFiles);
  const characters: Character[] = [];
  for (const [key, jsonFiles] of byFolder(characterJson)) {
    const where = `src/characters/${key}`;
    if (!jsonFiles.includes("character.json")) {problems.push(`${where}: missing character.json`); continue;}
    const data = characterJson(`./${key}/character.json`);
    if (!isRecord(data)) {problems.push(`${where}/character.json: must be a JSON object`); continue;}
    checkStrings(data, ["name", "pronunciation", "role", "description"], problems, `${where}/character.json`);
    if (!finite(data.order)) problems.push(`${where}/character.json: "order" must be a number`);
    const images = files.get(key) || [];
    const portrait = findFile(images, "portrait"), comic = findFile(images, "comic");
    if (!portrait) problems.push(`${where}: missing portrait image (portrait.jpg or .png)`);
    if (!comic) problems.push(`${where}: missing comic image (comic.jpg or .png)`);
    if (!portrait || !comic) continue;
    characters.push({...(data as unknown as CharacterFile), key,
      portrait: characterFiles(`./${key}/${portrait}`) as string, comic: characterFiles(`./${key}/${comic}`) as string});
  }
  for (const key of byFolder(characterFiles).keys()) if (!byFolder(characterJson).has(key)) problems.push(`src/characters/${key}: missing character.json`);
  characters.sort((a, b) => a.order - b.order || a.key.localeCompare(b.key));
  return Object.fromEntries(characters.map(character => [character.key, character]));
}

function checkQuiz(quiz: unknown, problems: Problems, where: string) {
  if (!Array.isArray(quiz) || quiz.length === 0) {problems.push(`${where}: "quiz" must be a non-empty list`); return;}
  quiz.forEach((question, index) => {
    const at = `${where}: quiz[${index}]`;
    if (!isRecord(question)) {problems.push(`${at} must be an object`); return;}
    checkStrings(question, ["prompt", "explanation"], problems, at);
    const choices = question.choices;
    if (!Array.isArray(choices) || choices.length < 2 || !choices.every(text)) problems.push(`${at}: "choices" must list at least two non-empty strings`);
    else if (new Set(choices).size !== choices.length) problems.push(`${at}: "choices" must not repeat`);
    else if (!Number.isInteger(question.answer) || (question.answer as number) < 0 || (question.answer as number) >= choices.length) problems.push(`${at}: "answer" must be a choice index from 0 to ${choices.length - 1}`);
  });
}

function checkArtifact(data: Record<string, unknown>, characters: Record<string, Character>, regions: Record<string, Region>, problems: Problems, where: string) {
  checkStrings(data, ["catalogId", "name", "character", "material", "era", "region", "description", "didYouKnow", "history"], problems, where);
  if (data.connection !== undefined && !text(data.connection)) problems.push(`${where}: "connection" must be a non-empty string when present`);
  if (text(data.character) && !characters[data.character as string]) problems.push(`${where}: character "${data.character}" has no folder in src/characters/`);
  if (text(data.region) && !regions[data.region as string]) problems.push(`${where}: region "${data.region}" is not listed in src/content/regions.json`);
  const ar = data.ar;
  if (!isRecord(ar) || !vector(ar.position) || !vector(ar.rotation) || !finite(ar.scale) || (ar.scale as number) <= 0)
    problems.push(`${where}: "ar" needs "position" [x, y, z], "rotation" [x, y, z] in degrees, and a positive "scale"`);
  const viewer = data.viewer;
  if (viewer !== undefined && (!isRecord(viewer) || (viewer.orbit !== undefined && !text(viewer.orbit)) || (viewer.orientation !== undefined && !text(viewer.orientation))))
    problems.push(`${where}: "viewer" may only contain "orbit" and "orientation" strings`);
  checkQuiz(data.quiz, problems, where);
}

// The image-target JSON names its tracking image; serve that image from the artifact's target folder.
function loadTarget(key: string, files: string[], problems: Problems): ImageTargetData | undefined {
  const where = `src/artifacts/${key}/target`;
  const metadata = files.filter(file => file.startsWith("target/") && file.endsWith(".json"));
  if (metadata.length !== 1) {problems.push(`${where}: expected exactly one image-target .json file, found ${metadata.length}`); return;}
  const data = artifactJson(`./${key}/${metadata[0]}`);
  if (!isRecord(data) || !text(data.name) || !text(data.imagePath) || !text(data.type) || !isRecord(data.properties)) {
    problems.push(`${where}/${metadata[0].slice(7)}: not image-target metadata (needs name, imagePath, type, properties)`); return;
  }
  const image = `target/${(data.imagePath as string).split("/").pop()}`;
  if (!artifactFiles.keys().includes(`./${key}/${image}`)) {problems.push(`${where}: imagePath names "${image.slice(7)}", which is not in this folder`); return;}
  return {...data, imagePath: artifactFiles(`./${key}/${image}`) as string} as ImageTargetData;
}

function loadArtifacts(characters: Record<string, Character>, regions: Record<string, Region>, problems: Problems): Record<ArtifactKey, Artifact> {
  const files = byFolder(artifactFiles), jsonFiles = byFolder(artifactJson);
  const artifacts: Record<ArtifactKey, Artifact> = {};
  const keys = [...new Set([...files.keys(), ...jsonFiles.keys()])].sort();
  for (const key of keys) {
    const where = `src/artifacts/${key}`;
    const all = [...(files.get(key) || []), ...(jsonFiles.get(key) || [])];
    if (!all.includes("artifact.json")) {problems.push(`${where}: missing artifact.json`); continue;}
    const data = artifactJson(`./${key}/artifact.json`);
    if (!isRecord(data)) {problems.push(`${where}/artifact.json: must be a JSON object`); continue;}
    const before = problems.length;
    checkArtifact(data, characters, regions, problems, `${where}/artifact.json`);
    if (!all.includes("model.glb")) problems.push(`${where}: missing model.glb`);
    const target = loadTarget(key, all, problems);
    if (problems.length > before || !target) continue;
    const thumbnail = findFile(all, "thumbnail") || all.find(file => /^target\/.*_thumbnail\.(png|jpe?g|webp)$/i.test(file));
    if (!thumbnail) {problems.push(`${where}: no thumbnail.png and no *_thumbnail image in target/`); continue;}
    const file = data as unknown as ArtifactFile;
    artifacts[key] = {...file, key, viewer: {...DEFAULT_VIEWER, ...file.viewer},
      model: artifactFiles(`./${key}/model.glb`) as string, thumbnail: artifactFiles(`./${key}/${thumbnail}`) as string, target};
  }
  const seen = (field: (artifact: Artifact) => string, label: string) => {
    const owners = new Map<string, string>();
    for (const artifact of Object.values(artifacts)) {
      const value = field(artifact);
      if (owners.has(value)) problems.push(`src/artifacts/${artifact.key}: ${label} "${value}" is also used by ${owners.get(value)}`);
      else owners.set(value, artifact.key);
    }
  };
  seen(artifact => artifact.target.name, "image target name");
  seen(artifact => artifact.catalogId, "catalogId");
  if (Object.keys(artifacts).length > MAX_IMAGE_TARGETS) problems.push(`src/artifacts: ${Object.keys(artifacts).length} artifacts exceed the engine's ${MAX_IMAGE_TARGETS} image targets`);
  return artifacts;
}

function load() {
  const problems: Problems = [];
  const regions = loadRegions(problems);
  const characters = loadCharacters(problems);
  const artifacts = loadArtifacts(characters, regions, problems);
  // Fail loudly: partial content would silently hide artifacts or break scanning.
  if (problems.length) throw new Error(`Museum content has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  return {regions, characters, artifacts};
}

const content = load();
export const REGIONS: Readonly<Record<string, Region>> = content.regions;
export const CHARACTERS: Readonly<Record<CharacterKey, Character>> = content.characters;
export const ARTIFACTS: Readonly<Record<ArtifactKey, Artifact>> = content.artifacts;
export const characterKeys: readonly CharacterKey[] = Object.keys(content.characters);
export const artifactKeys: readonly ArtifactKey[] = Object.keys(content.artifacts);
export const isArtifact = (value: unknown): value is ArtifactKey => typeof value === "string" && Object.prototype.hasOwnProperty.call(content.artifacts, value);
export const isCharacter = (value: unknown): value is CharacterKey => typeof value === "string" && Object.prototype.hasOwnProperty.call(content.characters, value);
export const collectionFor = (character: CharacterKey): ArtifactKey[] => artifactKeys.filter(key => content.artifacts[key].character === character);
export const imageTargetData: ImageTargetData[] = artifactKeys.map(key => content.artifacts[key].target);

// ---- AR scene objects -------------------------------------------------------------------
// Each artifact becomes an image-target entity with its model as a child, in the exported
// scene's format. The engine sets the target entity's pose from tracking, so only the model's
// local transform (artifact.json "ar") matters.

// Deterministic UUID so hot reloads update the same entities.
function stableId(seed: string) {
  let hex = "";
  for (let round = 0; round < 4; round++) {
    let hash = 0x811c9dc5 ^ round;
    for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 0x01000193);
    hex += (hash >>> 0).toString(16).padStart(8, "0");
  }
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

// XYZ Euler angles in degrees to an [x, y, z, w] quaternion.
export function quaternionFromDegrees([x, y, z]: [number, number, number]): [number, number, number, number] {
  const r = Math.PI / 360;
  const [c1, c2, c3] = [Math.cos(x * r), Math.cos(y * r), Math.cos(z * r)];
  const [s1, s2, s3] = [Math.sin(x * r), Math.sin(y * r), Math.sin(z * r)];
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
}

export function arSceneObjects(spaceId: string): Record<string, unknown> {
  const objects: Record<string, unknown> = {};
  artifactKeys.forEach((key, index) => {
    const artifact = content.artifacts[key];
    const targetId = stableId(`artifact-target:${key}`), modelId = stableId(`artifact-model:${key}`), hookId = stableId(`artifact-hook:${key}`);
    objects[targetId] = {
      id: targetId, name: `${key} Image Target`, parentId: spaceId, order: 1000 + index,
      position: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1],
      components: {}, geometry: null, material: null, imageTarget: {name: artifact.target.name},
    };
    const {position, rotation, scale} = artifact.ar;
    objects[modelId] = {
      id: modelId, name: `${key} Model`, parentId: targetId, order: 0,
      position, rotation: quaternionFromDegrees(rotation), scale: [scale, scale, scale],
      components: {[hookId]: {id: hookId, name: "ArtifactTapHook", parameters: {artifact: key}}},
      geometry: null, material: null,
      gltfModel: {src: {type: "asset", asset: artifact.model}, animationClip: "", loop: true},
    };
  });
  return objects;
}
