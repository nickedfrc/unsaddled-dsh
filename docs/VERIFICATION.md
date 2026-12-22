# Verification for v0.1.0

Verification date: 2026-12-22. Upstream runtime: DSH 0.2.1-rc.5.

## Core and local service

Twenty-six automated tests pass on the development Apple Silicon Mac. They cover all 128 optional-module combinations, literal persona text, invalid configuration, five custom skill slots, current-model wire protocols, brand-slot registration, CLI help, actual DSH attachment normalization, malformed image rejection, bundled ripgrep and a real pseudo-terminal command. The Windows terminal check runs in an isolated child to avoid retaining native terminal handles in the test runner.

The service integration check validates authenticated startup, browser boot assets and brand loading, module changes and engine restarts, restoring defaults, rejection of foreign-origin state changes and clean shutdown. No model request is sent. Bundled Node and standard-library Python run independently of the original DeepSeek Harness installation.

## Desktop application

The release uses a bundled Electron window. The smoke check launches the packaged application, checks both the native window title and rendered page title, requires visible Unsaddled DSH branding, captures the renderer and runs service integration before checking a clean exit. Renderer Node integration is disabled, context isolation is enabled and the sandbox preference remains enabled.

The first macOS desktop run passed on a macOS 15 ARM runner, including the rendered window and local service lifecycle. The screenshot was inspected and used to correct additional upstream product labels. The final platform build results are recorded in the GitHub Actions run linked from the release.

The development execution environment cannot register a local AppKit application. Direct Electron startup aborts inside macOS HIServices `_RegisterApplication`, before the application JavaScript runs. LaunchServices reports error -10827 even though the executable exists and the installed bundle passes strict deep codesign verification. This prevents an additional local GUI verification from this environment. It does not establish how a manual Finder launch behaves.

Linux uses an installable Debian package to set the Chromium sandbox helper to root ownership and mode 4755. Production startup does not add `--no-sandbox`. Its automated desktop check launches the installed package under Xvfb. The portable archive requires a compatible sandbox setup on the receiving distribution.

## Icon and notices

The icon master is a native 1254 × 1254 generated PNG. The macOS icon uses a 1024-pixel canvas with rounded corners and consistent padding, and dedicated Retina ICNS representations. The in-app mark uses a 256-pixel PNG. The padded preview was visually inspected. Electron, Chromium, DSH, Node, pnpm, CPython, npm-package and font notices are included in the application payload.

## Limits and reproduction

No paid provider request or provider sign-in was performed. Model protocol checks use a local mock server. Desktop smoke checks cover initial rendering and service behavior, rather than all interactive tasks. The archives are not Apple-notarized or Windows Authenticode-signed.

Run `./bin/unsaddled test` for core checks. After building with `node scripts/build-desktop.cjs`, run `python3 scripts/desktop-check.py`. With a source service running, use `python3 tests/integration.py`. Set `UNSADDLED_HOME` to use an isolated data folder. Integration checks restart the chat service and restore its module settings. Run them with no active generation.

The final desktop check also clicks the actual composer Grill Me and custom-skill switches, checks the persisted configuration and generated prompt configuration, and reopens chat after service restarts. The local application settings page is isolated from the chat WebContentsView. Its image picker stays in the trusted settings page. The composer receives a separate narrow skill bridge; main-process handlers accept calls only from the current local chat main frame. The bridge exposes skill metadata, switches, depth, expansion and the Manage skills navigation, without generic filesystem or control-server access.

The guidance test runs the real DSH prompt registry. The default filter removes upstream prompt sections, preserves the owner persona, goal-tool policy and explicit plan policy, and leaves tool schemas and runtime contexts unchanged. Removing the filter restores the upstream guidance.

The skill-layout migration preserves edited skills, seeds the two built-ins only into empty initial slots, and records the previous settings before migration. Toolbar preferences store visibility, pinned skills, display order and the collapsed/expanded state independently of agent settings.

