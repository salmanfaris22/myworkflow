package httpx

import (
	"net/http"
	"strconv"
)

// PageParams reads ?limit= and ?offset= from the request, applying a default
// limit when absent and clamping to maxLimit. Offset is floored at 0.
func PageParams(r *http.Request, defLimit, maxLimit int) (limit, offset int) {
	q := r.URL.Query()
	limit, _ = strconv.Atoi(q.Get("limit"))
	if limit <= 0 {
		limit = defLimit
	}
	if limit > maxLimit {
		limit = maxLimit
	}
	offset, _ = strconv.Atoi(q.Get("offset"))
	if offset < 0 {
		offset = 0
	}
	return limit, offset
}
