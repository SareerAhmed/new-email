"use client";
const PRESETS: Record<string, [string, number, boolean]> = {
  Gmail: ["imap.gmail.com", 993, true],
  "Outlook / Office 365": ["outlook.office365.com", 993, true],
  Zoho: ["imap.zoho.com", 993, true],
  "Yahoo": ["imap.mail.yahoo.com", 993, true],
  "YunoHost (same server)": ["127.0.0.1", 993, true],
};
export default function Presets() {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-slate-500">Presets:</span>
      {Object.entries(PRESETS).map(([name, [host, port, secure]]) => (
        <button
          key={name}
          type="button"
          className="btn btn-sm"
          onClick={() => {
            (document.getElementById("host") as HTMLInputElement).value = host;
            (document.getElementById("port") as HTMLInputElement).value = String(port);
            (document.getElementById("secure") as HTMLInputElement).checked = secure;
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
