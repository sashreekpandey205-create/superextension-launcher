// content.js
console.log("Superextension Agent: Active & Ready for Chains");

let isExecuting = false;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "run_command" && message.payload) {
        if (!isExecuting) {
            runChain(message.payload);
        } else {
            showNotification("⚠️ Busy executing previous chain...");
        }
    }
});

// --- Core Execution Engine ---

async function runChain(rawString) {
    isExecuting = true;
    showNotification("🔗 Parsing Chain...");

    // Split by double semicolon ';;'
    const commands = rawString.split(';;').map(s => s.trim()).filter(s => s.length > 0);

    for (let cmdStr of commands) {
        await executeSingleCommand(cmdStr);
        // Small buffer between consistency
        await wait(300);
    }

    showNotification("✅ Chain Complete");
    isExecuting = false;
}

async function executeSingleCommand(cmdStr) {
    console.log("Exec:", cmdStr);

    // Parse "verb: args"
    // Handle cases like "type: #id | value" vs "press: Enter"
    let index = cmdStr.indexOf(':');
    if (index === -1) {
        showNotification("❌ Invalid Syntax: " + cmdStr);
        return;
    }

    const verb = cmdStr.substring(0, index).toLowerCase().trim();
    const args = cmdStr.substring(index + 1).trim();

    try {
        switch (verb) {
            case 'click':
                await performClick(args);
                break;
            case 'type':
                await performType(args);
                break;
            case 'press':
                await performPress(args);
                break;
            case 'scroll':
                performScroll(args);
                break;
            case 'wait':
                const ms = parseInt(args);
                showNotification(`⏳ Waiting ${ms}ms`);
                await wait(isNaN(ms) ? 1000 : ms);
                break;
            default:
                showNotification("❓ Unknown: " + verb);
        }
    } catch (e) {
        console.error(e);
        showNotification("🔥 Error: " + e.message);
    }
}


// --- Action Implementations ---

async function performClick(arg) {
    // 1. Try Selector
    let el = null;
    try { el = document.querySelector(arg); } catch (e) { }

    // 2. Try XPath (Text Search)
    if (!el) {
        const xpath = `//*[contains(text(), '${arg}')] | //input[@value='${arg}'] | //button[contains(., '${arg}')] | //a[contains(., '${arg}')]`;
        const result = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
        el = result.singleNodeValue;
    }

    if (el) {
        highlight(el);
        showNotification(`🖱️ Clicking: ${arg}`);
        el.click();
        return; // Success
    }

    throw new Error(`Element not found: ${arg}`);
}

async function performType(arg) {
    // Expected: "selector | text" OR just "text"

    let selector, text;

    if (arg.includes('|')) {
        const parts = arg.split('|');
        selector = parts[0].trim();
        text = parts.slice(1).join('|').trim();
    } else {
        selector = arg;
        text = "Hello";
        throw new Error("Syntax for type is: selector | text");
    }

    const el = document.querySelector(selector);
    if (!el) throw new Error(`Input not found: ${selector}`);

    highlight(el);
    showNotification(`⌨️ Typing "${text}"`);

    // Focus
    el.focus();
    await wait(100);

    // 1. Determine correct prototype to avoid "Illegal invocation"
    // Google uses <textarea> for search now, which crashed the previous code
    let proto = null;
    if (el.tagName === "INPUT") proto = window.HTMLInputElement.prototype;
    else if (el.tagName === "TEXTAREA") proto = window.HTMLTextAreaElement.prototype;
    else if (el.tagName === "SELECT") proto = window.HTMLSelectElement.prototype;

    // 2. React/Framework value setter hack
    if (proto) {
        const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value").set;
        if (nativeSetter) {
            nativeSetter.call(el, text);
        } else {
            el.value = text;
        }
    } else {
        el.value = text; // Fallback for contenteditable or others
    }

    // 3. Fire Events
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));

    // Optional: Simulate standard keydown (not specific keys, just activity)
    el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
}

