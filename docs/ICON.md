# Icon provenance

The selected icon is `assets/icon.png`. It was generated with the built-in OpenAI image generation tool on 2026-12-22. The final image uses a fully opaque peach background to avoid black rendering of transparent regions. The full-bleed source PNG is retained for modern icon workflows. For the macOS 14 legacy ICNS build, `native/PrepareIcon.swift` draws it in a centered 824-pixel rounded tile on a 1024-pixel canvas, with 100-pixel margins. The prepared master is resized with `sips` and packaged into ICNS by `scripts/build-icons.py`. `assets/icon-preview.png` shows the actual padded geometry on a neutral background.

The final generation used no input reference images. It followed the owner's requests for a light orange background, an orange whale, a curved humpback body and a flatter style. An earlier orange horse alternative is retained as `assets/icon-horse-orange.png`.

## Final generation prompt

Create a NEW clean, flat, minimalist macOS application icon. The ENTIRE square canvas including all four corners must be fully opaque, solid very light warm peach orange (#FFE7CF), bright and airy, absolutely no black background or transparency. Center one ORIGINAL curved HUMPBACK WHALE pictogram rendered in cheerful medium orange (#F28A35) with a small cream underside. Whale bends in a graceful compact C-shaped swimming arc to fit a square: broad head at upper-right, body curving down-left, tail curving upward at upper-left, a long pectoral flipper sweeping toward the lower-right. Clearly a humpback: broad head, long pectoral flippers, small low dorsal hump, broad fluked tail. Use only flat vector-like solid shapes, two orange tones and cream, crisp smooth edges. Tiny orange darker eye is acceptable. Very simple, friendly professional developer-tool icon, high readability at 32px. The whole whale fits comfortably within the square with balanced margins. No glossy surface, no metallic 3D material, no photographic skin texture, no gradients, no cast shadow, no black or near-black regions, no green or blue, no text, no letters, no orca eye patch, no existing logos, no bubbles, no additional animals. Final image must be a bright FLAT ORANGE curved humpback on a LIGHT ORANGE FULLY OPAQUE BACKGROUND. No mockup.

## High-density revision

The artwork was regenerated with the built-in image tool to remove texture and soften less at small sizes. The native generated file is 1254 × 1254 pixels. The exported ICNS now includes dedicated ic11/ic12/ic13/ic14 Retina representations as well as its 1024-pixel representation. In-app marks use a 256-pixel source, including the 64-point hero mark, to avoid 1× image enlargement on Retina displays.

The latest prompt requested the same orange curved humpback, fully opaque light-peach background, crisp solid-color vector-like edges and a high-resolution production master. The tool was asked for 2048 × 2048, but its native output size was 1254 × 1254. The file was kept at that native resolution.

## Optional application icon

The built-in **Christmas whale** adds a red-and-white Santa hat to the original orange humpback. `assets/icon-holiday.png` is a native 1254 × 1254 edit made with the built-in OpenAI image generation tool on 2026-12-22; `assets/icon-holiday-macos.png` is its rounded, padded 1024-pixel derivative. The original icon remains the default.

Open **Settings → General → Appearance & skills → Customize → Dock / taskbar icon** to import a PNG or JPEG, select the custom image or return to the orange whale. Imports are normalized into a 1024-pixel rounded, padded PNG. The source may have any aspect ratio; the full image fits inside the tile. The image and choice are stored only in this application's data directory, independently of toolbar visibility preferences. Importing a new image replaces the previous custom option. Canceling the file picker preserves the current choice.

On macOS the live Dock icon changes; on Windows/Linux the window/taskbar icon changes where supported by the desktop environment. The packaged Finder/executable icon and Linux launcher icon remain the original orange whale. Some desktop shells cache icons or group windows under the installed launcher.

Custom artwork is not uploaded or included in releases. The public application includes the original orange artwork and an import picker, rather than third-party mascot images. Source resolution still limits imported detail; enlarging a small input is not a high-resolution redraw.
