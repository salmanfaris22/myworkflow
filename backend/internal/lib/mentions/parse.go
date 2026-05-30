package mentions

import (
	"regexp"
	"strings"
)

var mentionRe = regexp.MustCompile(`@([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})`)

// ExtractEmails finds @user@domain.com style mentions in text.
func ExtractEmails(body string) []string {
	seen := map[string]bool{}
	var out []string
	for _, m := range mentionRe.FindAllStringSubmatch(body, -1) {
		if len(m) < 2 {
			continue
		}
		e := strings.ToLower(strings.TrimSpace(m[1]))
		if e != "" && !seen[e] {
			seen[e] = true
			out = append(out, e)
		}
	}
	return out
}