async function performPress(keyName) {
    // e.g. "Enter", "Escape", "ArrowDown"
    showNotification(`🛑 Pressing: ${keyName}`);

    const target = document.activeElement || document.body;

    const keyMap = {
        'Enter': 13,
        'Escape': 27,
        'Tab': 9,
        'Space': 32
    };
    const code = keyMap[keyName] || 0;

    const opts = {
        key: keyName,
        code: keyName,
        keyCode: code,
        which: code,
        bubbles: true,
        cancelable: true,
        view: window,
        composed: true
    };

    // 1. Dispatch Standard Events
    target.dispatchEvent(new KeyboardEvent('keydown', opts));
    target.dispatchEvent(new KeyboardEvent('keypress', opts));
    target.dispatchEvent(new KeyboardEvent('keyup', opts));

    // 2. Specialized Handling for ENTER
    if (keyName === 'Enter') {
        // Many sites (including Google/Wiki) listen for the click on the submit button 
        // OR the submit event on the form. Synthetic Enter often fails to trigger the browser's 
        // default "submit form" behavior.

        await wait(100); // Wait to see if JS handled it

        // Try to find a parent form
        const form = target.closest('form');
        if (form) {
            // A. Dispatch 'submit' event (React/Vue often listen to this)
            form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

            // B. If that didn't navigate/reload (hard to check in 50ms, but reliable fallback):
            // Try enabling the native submit if it wasn't prevented? 
            // Actually, safer to find the submit button and click it.
            const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
            if (submitBtn) {
                submitBtn.click();
                showNotification("↪️ Fallback: Clicked Submit");
            } else {
                // C. Last Resort: programmatic submit (can bypass validation, usually okay for commands)
                // form.submit(); // risky if SPA, let's avoid unless requested.
            }
        }
    }
}


function performScroll(arg) {
    const val = arg.toLowerCase();
    if (val === 'down') window.scrollBy({ top: 500, behavior: 'smooth' });
    else if (val === 'up') window.scrollBy({ top: -500, behavior: 'smooth' });
    else if (val === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
    else if (val === 'bottom') window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    showNotification(`📜 Scrolling ${val}`);
}

// --- Helpers ---

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function highlight(el) {
    const oldOut = el.style.outline;
    const oldTrans = el.style.transition;

    el.style.transition = "all 0.3s";
    el.style.outline = "4px solid #0071E3";
    el.style.boxShadow = "0 0 20px rgba(0,113,227, 0.6)";

    setTimeout(() => {
        el.style.outline = oldOut;
        el.style.boxShadow = "";
        el.style.transition = oldTrans;
    }, 1500);
}

// --- Visual Feedback ---
function showNotification(msg) {
    const div = document.createElement('div');
    div.innerText = msg;
    div.style.position = "fixed";
    div.style.bottom = "20px";
    div.style.right = "20px";
    div.style.background = "rgba(29, 29, 31, 0.95)";
    div.style.backdropFilter = "blur(10px)";
    div.style.color = "white";
    div.style.padding = "12px 24px";
    div.style.borderRadius = "12px";
    div.style.zIndex = "2147483647"; // Max Z-Index
    div.style.boxShadow = "0 8px 32px rgba(0,0,0,0.2)";
    div.style.fontFamily = "-apple-system, BlinkMacSystemFont, 'Inter', sans-serif";
    div.style.fontSize = "14px";
    div.style.fontWeight = "500";
    div.style.opacity = "0";
    div.style.transform = "translateY(20px)";
    div.style.transition = "all 0.4s cubic-bezier(0.16, 1, 0.3, 1)";
    div.style.pointerEvents = "none";

    document.body.appendChild(div);

    // Animate In
    requestAnimationFrame(() => {
        div.style.opacity = "1";
        div.style.transform = "translateY(0)";
    });

    // Remove
    setTimeout(() => {
        div.style.opacity = "0";
        div.style.transform = "translateY(10px)";
        setTimeout(() => div.remove(), 400);
    }, 3000);
}
