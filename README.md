# NanoIDE
Tiny VS-style IDE (Tauri + CodeMirror): editor, explorer, terminal, F5 run, git panel, code stats, API key vault.

## Get the .exe (Windows)
**Option A - GitHub builds it for you (no installs):**
1. Create a GitHub repo and upload this folder's contents.
2. Go to Actions -> "build-exe" -> Run workflow.
3. When it finishes, download the `NanoIDE-exe` artifact: it contains `nanoide.exe`.

**Option B - build locally:** install Rust, Node 18+, and WebView2/MSVC build tools (https://tauri.app/start/prerequisites/), then:
```
npm install
npm run tauri icon app-icon.png
npm run tauri build -- --no-bundle
```
The exe is at `src-tauri\target\release\nanoide.exe` (about 5-10 MB; needs WebView2, preinstalled on Windows 10/11).

## API keys
Click the key icon, add NAME + value. Values go into the Windows Credential Manager (not a plain file). Every program you run (F5 or the terminal) gets them as environment variables, e.g. `process.env.OPENAI_API_KEY` or `os.environ["OPENAI_API_KEY"]`.
