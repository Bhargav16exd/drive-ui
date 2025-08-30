// src/App.jsx
import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import { FiUploadCloud, FiGrid, FiList, FiSearch } from "react-icons/fi";
import { AiFillFileImage, AiFillFilePdf, AiOutlineFile } from "react-icons/ai";
import toast, { Toaster } from "react-hot-toast";

/* ---------- Helpers ---------- */
function formatBytes(bytes = 0) {
  if (!bytes) return "0 B";
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}
function fileName(key = "") {
  return key.split("/").pop() || key;
}
function isImage(name = "") {
  return /\.(jpe?g|png|gif|webp|bmp|svg)$/i.test(name);
}
function isPdf(name = "") {
  return /\.pdf$/i.test(name);
}

/* ---------- App ---------- */
export default function App() {
  const [files, setFiles] = useState([]);
  const [fileToUpload, setFileToUpload] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState("grid"); // grid | list
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState(null); // { url, type, name }

  const API = import.meta.env.VITE_API_BASE || "http://ec2-52-66-149-154.ap-south-1.compute.amazonaws.com:4000";

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/files`);
      // normalize shape: support both key / Key, size and url
      const normalized = (res.data || []).map((f) => ({
        key: f.key || f.Key,
        size: f.size || f.Size || 0,
        lastModified: f.lastModified || f.LastModified || f.lastModified,
        url: f.url || f.Url || f.url,
      }));
      setFiles(normalized);
    } catch (err) {
      console.error(err);
      toast.error("Failed to fetch files");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  /* Upload handler */
  const handleUpload = async (e) => {
    e.preventDefault();
    if (!fileToUpload) return toast.error("Choose a file first");

    const fd = new FormData();
    fd.append("file", fileToUpload);

    try {
      setUploadProgress(0);
      await axios.post(`${API}/upload`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (ev) => {
          if (!ev.total) return;
          setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
        },
      });
      toast.success("Uploaded");
      setFileToUpload(null);
      fetchFiles();
    } catch (err) {
      console.error(err);
      toast.error("Upload failed");
    } finally {
      setTimeout(() => setUploadProgress(null), 800);
    }
  };

  /* drag/drop */
  const handleDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) setFileToUpload(f);
  };

  /* filtered list */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? files.filter((f) => (f.key || "").toLowerCase().includes(q)) : files;
  }, [files, query]);

  /* preview open */
  const openPreview = (f) => {
    const name = fileName(f.key);
    if (isImage(name) || isPdf(name)) {
      setPreview({ url: f.url, type: isImage(name) ? "image" : "pdf", name });
    } else {
      // for other types, open in new tab (download)
      window.open(f.url, "_blank");
    }
  };

  return (
    <div className="min-h-screen">
      <Toaster position="top-right" />
      {/* NAV */}
      <nav className="bg-white border-b shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-bold">
              D
            </div>
            <div className="font-semibold text-lg">Public Drive</div>
          </div>

          <div className="flex-1" />

          <div className="hidden md:flex items-center bg-gray-100 rounded-full px-3 py-1 gap-2 w-96">
            <FiSearch className="text-gray-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search files..."
              className="bg-transparent outline-none text-sm w-full"
            />
          </div>

          <div className="ml-3 flex items-center gap-2">
            <button
              onClick={() => setView("grid")}
              className={`p-2 rounded-md ${view === "grid" ? "bg-white shadow-soft" : "hover:bg-gray-100"}`}
              title="Grid"
            >
              <FiGrid />
            </button>
            <button
              onClick={() => setView("list")}
              className={`p-2 rounded-md ${view === "list" ? "bg-white shadow-soft" : "hover:bg-gray-100"}`}
              title="List"
            >
              <FiList />
            </button>
          </div>
        </div>
      </nav>

      {/* MAIN */}
      <main className="max-w-6xl mx-auto p-4">
        {/* Upload card */}
        <form
          onSubmit={handleUpload}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="mt-6 bg-white rounded-2xl p-6 border border-gray-200 shadow-soft"
        >
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex items-center gap-4 flex-1">
              <div className="p-3 rounded-lg bg-blue-50">
                <FiUploadCloud className="text-blue-500 w-7 h-7" />
              </div>
              <div>
                <div className="text-sm font-medium">Drag & drop or select files to upload</div>
                <div className="text-xs text-gray-500">Supported: any file. Files will be uploaded to S3.</div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="bg-white border border-gray-200 px-4 py-2 rounded-lg cursor-pointer hover:shadow">
                Choose File
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => setFileToUpload(e.target.files?.[0] || null)}
                />
              </label>

              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60"
                disabled={!fileToUpload || uploadProgress !== null}
              >
                Upload
              </button>
            </div>
          </div>

          {fileToUpload && (
            <div className="mt-4 flex items-center gap-4">
              <div className="flex-1">
                <div className="text-sm font-medium ">{fileToUpload.name}</div>
                <div className="text-xs text-gray-500">{formatBytes(fileToUpload.size)}</div>
                {uploadProgress !== null && (
                  <div className="mt-2">
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-600" style={{ width: `${uploadProgress}%` }} />
                    </div>
                    <div className="text-xs text-gray-500 mt-1">{uploadProgress}%</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </form>

        {/* Files area */}
        <section className="mt-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Files</h2>
            <div className="text-sm text-gray-500">{loading ? "Loading..." : `${filtered.length} items`}</div>
          </div>

          {filtered.length === 0 && !loading ? (
            <div className="bg-white rounded-2xl p-12 border border-dashed border-gray-200 text-center text-gray-500">
              No files yet — upload one to get started.
            </div>
          ) : view === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filtered.map((f, i) => (
                <div
                  key={i}
                  onClick={() => openPreview(f)}
                  className="bg-white p-4 rounded-xl border border-gray-100 hover:shadow transition cursor-pointer flex flex-col items-start gap-3"
                >
                  <div className="w-full flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-gray-50 flex items-center justify-center text-2xl text-gray-600">
                        {isImage(f.key) ? <AiFillFileImage /> : isPdf(f.key) ? <AiFillFilePdf /> : <AiOutlineFile />}
                      </div>
                      <div className="min-w-0 ">
                        <div className="font-medium truncate text-xs text-wrap ">{fileName(f.key)}</div>
                        <div className="text-xs text-gray-500">{formatBytes(f.size)}</div>
                        <div className="text-xs text-gray-400">{f.lastModified ? new Date(f.lastModified).toLocaleDateString() : ""}</div>
                      </div>
                    </div>

                    
                  </div>
                  <div className="w-full text-xs text-blue-600">{f.url && <a href={f.url} target="_blank" rel="noreferrer" onClick={(e)=> e.stopPropagation()}>Open</a>}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-xl border">
              <div className="hidden md:grid grid-cols-12 gap-4 px-4 py-3 text-xs text-gray-500 border-b">
                <div className="col-span-6">Name</div>
                <div className="col-span-3">Size</div>
                <div className="col-span-3">Last modified</div>
              </div>
              <div>
                {filtered.map((f, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-12 gap-4 px-4 py-3 items-center hover:bg-gray-50 cursor-pointer"
                    onClick={() => openPreview(f)}
                  >
                    <div className="col-span-6 flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-md bg-gray-50 flex items-center justify-center text-xl text-gray-600">
                        {isImage(f.key) ? <AiFillFileImage /> : isPdf(f.key) ? <AiFillFilePdf /> : <AiOutlineFile />}
                      </div>
                      <div className="truncate min-w-0">
                        <div className="font-medium truncate">{fileName(f.key)}</div>
                        <div className="text-xs text-gray-500 truncate-2">{f.url}</div>
                      </div>
                    </div>

                    <div className="col-span-3 text-sm text-gray-600">{formatBytes(f.size)}</div>
                    <div className="col-span-3 text-sm text-gray-600">{f.lastModified ? new Date(f.lastModified).toLocaleString() : ""}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Preview modal */}
      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPreview(null)}
        >
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-auto p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div className="font-medium">{preview.name}</div>
              <a className="text-sm text-blue-600" href={preview.url} target="_blank" rel="noreferrer">Open in new tab</a>
            </div>
            <div className="max-h-[80vh] overflow-auto">
              {preview.type === "image" ? (
                <img src={preview.url} alt={preview.name} className="w-full h-auto rounded" />
              ) : preview.type === "pdf" ? (
                <iframe title={preview.name} src={preview.url} className="w-full h-[80vh] border" />
              ) : (
                <div>Preview not available</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
