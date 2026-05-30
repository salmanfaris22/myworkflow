import { useEffect, useState } from "react";
import type { Attachment } from "@/features/attachment/api/attachments";
import { deleteAttachment, downloadAttachment, fetchAttachmentBlob } from "@/features/attachment/api/attachments";
import { Icon } from "@/shared/ui";
import { esc } from "@/shared/lib/format";

function fmtSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function isImage(att: Attachment) {
  return att.contentType.startsWith("image/");
}

type Props = {
  att: Attachment;
  onDeleted: (id: string) => void;
};

export function AttachmentCard({ att, onDeleted }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isImage(att)) return;
    let url: string | null = null;
    let cancelled = false;
    fetchAttachmentBlob(att.id)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [att.id, att.contentType]);

  const onRemove = async () => {
    setBusy(true);
    try {
      await deleteAttachment(att.id);
      onDeleted(att.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="border bd rounded-xl mb-2 overflow-hidden surface2 anim-fade">
        {preview && (
          <button
            type="button"
            className="block w-full bg-black/5 dark:bg-black/20"
            onClick={() => setLightbox(true)}
            title="View full size"
          >
            <img
              src={preview}
              alt={att.filename}
              className="w-full max-h-[180px] object-contain"
              loading="lazy"
            />
          </button>
        )}
        <div className="flex items-center gap-2 px-3 py-2">
          {!preview && (
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: "var(--accent-soft)" }}
            >
              <Icon name="FiFile" size={16} style={{ color: "var(--accent)" }} />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold txt truncate">{esc(att.filename)}</div>
            <div className="text-[11px] muted">{fmtSize(att.sizeBytes)}</div>
          </div>
          <button
            type="button"
            className="btn !py-1 !px-2 text-[11px]"
            onClick={() => downloadAttachment(att.id, att.filename)}
          >
            <Icon name="FiDownload" size={13} />
          </button>
          <button
            type="button"
            className="btn btn-danger !py-1 !px-2 text-[11px]"
            disabled={busy}
            onClick={onRemove}
          >
            <Icon name="FiTrash2" size={12} />
          </button>
        </div>
      </div>

      {lightbox && preview && (
        <div
          className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-4 anim-fade"
          onClick={() => setLightbox(false)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 btn !border-white/20 text-white"
            onClick={() => setLightbox(false)}
          >
            <Icon name="FiX" size={18} />
          </button>
          <img
            src={preview}
            alt={att.filename}
            className="max-w-full max-h-[90vh] rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
