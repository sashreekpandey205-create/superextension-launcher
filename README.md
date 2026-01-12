# Superextension Project

This project contains a Chrome Extension and a Launcher Website that communicate with each other.

## Directory Structure

- `chrome_extension/`: The source code for the browser extension.
    - `manifest.json`: V3 Manifest.
    - `background.js`: Service worker handling external messages.
    - `content.js`: Script injected into target pages.
- `launcher/`: The web interface.
    - `index.html`: The "Command Center" UI.

## How to Run

1.  **Load Extension**:
    - Go to `chrome://extensions/`.
    - Enable **Developer Mode**.
    - Click **Load unpacked** and select the `chrome_extension` folder.
    - Copy the generated **Extension ID**.

2.  **Configure Launcher**:
    - Open `launcher/index.html` in a text editor.
    - Update `const EXTENSION_ID = 'YOUR_ID_HERE';` with the ID from step 1.

3.  **Start Server**:
    - Open a terminal in the `launcher` folder.
    - Run: `python -m http.server 8000`
    - Open Chrome to [http://localhost:8000](http://localhost:8000).

## Troubleshooting
- **Red Dot?** Refresh the extension in `chrome://extensions/` and then refresh the localhost page.
- **No Alert?** Make sure the site you are opening allows scripts and isn't blocking extensions (rare).
