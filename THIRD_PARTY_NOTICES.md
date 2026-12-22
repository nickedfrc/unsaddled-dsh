# Third-party notices

## DeepSeek Harness

Unsaddled DSH incorporates a pinned DeepSeek Harness 0.2.1-rc.5 package tree, copyright (c) 2026 DeepSeek, under the MIT License.

Upstream project — https://github.com/deepseek-ai/deepseek-harness

The original MIT terms are preserved in [docs/DSH-LICENSE.txt](docs/DSH-LICENSE.txt). The browser brand registration and generated agent preset use the upstream plugin interfaces. Runtime changes are applied by the published preparation scripts. The image attachment adapter selects the native macOS image pipeline and uses PNG for alpha-preserving normalization.

The bundled DSH browser surface retains its upstream assets and notices. The Unsaddled DSH application icon, sidebar mark and conversation mark use project-specific whale artwork. The project has no affiliation with or endorsement from DeepSeek. DeepSeek and DeepSeek Harness are names of their respective owners.

## Bundled components

The standalone release includes Node.js, pnpm, standard-library CPython and the DSH JavaScript packages. Each component retains its license files. The app payload contains `vendor/LICENSES/npm-packages.json`, `vendor/LICENSES/npm-notices.txt`, Python license notices and font notices. Node.js's combined third-party license file is retained under `vendor/support/primary-runtime/dependencies/node/LICENSE`. CPython's license is retained under its standard library directory. pnpm's own package and dependency notices remain in its distribution.

[docs/npm-packages.json](docs/npm-packages.json) records versions, declared licenses and notice provenance. For packages that omit a standalone license file, the corresponding upstream repository notice is included where available. A small number declare MIT only in their package metadata. Their original package files and inline notices are retained, and a package notice records that declaration, the declared author and the standard MIT terms.

The optional LibreOffice engine, Sharp/libvips and local SenseVoice engine are excluded from this release. Native image processing uses system ImageIO and CoreGraphics frameworks supplied by macOS. Original DSH app executables are not redistributed. The desktop shell bundles the official Electron 45.8.2 distribution. Electron MIT and Chromium third-party notices are retained in the distribution and copied into its license directory. Relevant upstream source links are included with those notices.

## Fonts

Montserrat is distributed under the SIL Open Font License 1.1. KaTeX's software and font-production notices, including its font license, are retained with the bundled font notices. The fonts are used without modification. Their names are not used as the application name or to endorse this project.

## Generated icon

The application icon and retained horse alternative were generated with OpenAI image generation. The project permits reuse alongside the software and makes no claim of exclusive copyright in AI-generated artwork. [docs/ICON.md](docs/ICON.md) records the final prompt. A native packaging step adds rounded corners and consistent padding to the legacy ICNS representations.


The pinned DSH approval service is modified during packaging so that settling one approval closes its other pending presentations. Its license and original notices remain included with the runtime. The optional SMTP/IMAP integration uses the bundled Python standard library.
