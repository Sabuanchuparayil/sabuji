"use client";

import { useEffect, useState } from "react";

interface Creative {
  id: string;
  name: string | null;
  type: string;
  url: string | null;
  createdAt: string;
}

export function CreativesTab({ clientId }: { clientId: string }) {
  const [list, setList] = useState<Creative[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState<"image" | "video">("image");

  const fetchList = () => {
    fetch(`/api/clients/${clientId}/creatives`)
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, [clientId]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("type", type);
      if (name.trim()) form.set("name", name.trim());
      const res = await fetch(`/api/clients/${clientId}/creatives`, {
        method: "POST",
        body: form,
      });
      if (res.ok) {
        setName("");
        setFile(null);
        fetchList();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Upload failed");
      }
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return <div className="text-gray-500">Loading…</div>;
  }

  return (
    <div className="bg-white rounded-lg shadow p-6 max-w-2xl">
      <h2 className="text-lg font-semibold text-gray-900 mb-2">Upload creatives</h2>
      <p className="text-gray-600 mb-6">Upload images or videos to use in content and ads. They will appear in the creative library for this client.</p>

      <form onSubmit={handleUpload} className="mb-8 p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as "image" | "video")}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="image">Image</option>
            <option value="video">Video</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Name (optional)</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="e.g. Hero banner"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">File *</label>
          <input
            type="file"
            accept={type === "video" ? "video/*" : "image/*"}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <button type="submit" disabled={uploading || !file} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
          {uploading ? "Uploading…" : "Upload"}
        </button>
      </form>

      <h3 className="font-medium text-gray-900 mb-2">Creative library</h3>
      <ul className="space-y-3">
        {list.map((c) => (
          <li key={c.id} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
            {c.type === "image" && c.url && (
              <img src={c.url} alt={c.name || ""} className="w-16 h-16 object-cover rounded" />
            )}
            {c.type === "video" && (
              <div className="w-16 h-16 bg-gray-300 rounded flex items-center justify-center text-xs text-gray-500">Video</div>
            )}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 truncate">{c.name || "Unnamed"}</p>
              <p className="text-sm text-gray-500">{c.type}</p>
              {c.url && (
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline truncate block">
                  {c.url}
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
      {list.length === 0 && (
        <p className="text-gray-500">No creatives uploaded yet.</p>
      )}
    </div>
  );
}