Each skill has Light/Medium/Heavy depth, independently persisted. The prompt-registry test verifies distinct instructions for all three depths. The desktop check selects Heavy for Grill Me, verifies the generated prompt, pins a skill and changes display order through the actual composer and settings controls.

The service integration check also applies five full-length 12,000-character Unicode skill instructions and checks the exact configuration roundtrip. The HTTP parser accepts up to 512 KiB and decodes streamed UTF-8 without splitting multibyte characters.

The desktop icon check imports the bundled artwork as a custom image, verifies 1024-pixel dimensions and transparent outer padding, reapplies the persisted choice, then returns to the default through the actual app settings button. It also checks that an invalid icon choice is rejected. This invokes the native icon APIs; taskbar rendering and caching remain desktop-environment dependent.

The composer plugin uses an explicit pinned input seat immediately after the permission selector. The build fails if the expected upstream layout is absent. The desktop test measures that Skills and Full access share a row and that Skills follows the permission button. Chat fills the native window without a separate top toolbar. Application settings are reached from Settings → General → Appearance & skills or File → App settings.

The optional terminal shortcut defaults off. The desktop check enables it from application settings, opens the real right-sidebar terminal, waits for xterm to mount and enters a harmless echo command. Core checks also execute a real PTY command independently. The terminal screenshot is retained for inspection.

Settings preservation is verified with a model-provider secret sentinel and a tagged custom entry in the profile regression test. The service integration test writes a real upstream General settings override, applies full-length skills, changes modules and restores managed defaults, then checks that the upstream settings and a pre-migration backup remain. Managed Unsaddled entries continue to follow the control panel.

## Continuous tasks and mail additions

The packaged macOS candidate passes 26 offline tests. Continuous controls are checked against the DSH Remote service conventions: explicit creation, valid round limits, current-revision pause/resume and surfaced stale-state failures. The existing DSH goal driver owns continuation; this change adds no separate agent loop. Task-status tests cover completion, blocking, agent errors, human questions, permission requests and delegation of agentless questions.

Mail tests cover opt-in reports, credential-free status, header validation, recipient changes, queued-report cancellation, disconnect during authentication, duplicate-event suppression and delivery failures. A real local TLS SMTP fixture authenticates and receives a synthetic message through bundled Python. An untrusted certificate fails; STARTTLS tests also require encryption before authentication. The automated fixtures contact no external recipient. The local backend integration verifies mailbox defaults and rejects foreign-origin mailbox changes.

The desktop smoke script now checks the Continuous objective dialog and the disconnected mail panel. Windows and Linux desktop checks passed for the SMTP and continuous-task controls; the installed macOS app was checked locally. External SMTP authentication and one self-addressed test message were verified separately without publishing account details. Reply controls use synthetic protocol fixtures and have not been verified with an external mailbox.

Feedback tests verify the message and slash-command actions, the host command reply, and the patched account-menu action. Every entry opens the same English GitHub form with only its template parameter. The account action no longer reads account or device metadata. Windows and Linux desktop checks passed for the continuous-task and mail additions; the macOS cloud job was canceled because no runner became available.


Reply controls are covered by synthetic self-mail tests for exact request binding, single-use decisions, sender/recipient checks, automatic-mail rejection, expiry, settings changes, mailbox UID reset and stale goal revisions. A real Cordis approval through the localhost control service proves that an email decision records `allowed-once` and closes the losing UI without changing its policy. The bundled Python transport is exercised against local TLS SMTP and IMAP servers, including certificate rejection before authentication. No real mailbox credentials are used in these fixtures.


Ordinary completed turns also trigger completion reports. Tests exclude aborted turns and intermediate continuous-goal rounds, and verify that a retained completed Goal does not suppress later ordinary completion. Summary reports are separately opt-in and tested through Cordis, localhost HTTP and the SMTP mock: task overview, current stage and a visible-reply excerpt are included, while reasoning blocks, tool arguments and attachments are excluded.
