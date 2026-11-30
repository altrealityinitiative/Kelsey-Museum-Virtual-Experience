# Adding an artifact

Each folder here is one artifact. The app finds it automatically: AR tracking, the tap-to-discover model, the Kelsey Dex entry, the character's collection, the quiz, and the tutorial's target list all come from the folder. No code or scene edits are needed.

```
src/artifacts/<Key>/
  artifact.json     content, AR placement, quiz
  model.glb         the 3D model (AR and the inline viewer)
  thumbnail.png     optional card image; otherwise the target's *_thumbnail image is used
  target/           image-target files from the 8th Wall CLI
```

`<Key>` is the artifact's permanent id (for example `Jackal`). Visitors' saved discoveries use it, so don't rename a folder after release.

## 1. Image target

Run the 8th Wall image-target CLI from the project root, then answer its prompts:

```sh
npx @8thwall/image-target-cli@latest
```

- **Image:** a photo or print of the artifact that visitors will point the camera at. The engine prefers portrait images.
- **Type:** flat for posters and labels; cylinder or cone for curved surfaces.
- **Output folder:** `src/artifacts/<Key>/target`
- **Name:** something unique, for example `<Key>_target`.

The CLI writes a metadata `.json` plus several images. Keep them all in `target/` and don't edit them. The app reads the one `.json` and serves the image it names. The engine tracks at most 32 targets.

## 2. Model

Copy the GLB in as `model.glb`. Keep it reasonably small (a few MB), because visitors download it on their phones.

## 3. artifact.json

| Field | Required | Shown as |
|---|---|---|
| `catalogId` | yes | Catalog number on cards and the detail page, such as `"ARF-156"` |
| `name` | yes | Title |
| `character` | yes | Owning character's folder name in `src/characters/`. Adds the artifact to that collection. |
| `material`, `era`, `region` | yes | Detail properties and Kelsey Dex filters. `region` must be listed in `src/content/regions.json`, which gives the origin map. |
| `description` | yes | Main description. The Listen button reads it aloud. |
| `didYouKnow` | yes | "Did You Know?" card |
| `history` | yes | "Historical Context" card |
| `connection` | no | Story text: why this object matters to its character. Shown below the description. |
| `ar.position` | yes | `[x, y, z]` model offset from the tracked image's center, in the image's units. Existing artifacts use values under 0.5. |
| `ar.rotation` | yes | `[x, y, z]` degrees, applied in X, Y, Z order |
| `ar.scale` | yes | Uniform model scale |
| `viewer.orbit`, `viewer.orientation` | no | Inline viewer's starting camera and model orientation, in `<model-viewer>` syntax. Default `"0deg 75deg 105%"` and `"0deg 0deg 0deg"`. |
| `quiz` | yes | List of `{ "prompt", "choices": [...], "answer": <index from 0>, "explanation" }` |

Copy an existing `artifact.json` to start. AR placement takes trial and error on a device: adjust `ar`, reload, and scan again.

## 4. Check

Run `npm run serve`. If anything is missing or invalid, the page won't start, and the browser console lists every problem with its folder and field. Then scan the target on a phone to check the model's placement, and tap it to unlock the artifact.

## Characters

`src/characters/<key>/` holds `character.json` (`name`, `pronunciation`, `role`, `order`, `description`), `portrait.jpg`, and `comic.jpg`, the life-story comic. A character's collection is every artifact whose `character` names it. Finding the whole collection unlocks the comic.
