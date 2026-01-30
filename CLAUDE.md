# Claude Code Instructions

## Response Format

When answering questions about the codebase:

- Use natural prose text, not always bulleted lists
- Only use lists when listing multiple distinct items makes sense
- Integrate citations naturally into sentences

## Citations

When referencing code, use inline citations in square brackets:

- Format: `[filename:line]` or `[path/to/file:line]`
- Example: "The main entry point is in [src/main/index.ts:15] where the app initializes."
- Do NOT wrap citations in parentheses, only square brackets
- Citations can appear mid-sentence, not just at the end

## Examples

Good:
"The streaming is handled in [src/main/services/claudeCode.ts:74] using spawn with stream-json format. The parsed messages are then sent to the renderer via IPC [src/main/services/claudeCode.ts:92]."

Bad:
"The streaming is handled here:
- ([src/main/services/claudeCode.ts:74])
- ([src/main/services/claudeCode.ts:92])"

## Language

Respond in the same language the user uses. If the user writes in Czech, respond in Czech.
