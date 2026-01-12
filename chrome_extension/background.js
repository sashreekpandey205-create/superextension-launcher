// background.js

chrome.runtime.onMessageExternal.addListener(
  (request, sender, sendResponse) => {
    console.log("MSG:", request);

    // 1. Connection Check
    if (request.action === "PING") {
      sendResponse({ status: "connected" });
      return false;
    }

    // 2. Macro Execution (Nav + Wait + Command)
    if (request.action === "execute_macro" && request.url && request.command) {

      // A. Open the tab
      chrome.tabs.create({ url: request.url, active: true }, (tab) => {
        const targetTabId = tab.id;

        // B. Wait for it to load
        const listener = (tabId, changeInfo, tabInfo) => {
          // Check if this is our tab and if it's done loading
          if (tabId === targetTabId && changeInfo.status === 'complete') {

            // C. Clean up listener (important!)
            chrome.tabs.onUpdated.removeListener(listener);

            // D. Execute Command after a short safety delay (to ensure DOM is settled)
            setTimeout(() => {
              chrome.tabs.sendMessage(targetTabId, {
                type: "run_command",
                payload: request.command
              });
              console.log("Macro command executed on tab", targetTabId);
            }, 1000);
          }
        };

        // Register the listener
        chrome.tabs.onUpdated.addListener(listener);
      });

      sendResponse({ status: "macro_started" });
      return false;
    }

    // 3. Legacy Simple Navigation 
    if (request.action === "navigate") {
      chrome.tabs.create({ url: request.url });
      sendResponse({ status: "ok" });
      return false;
    }
  }
);
