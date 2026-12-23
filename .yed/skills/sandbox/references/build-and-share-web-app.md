# Build a web app and share a preview

Use when the owner wants a small web app, page or prototype they can open.

1. `sandboxCreate` a workspace, or reuse one with `sandboxList`. Start it with `sandboxStart` if stopped.
2. Write the project files with `sandboxWriteFile`, under `/workspace`. Keep the first version small.
3. Install dependencies and build with `sandboxRun`, reading the output after each command.
4. Start the server with `sandboxRun` and make it listen on `0.0.0.0`, not `localhost`, so the preview can reach it.
5. Get the link with `sandboxPreviewLink`. Tell the owner the link only when the tool returns one. It stays valid for one hour, so say so.
6. If the owner changes something, edit with `sandboxEditFile`, restart the server, and send a fresh link.

Pitfall: a server bound to `localhost` gives a preview that never loads.
