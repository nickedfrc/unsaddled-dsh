# Context and guidance

These are the pinned DSH 0.2.1-rc.5 defaults inspected on 2026-12-22.

## Prompt guidance

**DSH default guidance** is off by default. The minimal-guidance plugin filters the system-prompt assembly after upstream plugins contribute their sections. It keeps the owner persona prefix/suffix and explicitly enabled plan-mode policy. Grill Me is part of the owner persona. Enabled custom skills use a separate literal prompt section, so template-like text in imported instructions is preserved. Turning the guidance switch on restores the active upstream plugins’ sections, including tool behavior guidance and Harness identity.

Tool descriptions and parameter schemas still accompany model calls. Runtime facts remain. Workspace instruction files remain controlled by their own switch and are projected into conversation messages. Repeat reminders, planning and harness-development context keep their separate module switches. The filter changes injected prose; it does not disable filesystem event checks, tool argument validation, operating-system permissions or provider-side behavior.

## Context pressure

The model descriptor supplies context capacity C. Output reservation R and a 65,536-token headroom also matter. The automatic compactor normally triggers at `floor(min(0.8 × C, C − R − 65,536))` estimated tokens. Its recent verbatim retention target defaults to 16% of the remaining message budget, with earlier material summarized. Invalid capacity/headroom settings can disable a pressure target with a warning rather than create extra model capacity.

The spill policy permits approximately 12,500 tokens of one tool result inline. Larger output is retained externally with recovery information. The tool-result pruner uses an 8,192-character threshold, a 4,096-character head and a 1,024-character tail during compaction. Skills, system text, history, schemas and tool results all consume context. Compaction summaries can lose details and add model usage.

## Execution contracts

The agent loop defaults to 10 simultaneous tool calls. This is a concurrency limit, not a total call count. The standard web search timeout is 60 seconds; other tool/provider timeouts have their own settings. Read-before-edit and stale-file checks are a separate filesystem policy, and remain enabled. Permission boundaries and approval behavior are separate from prompt guidance. Unsaddled defaults to Full access and no tool approvals, with an optional workspace-boundary mode.

These runtime defaults are distinct from model context limits and service rate limits. The app does not claim unlimited context or removal of operating-system and provider constraints.
