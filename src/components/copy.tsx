"use client";
import { useState } from "react";

export default function Copy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={async () => {
        const full = text.startsWith("/") ? `${window.location.origin}${text}` : text;
        await navigator.clipboard.writeText(full);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? "Copied ✓" : label}
    </button>
  );
}
