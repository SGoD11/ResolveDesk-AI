import { ChangeEvent, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FileText,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { extractApiError, uploadKnowledgeDocument } from '../api/client';
import type { KnowledgeDocument } from '../types';

interface KnowledgeBaseModalProps {
  isOpen: boolean;
  documents: KnowledgeDocument[];
  isLoading: boolean;
  onClose: () => void;
  onUploaded: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function KnowledgeBaseModal({
  isOpen,
  documents,
  isLoading,
  onClose,
  onUploaded,
}: KnowledgeBaseModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    setUploadSuccess(null);
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile || isUploading) return;
    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const result = await uploadKnowledgeDocument(selectedFile);
      setUploadSuccess(
        `Ingested "${result.filename}" (${result.chunkCount} vector chunks indexed).`
      );
      setSelectedFile(null);
      await onUploaded();
    } catch (err) {
      setUploadError(extractApiError(err));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Knowledge Base SOP Ingestion
              </h3>
              <p className="text-xs text-slate-500">
                Upload PDF, TXT, or Markdown runbooks (chunk=400, overlap=100)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Upload Dropzone */}
          <div className="rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50/70 p-5 text-center transition">
            <Upload className="h-7 w-7 text-indigo-500 mx-auto mb-2" />
            <p className="text-xs font-medium text-slate-700 mb-1">
              Select an IT Support SOP file (.pdf, .txt, .md)
            </p>
            <p className="text-[11px] text-slate-400 mb-3">
              Embedded locally via nomic-embed-text and persisted to data/vectorstore.json
            </p>

            <label className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 cursor-pointer shadow-sm">
              <span>Choose File</span>
              <input
                type="file"
                accept=".pdf,.txt,.md"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {selectedFile && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-white border border-indigo-200 px-3 py-2 text-left">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-4 w-4 text-indigo-600 shrink-0" />
                  <div className="truncate">
                    <p className="text-xs font-medium text-slate-900 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatBytes(selectedFile.size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={isUploading}
                  className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-3 py-1.5 text-xs font-medium text-white shrink-0"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Indexing...
                    </>
                  ) : (
                    'Ingest SOP'
                  )}
                </button>
              </div>
            )}
          </div>

          {uploadError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2.5 flex items-center gap-2 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadSuccess && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2.5 flex items-center gap-2 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
          )}

          {/* Indexed Documents List */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Indexed Runbooks ({documents.length})
            </h4>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {isLoading ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  Loading documents...
                </div>
              ) : documents.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No documents indexed yet.
                </div>
              ) : (
                documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 text-indigo-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {doc.filename}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {doc.sourceType} · {formatBytes(doc.fileSize)} ·{' '}
                          {new Date(doc.uploadDate).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 shrink-0">
                      {doc.chunkCount} chunks
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
