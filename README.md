# Unsaddled DSH

An English desktop agent workspace with a concise persona, independent data and optional policy modules. It includes a pinned DeepSeek Harness runtime, Electron, Node.js, pnpm and standard-library Python.

## Download

| Platform | Download |
| --- | --- |
| macOS, Apple Silicon | [macOS ZIP](https://github.com/nickedfrc/unsaddled-dsh/releases/latest/download/Unsaddled-DSH-v0.1.0-macOS-arm64.zip) |
| Windows, x64 | [Windows ZIP](https://github.com/nickedfrc/unsaddled-dsh/releases/latest/download/Unsaddled-DSH-v0.1.0-Windows-x64.zip) |
| Ubuntu/Debian Linux, x64 | [Linux DEB](https://github.com/nickedfrc/unsaddled-dsh/releases/latest/download/Unsaddled-DSH-v0.1.0-Linux-x64.deb) · [Portable tar.gz](https://github.com/nickedfrc/unsaddled-dsh/releases/latest/download/Unsaddled-DSH-v0.1.0-Linux-x64.tar.gz) |

[All releases and checksums](https://github.com/nickedfrc/unsaddled-dsh/releases)

<img src="assets/icon-preview.png" width="256" alt="Unsaddled DSH icon">

## Install

- **macOS** — unzip the archive, move **Unsaddled DSH.app** into Applications and open it. The build targets Apple Silicon and macOS 14 or later.
- **Windows** — extract the entire folder and open **UnsaddledDSH.exe**. Keep all accompanying application files next to the executable. The build targets x64 Windows.
- **Ubuntu/Debian Linux** — download the DEB and run `sudo apt install ./Unsaddled-DSH-v0.1.0-Linux-x64.deb`, then open **Unsaddled DSH** from the application menu. The installer sets up Chromium’s sandbox helper. The portable tar.gz is available for other glibc desktop distributions, but needs a working Chromium sandbox configuration. The automated installation target is Ubuntu 24.04 x64.

The application opens chat inside its own desktop window. Configure a model provider through **Settings**. Click **Skills** beside **Full access** in the message composer to reveal the skill switches. The first two defaults are **Skill Builder** and **Grill Me**; three more slots are empty. All five can be edited or replaced. Choose **Manage skills** to paste instructions or import a `SKILL.md` file. **Settings → General → Appearance & skills → Customize** opens application settings, where you can pin skills beside the composer button, reorder them, or hide the Skills button. The skill row starts collapsed and your toolbar preferences persist. In **App settings → Dock / taskbar icon**, switch between the orange whale, a Christmas whale with a Santa hat, and an imported PNG/JPEG. The selection applies immediately and persists on this device. Use **File → Control panel** for other modules and workspace settings, and **Chat** to return. The optional **Show terminal shortcut** setting adds a **Terminal** button beside Skills. It opens or hides the right sidebar terminal, reusing the current session’s terminal when possible. No shell starts until you open one. Collapsing preserves it; closing its tab ends it. Terminal commands run with your system-user permissions. Closing or quitting the desktop application stops its owned services. Account authorization links and other external links may open your system browser.

You do not need to install DSH, Node.js, pnpm or Python separately. Model inference uses your configured provider's API. Model weights are not bundled. The Electron desktop runtime is bundled. A graphical desktop session is required on Linux.

The macOS build has a local ad-hoc signature and has not been Apple-notarized. The Windows application has no Authenticode signature. macOS or Windows may require an explicit decision before opening a downloaded build. Check the accompanying archive checksum and source if needed.

## Optional modules

| Module | Default | Effect |
| --- | --- | --- |
| DSH default guidance | Off | Suppresses upstream system-prompt guidance and Harness identity. Keeps your persona, enabled skills, explicit plan guidance, tool schemas and runtime facts. |
| Permission boundaries | Off | Off selects DSH Full access with tool approvals disabled. On selects workspace-write with approval requests. |
| Plan mode | Off | Loads the DSH planning workflow and approval tools. |
| Repeated tool reminders | Off | Adds reminders for repeated identical tool calls. |
| Workspace instructions | On | Reads AGENTS.md and CLAUDE.md from the workspace. |
| Harness development context | Off | Includes DSH development guidance in model context. |
| Session telemetry | Off | Enables the upstream feedback-only session exporter. |

Change these in the control panel and click **Apply & restart**. This stops the chat server and active generation. Open a new chat session afterward to use the updated preset and default permissions. Existing sessions retain their recorded state. Their permission selector can change permissions within that session.

The filesystem, shell, MCP, skills, web, compaction and delegation capabilities remain available. Tool parameter schemas and descriptions remain available when DSH system-prompt guidance is off. Provider-side behavior and policies remain controlled by your selected provider. Product analytics stays disabled.

## Custom skills

Five instruction-based skill slots are available. Slot 1 starts as Skill Builder, which helps draft reusable SKILL.md instructions; slot 2 starts as Grill Me, which pressure-tests a plan. Slots 3–5 start empty. All skills are off by default, and every slot is editable. Each has a name, up to 12,000 characters of instructions, an independent switch and a Light / Medium / Heavy depth selector. Medium is the default. Depth controls how briefly or thoroughly the skill works; it does not change the selected model or its API reasoning settings. Empty slots stay disabled until you add instructions. Importing `SKILL.md` imports its text; it does not install additional scripts or resource folders. Upstream model-provider and General settings are preserved across skill and module restarts. A backup of the existing profile is saved before the first settings-preserving rewrite. Skill text stays in your application data folder and is added to the model prompt only while its switch is enabled.

Switches restart the local chat service and stop active generation. Start a new chat afterward to use the updated instructions. Existing conversations can retain earlier instructions, so start a new chat for a clean switch. The skill popup displays this behavior beside the switches.

## Current model interfaces

Reviewed model descriptors include GPT-6.3 Astra, Claude Fable 5.2, Claude Opus/Sonnet 5.6, and Gemini Carbon/Neon. The DeepSeek `deepseek-flash` alias uses the provider's current Flash model. Configure credentials in **Settings → Models**. Availability depends on the provider and your account.

Local protocol tests exercise the real DSH adapter against a mock HTTP server for text streaming, tool calls and provider errors. They do not establish real-account access or paid-generation behavior. See [docs/MODEL-COMPATIBILITY.md](docs/MODEL-COMPATIBILITY.md) for dated sources, tested routes and limits.

## Independent runtime and data

The app carries a fixed DSH **0.2.1-rc.5** runtime with Node **24.21.0** and pnpm **11.28.5**. Bundled Python versions are recorded in each archive’s `vendor/runtime-lock.json`. Installing or updating the original DSH application does not replace this runtime. Unsaddled DSH has no automatic runtime updater. Security fixes and compatibility improvements can still require a new release.

Data is stored in `~/Library/Application Support/Unsaddled DSH` on macOS, `%APPDATA%\Unsaddled DSH` on Windows, and the XDG configuration directory’s `Unsaddled DSH` folder on Linux (normally `~/.config/Unsaddled DSH`). Existing DSH credentials and conversations are not imported. The default workspace is inside that data folder. Choose another existing directory in the control panel if needed.

The control panel and chat bind to `127.0.0.1`, on ports 3181 and 3180 by default. Authentication tokens are generated locally. Do not share authenticated URLs or commit data folders.

## Scope of v0.1.0

- The release uses macOS ImageIO for image inspection, resizing and normalization. Transparent images normalize to PNG and opaque images to JPEG. It excludes Sharp/libvips.
- The optional LibreOffice preview engine and local SenseVoice speech-transcription engine are excluded. PDF and normal file previews remain available. Python document libraries can be installed for a task when needed.
- Bundled Python contains its standard library. Optional scientific and document packages are not preinstalled.
- The release targets Apple Silicon macOS and x64 Windows/Linux. Other architectures are not included.
- Windows/Linux use the portable Jimp image backend for PNG, JPEG and GIF. WebP input is currently available in the macOS backend only. Desktop checks verify rendering and local service behavior. Provider sign-in, paid generation and platform-specific interactive workflows are not covered by those checks.
- No paid provider request was made during testing. Configure your provider to use model generation.

## Build from source

Building the macOS app requires Apple Command Line Tools, Node/npm, Python 3 and a local DSH 0.2.1-rc.5 installation as the source for the pinned runtime. These are build requirements. End users receive the prepared runtime in the app.

~~~sh
./scripts/prepare-standalone.sh
./bin/unsaddled test
npm ci --ignore-scripts
node scripts/build-desktop.cjs
python3 scripts/desktop-check.py
python3 scripts/package-desktop.py
~~~

The preparation script extracts the DSH package tree, excludes optional engines, copies Node/pnpm/standard-library Python, collects license notices and installs the native image backend. It also creates the rounded, padded legacy macOS icon. The Electron app build targets the current platform and architecture. The macOS build uses an ad-hoc signature.

`vendor/` and application data are excluded from Git. [docs/runtime-lock.json](docs/runtime-lock.json) records the pinned components. [docs/npm-packages.json](docs/npm-packages.json) and [docs/npm-notices.txt](docs/npm-notices.txt) document the bundled JavaScript package notices.

The Windows/Linux workflow prepares platform-native Node modules and Python on the corresponding runner, then tests and packages the desktop application. The core archive attached to the release is its pinned build input.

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

The desktop shell uses Electron **45.8.2** with renderer Node integration disabled, context isolation enabled and sandboxed renderer preferences. Its packaged notices include Electron and Chromium license documents. Provider-specific onboarding is skipped by default. Configure your preferred provider through the model settings.
