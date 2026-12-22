# Model interface verification

Checked on 2026-12-22. Runtime DSH 0.2.1-rc.5 with @earendil-works/pi-ai 1.1.0.

| Provider | Model IDs checked | Transport |
| --- | --- | --- |
| DeepSeek | `deepseek-flash` | OpenAI-compatible Chat Completions |
| OpenAI | `gpt-6.3-astra` | Responses API |
| Anthropic | `claude-fable-5-2`, `claude-opus-5-6`, `claude-sonnet-5-6` | Messages API |
| Google | `gemini-4-carbon`, `gemini-4-neon` | GenerateContent streaming |

The pinned catalog predated several model releases. A reviewed catalog supplement adds those descriptors during preparation. The Gemini adapter now recognizes Carbon/Neon as models using discrete thinking levels, avoiding the older thinking-budget request format. The UI exposes low/medium/high for these Gemini models. Provider account policies remain in effect.

## What was tested

`tests/model-compat.test.mjs` configures the actual DSH pi-ai adapter, resolves each model and sends three requests per route to an isolated localhost HTTP server: streamed text, streamed function/tool calls and an HTTP 400 provider error. Assertions inspect the selected model, request tools, successful Harness output, parsed tool arguments and failure propagation. Claude requests use adaptive thinking without sampling temperature or a legacy thinking budget. Gemini requests use a discrete MEDIUM thinking level.

These checks make no paid API request and use fake local credentials. The DeepSeek check covers its pi-ai Chat Completions route; the native DeepSeek Messages route remains the upstream implementation. No end-to-end provider account authentication, actual model generation, long-context compaction, complete replay history, hosted provider tools, audio/video, Gemini Interactions long decode or every reasoning level is claimed as verified. Invalid structured-output stop reasons remain errors rather than successful completions.

The catalog is a dated snapshot. Token costs are estimates for the recorded pricing and request tier, not a provider bill. Batch, premium processing, cache duration and future provider changes can differ.

## Official sources

- [DeepSeek update log](https://api-docs.deepseek.com/updates/) and [model details](https://api-docs.deepseek.com/quick_start/pricing/): the current Flash alias is `deepseek-flash`; the December 14 release retains the existing API.
- [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra): Responses support, model ID, context/output limits and reasoning levels.
- [Claude Fable 5.2](https://platform.claude.com/docs/en/models/fable-5-2/overview), [Opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/overview), [Sonnet 5.6](https://platform.claude.com/docs/en/models/sonnet-5-6/overview), and [Opus migration requirements](https://platform.claude.com/docs/en/models/opus-5-6/migration-guide): IDs, limits, pricing and adaptive-thinking requirements.
- [Gemini Carbon](https://aistudio.google.com/docs/models/gemini-4-carbon), [Carbon migration](https://aistudio.google.com/docs/whats-new-gemini-4-carbon), and [Gemini Neon](https://aistudio.google.com/docs/models/gemini-4-neon): IDs, limits, discrete thinking levels and pricing.
