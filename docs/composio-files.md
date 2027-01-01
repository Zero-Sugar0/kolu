# Files and Composio attachments

Start here if a generated PDF, Word file, spreadsheet, sandbox file, or upload must be emailed or uploaded through a connected app.

## Where to start

| Area | Code |
| --- | --- |
| Stored files and handles | `lib/files/agent-files.ts`, `lib/files/handles.ts` |
| Document and sendFile tools | `lib/files/document-tools.ts`, `lib/ai/tools/pdf-document.ts`, `lib/ai/tools/office-document.ts`, `lib/ai/tools/send-file.ts` |
| Staging bridge | `lib/composio/stage-files.ts`, `lib/composio/file-schema.ts` |
| Composio execution | `lib/ai/tools/apps.ts` (`getAppsAgentTools`, `executeAppTool`) |
| Unattended tools | `lib/missions/native-tools.ts` |

## What this change built

Yed already stored agent files in private Vercel Blob and returned app links. Connected-app tools such as `GMAIL_SEND_EMAIL` need a Composio file object `{ name, mimetype, s3key }`. The old `stored-file:` / `stored-url:` swap produced base64 or a one-hour link, which those tools reject.

Every file Yed stores now also returns a stable owner-scoped handle, `file:<pathname>`, plus name, mimetype, size, and the existing link. No new table was added: the pathname already lives under the owner's folder.

## How it works

1. `createPdfDocument`, `createWordDocument`, `createSpreadsheet`, `sendFile`, and `sandboxFileLink` store the bytes and return `handle`.
2. The model passes that handle in the tool's attachment field.
3. Chat, mission, recipe, event, timer, autopilot, voice, and meeting app calls all go through `getAppsAgentTools` or `executeAppTool`.
4. After the approval decision, `stageComposioFiles` runs immediately before the Composio call. It walks `COMPOSIO_MULTI_EXECUTE_TOOL` `tools[].arguments` and direct `session.execute` inputs.
5. File fields come from the tool schema (`file_uploadable` / file type), with a fallback to `attachment`, `attachments`, `file`, and `file_to_upload`.
6. Handles, legacy `stored-file:` / `stored-url:` values, Yed app file links, and resolvable sandbox paths are read only when they belong to the owner.
7. Bytes are uploaded with `composio.files.upload({ file, toolSlug, toolkitSlug })`. The field is replaced with `{ name, mimetype, s3key }`. Uploads are cached per file, tool, and toolkit.
8. `withStoredFileRefs` skips Composio tools so the base64 swap cannot mangle a handle.
9. Approval cards and summaries keep the original handle and add the file name. Staging happens only when the action is allowed to run.
10. Gmail and Outlook attachments over about 18 MB raw, and Drive uploads over 5 MB, become a one-hour share link in the message body. The tool result includes `fileNote`.

Missions, recipes, and event runs now receive the document tools and `sendFile` through `nativeMissionTools`. Timers and autopilot receive the same document tools. Voice and meetings already used `getAppsAgentTools`, so the bridge applies to their app calls. Approvals are unchanged.

## Manual live check

This environment had no `COMPOSIO_API_KEY` or connected test account, so no live draft was created.

When those are available:

1. Create a PDF with `createPdfDocument`.
2. Call `GMAIL_CREATE_EMAIL_DRAFT` with `attachment` set to the returned handle. Do not send.
3. Repeat with `GMAIL_SEND_EMAIL` only against a mailbox you own.
4. Repeat the draft path for Outlook, Slack file upload, and Drive `file_to_upload`.
5. Confirm an oversize Drive file becomes a share link instead of an attachment.

## Tests

```bash
pnpm test:composio
pnpm test:files
pnpm test:tools
```
