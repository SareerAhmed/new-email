import { escapeHtml, PRIVACY_NOTE } from "./services/render";

function shell(title: string, body: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${escapeHtml(title)}</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f7fb;color:#1d2433;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
.box{width:min(380px,92vw);background:#fff;border:1px solid #e4e7ec;border-radius:14px;padding:28px;box-shadow:0 4px 20px rgba(16,24,40,.06)}
h1{font-size:20px;margin:0 0 6px}p{margin:0 0 16px;color:#667085}label{display:block;font-weight:600;font-size:14px;margin-bottom:6px}
input{width:100%;padding:10px 12px;border:1px solid #d0d5dd;border-radius:8px;font-size:15px}button{margin-top:14px;width:100%;padding:10px;border:0;border-radius:8px;background:#2f5bd3;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
.err{background:#fef3f2;color:#b42318;border-radius:8px;padding:8px 10px;margin-bottom:12px;font-size:14px}small{display:block;margin-top:16px;color:#98a2b3;font-size:12px}</style></head><body><div class="box">${body}</div></body></html>`;
}

export function passwordFormHtml(action: string, label: string, error?: string) {
  return shell(
    "Protected work log",
    `<h1>🔒 Protected work log</h1><p>${label ? escapeHtml(label) + " — " : ""}enter the password you were given.</p>
${error ? `<div class="err">${escapeHtml(error)}</div>` : ""}
<form method="post" action="${escapeHtml(action)}"><label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus><button type="submit">View log</button></form>
<small>${escapeHtml(PRIVACY_NOTE)}</small>`,
  );
}

export function expiredHtml() {
  return shell("Link expired", `<h1>⌛ This link has expired</h1><p>Ask the owner for a new link.</p>`);
}

export function notFoundHtml() {
  return shell("Not found", `<h1>Not found</h1><p>This link does not exist or is no longer available.</p>`);
}
