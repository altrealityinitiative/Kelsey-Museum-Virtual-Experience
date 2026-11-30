// Shapes of museum content. Records are authored as JSON under src/artifacts/<key>/ and
// src/characters/<key>/ and checked by registry.ts; see README "Adding an artifact".

/** Folder name under src/artifacts/. Also the id stored in saved visitor progress. */
export type ArtifactKey = string;
/** Folder name under src/characters/. */
export type CharacterKey = string;

export interface QuizQuestion {
  prompt: string;
  choices: string[];
  /** Zero-based index into choices. */
  answer: number;
  explanation: string;
}

/** Model placement relative to the tracked image (the engine sets the image's own pose). */
export interface ArPlacement {
  position: [number, number, number];
  /** Euler angles in degrees, applied in X, Y, Z order. */
  rotation: [number, number, number];
  scale: number;
}

/** What authors write in artifact.json. */
export interface ArtifactFile {
  catalogId: string;
  name: string;
  character: CharacterKey;
  material: string;
  era: string;
  /** Must be a key of src/content/regions.json. */
  region: string;
  description: string;
  didYouKnow: string;
  history: string;
  /** Optional: why this object matters to its character. */
  connection?: string;
  ar: ArPlacement;
  viewer?: {orbit?: string; orientation?: string};
  quiz: QuizQuestion[];
}

/** Image-target metadata produced by the 8th Wall image-target CLI (or Studio export). */
export interface ImageTargetData {
  name: string;
  imagePath: string;
  type: string;
  properties: Record<string, unknown>;
  [field: string]: unknown;
}

export interface Artifact extends Omit<ArtifactFile, "viewer"> {
  key: ArtifactKey;
  viewer: {orbit: string; orientation: string};
  /** Served URLs. */
  model: string;
  thumbnail: string;
  /** imagePath rewritten to the served URL. */
  target: ImageTargetData;
}

/** What authors write in character.json. */
export interface CharacterFile {
  name: string;
  pronunciation: string;
  role: string;
  /** Display order on the character screen. */
  order: number;
  description: string;
}

export interface Character extends CharacterFile {
  key: CharacterKey;
  /** Served URLs. */
  portrait: string;
  comic: string;
}

export interface Region {
  name: string;
  map: string;
  mapAlt: string;
}
