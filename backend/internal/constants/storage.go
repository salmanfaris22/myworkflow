package constants

const MaxLogRows = 8000

// AllowedUploadExtensions is the allowlist of file extensions (lowercase, with
// leading dot) accepted by the attachment upload endpoint. SVG is deliberately
// excluded because it can carry active content (XSS) when served inline.
var AllowedUploadExtensions = map[string]bool{
	".png": true, ".jpg": true, ".jpeg": true, ".gif": true, ".webp": true,
	".pdf": true, ".txt": true, ".md": true, ".csv": true, ".json": true,
	".doc": true, ".docx": true, ".xls": true, ".xlsx": true,
	".ppt": true, ".pptx": true, ".zip": true,
}

// AllowedUploadContentTypePrefixes lists MIME prefixes accepted regardless of
// extension match nuances. The extension allowlist is the primary gate; this is
// a secondary sanity check.
var AllowedUploadContentTypePrefixes = []string{
	"image/", "text/", "application/pdf", "application/json",
	"application/zip", "application/msword",
	"application/vnd.openxmlformats-officedocument",
	"application/vnd.ms-excel", "application/vnd.ms-powerpoint",
	"application/octet-stream",
}
