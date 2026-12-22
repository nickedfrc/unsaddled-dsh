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
| DSH default guidance | Off | Suppresses upstream system-prompt guidance and Harness identity. Keeps your persona, enabled skills, goal-tool policy, explicit plan guidance, tool schemas and runtime facts. |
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

## Continuous tasks and outgoing mail

Choose **Continuous** beside **Skills** in the composer, enter an objective and choose a limit of 1–256 automatic rounds (32 initially). Start explicitly. The existing DSH goal driver continues the same conversation until the model marks the goal complete, the goal is blocked, or the round limit is reached. Human questions and permission requests wait for your response. The goal strip and Continuous dialog let you pause or resume. An app restart preserves the goal but requires explicit resume. The app must remain running; closing it stops work. Automatic rounds use your selected provider and may incur charges. Goal-tool policy remains available with default DSH guidance disabled so completion and stopping retain their existing semantics.

Open **File → Outgoing mail** or **Settings → General → Outgoing mail → Open** to connect an SMTP account with an app password, then choose recipients. Mail works independently of continuous tasks; you can compose and send a message while continuous mode is off. TLS and STARTTLS both verify certificates. The panel composes outgoing mail; optional reply controls check new inbox messages. There is no inbox viewer or OAuth sign-in. Reports are off by default. Enable them to send a short message on completion, failure, or a request for attention; there are no periodic reports. Basic reports include status and round counts. Optional task and progress summaries include the objective or user request and a short visible-reply excerpt; see the reply/report section below. Reports omit model reasoning, tool arguments, raw error details and file attachments. Your SMTP provider handles delivery to your chosen recipients. Delivery failure appears in the mail settings and does not stop the agent; reports are not retried automatically.

The local app data folder stores SMTP credentials and recipient preferences in `mail.json`, without encryption. macOS/Linux restrict the file permissions; Windows uses the account's data-folder permissions. **Disconnect & delete saved account** removes that file, disables reports and cancels queued delivery. Changing recipients invalidates queued reports. An email already accepted by the SMTP provider cannot be recalled. Credentials are not added to model prompts or returned by the mailbox status API. No real recipient or account credentials are included in this repository.

## Current model interfaces

Reviewed model descriptors include GPT-6.3 Astra, Claude Fable 5.2, Claude Opus/Sonnet 5.6, and Gemini Carbon/Neon. The DeepSeek `deepseek-flash` alias uses the provider's current Flash model. The old hardcoded `1017` UI label is disabled so the selector displays the catalog name. Configure credentials in **Settings → Models**. Availability depends on the provider and your account.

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

## Feedback

The account-menu **Feedback** action, `/feedback` and assistant-message Feedback buttons open the [English GitHub issue form](https://github.com/nickedfrc/unsaddled-dsh/issues/new?template=feedback.yml). Review and submit the issue yourself. The link includes no account ID, device details, email address, chat text or diagnostics. GitHub issues are public; share only details you choose to publish. Feedback is directed to this independent project.

## License and attribution

The Unsaddled DSH application code is released under the MIT License, copyright (c) 2026 nickedfrc. DeepSeek Harness is copyright (c) 2026 DeepSeek and its MIT notice is retained. Third-party components keep their respective licenses. See [LICENSE](LICENSE), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and the bundled `vendor/LICENSES` directory.

Unsaddled DSH is an independent project with no DeepSeek affiliation or endorsement. Its application icon was generated for this project. The prompt and packaging details are recorded in [docs/ICON.md](docs/ICON.md).

The desktop shell uses Electron **45.8.2** with renderer Node integration disabled, context isolation enabled and sandboxed renderer preferences. Its packaged notices include Electron and Chromium license documents. Provider-specific onboarding is skipped by default. Configure your preferred provider through the model settings.


### Reply to task reports

In **File → Outgoing mail**, save your connected address as the only report recipient and enable reports. Expand **Reply controls (optional)**, enter your provider's IMAP host and TLS port (usually 993), then enable **Allow single-use email replies** and save. Reply controls are off by default and reuse your saved app password. For QQ Mail the IMAP host is `imap.qq.com`; use a provider app password.

Reply to the notification itself with `CONTINUE` / `继续` as the first non-empty line to approve its single pending action once, or resume its exact paused goal revision within the existing round limit. `CANCEL` / `取消` stops that task and disarms its active goal. Free-form questions still require an answer in DSH. This does not enable unattended approval or change access policies.

The app must remain open. New inbox messages are checked about every 30 seconds while an offer is pending, without marking messages read, moving them or deleting them. Each offer expires after 30 minutes and is invalid after an app decision, mail settings change, disconnect or restart. A paused-goal offer also expires when that goal revision changes. Only a reply claiming the connected sender address with that exact unpredictable, single-use message reference is accepted; the reference is a bearer permission, so do not forward control emails or expose mailbox access. Unrelated email is never sent to the model or retained by the app.

Ordinary status reports contain status and round counts. Enable **Include task and progress summaries** to include the objective or user request, the current stage, and a brief excerpt of the latest visible assistant reply. This can contain private task information and is off by default. Completed ordinary turns, errors, approvals and questions also report with continuous mode off. Intermediate continuous-task rounds do not send completion mail. Reply-enabled approval emails also contain the tool name and reason, which can include private task details. They omit model reasoning, tool arguments and attachments. Summary reports can contain an excerpt of visible conversation text. Both outgoing delivery and incoming checks use verified TLS through your chosen provider. Delivery or inbox errors appear in mail settings; use the app if a control email does not work. Suspended or closed computers cannot process replies. No reply acknowledgement email is sent automatically.
