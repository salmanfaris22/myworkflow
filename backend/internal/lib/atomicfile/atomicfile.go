package atomicfile

import "os"

// Write persists bytes via temp file + rename (crash-safe).
func Write(path string, b []byte) error {
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}
