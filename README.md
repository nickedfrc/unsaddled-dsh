# Unsaddled DSH

An English macOS agent workspace with a concise persona, independent data and optional policy modules. It includes a pinned DeepSeek Harness runtime, Node.js, pnpm and standard-library Python.

[**Download for Apple Silicon Macs**](https://github.com/nickedfrc/unsaddled-dsh/releases/latest/download/Unsaddled-DSH-v0.1.0-macOS-arm64.zip) · [Releases](https://github.com/nickedfrc/unsaddled-dsh/releases)

![Unsaddled DSH icon](assets/icon-preview.png)

## Install

1. Download and unzip the macOS archive.
2. Move **Unsaddled DSH.app** into your Applications folder.
3. Open the app and choose **Open control panel**.
4. Click **Open chat** and configure a model provider through **Settings**.

The v0.1.0 binary supports **Apple Silicon, macOS 14 or later**. You do not need to install DSH, Node.js, pnpm or Python separately. Model inference uses your configured provider's API. Model weights are not bundled.

The app has a local ad-hoc signature and has not been Apple-notarized. macOS may require approval through **System Settings → Privacy & Security** after the first attempt to open a downloaded copy. The checksum file alongside the release lets you verify the archive.

A native Swift window manages local services. The control panel and chat run in your default browser. Keep the app open while you work, then quit it to stop its owned services.

## Optional modules

| Module | Default | Effect |
| --- | --- | --- |
| Grill Me | Off | Interviews you about a plan, one key question at a time, then produces a decision brief. |
| Permission boundaries | Off | Off selects DSH Full access with tool approvals disabled. On selects workspace-write with approval requests. |
| Plan mode | Off | Loads the DSH planning workflow and approval tools. |
| Repeated tool reminders | Off | Adds reminders for repeated identical tool calls. |
| Workspace instructions | On | Reads AGENTS.md and CLAUDE.md from the workspace. |
| Harness development context | Off | Includes DSH development guidance in model context. |
| Session telemetry | Off | Enables the upstream feedback-only session exporter. |

Change these in the control panel and click **Apply & restart**. This stops the chat server and active generation. Open a new chat session afterward to use the updated preset and default permissions. Existing sessions retain their recorded state. Their permission selector can change permissions within that session.

The filesystem, shell, MCP, skills, web, compaction and delegation capabilities remain available. Tool schemas and operational instructions are supplied by their plugins. Provider-side behavior and policies remain controlled by your selected provider. Product analytics stays disabled.

## Independent runtime and data

The app carries a fixed DSH **0.2.1-rc.5** runtime with Node **24.21.0**, Python **3.12.14** and pnpm **11.28.5**. Installing or updating the original DSH application does not replace this runtime. Unsaddled DSH has no automatic runtime updater. Security fixes and compatibility improvements can still require a new release.

Data is stored in `~/Library/Application Support/Unsaddled DSH`. Existing DSH credentials and conversations are not imported. The default workspace is inside that data folder. Choose another existing directory in the control panel if needed.

The control panel and chat bind to `127.0.0.1`, on ports 3181 and 3180 by default. Authentication tokens are generated locally. Do not share authenticated URLs or commit data folders.

## Scope of v0.1.0

- The release uses macOS ImageIO for image inspection, resizing and normalization. Transparent images normalize to PNG and opaque images to JPEG. It excludes Sharp/libvips.
- The optional LibreOffice preview engine and local SenseVoice speech-transcription engine are excluded. PDF and normal file previews remain available. Python document libraries can be installed for a task when needed.
- Bundled Python contains its standard library. Optional scientific and document packages are not preinstalled.
- The binary release supports Apple Silicon. Intel and other platforms have not been validated.
- No paid provider request was made during testing. Configure your provider to use model generation.

## Build from source

Building requires Apple Command Line Tools, Python 3 and a local DSH 0.2.1-rc.5 installation as the source for the pinned runtime. These are build requirements. End users receive the prepared runtime in the app.

~~~sh
./scripts/prepare-standalone.sh
./bin/unsaddled test
./scripts/build-app.sh
./scripts/package-app.sh
~~~

The preparation script extracts the DSH package tree, excludes optional engines, copies Node/pnpm/standard-library Python, collects license notices and installs the native image backend. It also creates the rounded, padded legacy macOS icon. The app build targets the current Mac's architecture and applies an ad-hoc signature.

`vendor/` and application data are excluded from Git. [docs/runtime-lock.json](docs/runtime-lock.json) records the pinned components. [docs/npm-packages.json](docs/npm-packages.json) and [docs/npm-notices.txt](docs/npm-notices.txt) document the bundled JavaScript package notices.

## Development commands

~~~sh
./bin/unsaddled help
./bin/unsaddled config
./bin/unsaddled dump
./bin/unsaddled test
./bin/unsaddled --no-open
~~~

The source launcher uses `./data`. Override it with `UNSADDLED_HOME`. Review `engine.log` in that folder for startup failures. Edit `unsaddled.json` while the launcher is stopped to change the control port. The control panel provides module, persona, workspace and chat-port settings.

With the source launcher running, `python3 tests/integration.py` validates authenticated startup and module restarts. Set `UNSADDLED_HOME` when testing another data folder. Run it while no generation is active. See [docs/VERIFICATION.md](docs/VERIFICATION.md) for the full validation record and limits.

## License and attribution

The Unsaddled DSH application code is released under the MIT License, copyright (c) 2026 nickedfrc. DeepSeek Harness is copyright (c) 2026 DeepSeek and its MIT notice is retained. Third-party components keep their respective licenses. See [LICENSE](LICENSE), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and the bundled `vendor/LICENSES` directory.

Unsaddled DSH is an independent project with no DeepSeek affiliation or endorsement. Its application icon was generated for this project. The prompt and packaging details are recorded in [docs/ICON.md](docs/ICON.md).
