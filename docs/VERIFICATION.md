# Verification for v0.1.0

Checked on the development Mac on 2026-12-22 against installed DSH 0.2.1-rc.5.

- All 128 optional-module combinations produce valid YAML and the expected permission, approval and preset configuration.
- Filesystem, shell, web, compaction and delegation tool declarations remain available.
- Platform-specific JavaScript expressions survive configuration generation.
- Quotes, newlines and YAML-like text in a custom persona remain literal text.
- Invalid workspace, port, persona and module configuration is rejected.
- The brand plugin registers its sidebar slots and the English page title.
- The composed DSH profile loads and the local chat service starts.
- The authenticated chat URL establishes its cookie and returns HTTP 200.
- Initial script and preload bundles, including the custom brand bundle, return HTTP 200.
- Changing modules restarts DSH and exposes the updated active configuration. Restoring defaults succeeds.
- Foreign-origin requests to change the control panel state are rejected.
- Reopening an already running source launcher reuses its control panel.
- The initial native launcher prototype compiles and its ad-hoc signature passes codesign verification.
- The installed app’s helper starts from its Application Support data folder and passes the integration checks.
- The final icon has no alpha channel and the ICNS container decodes successfully.

The integration checks send no model request. Model generation and provider interoperability have not been tested with an API key. Automated WebKit screenshot checks were attempted, but this execution sandbox denied WebKit and LaunchServices system access, so visual browser rendering remains unverified here.

Reproduce offline checks with `./bin/unsaddled test`. With the local launcher running, run `python3 tests/integration.py`. Set `UNSADDLED_HOME` to test a nondefault data folder. Integration checks restart the chat service and restore its original module settings afterward. Run them while no generation is in progress.

## Standalone runtime update

The renamed Unsaddled DSH release starts with `UNSADDLED_DSH_APP` pointing to a nonexistent path. Authenticated chat, module restarts and browser boot assets pass the same integration checks using the bundled Node runtime. Bundled Python starts and provides its standard library and TLS support. The native image tests exercise the actual DSH attachment-normalization path, preserving alpha with PNG, using JPEG for opaque images, resizing to policy limits and rejecting malformed or misdeclared input. The icon artwork remains opaque, while legacy ICNS padding and rounded corners use a real alpha mask. The neutral-background preview was visually inspected.

## Embedded desktop shell

The application is being moved to a bundled Electron window. The desktop smoke check verifies the native window title, rendered product branding, local service behavior and clean shutdown, and records a screenshot. The CLI backend remains available for development. Earlier standalone backend results do not by themselves establish desktop-renderer correctness.
