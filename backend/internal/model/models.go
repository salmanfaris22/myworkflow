package model

type Item struct {
	ID          string   `json:"id"`
	Type        string   `json:"type"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	ParentID    string   `json:"parentId"`
	Status      string   `json:"status"`
	Priority    string   `json:"priority"`
	Assignee    string   `json:"assignee"`
	DueDate     string   `json:"dueDate"`
	CreatedDate string   `json:"createdDate"`
	UpdatedDate string   `json:"updatedDate"`
	Progress    int      `json:"progress"`
	RelatedIDs  []string `json:"relatedIds"`
	SprintID    string   `json:"sprintId"`
	ReleaseID   string   `json:"releaseId"`
	Tags        []string `json:"tags"`
	Order       int      `json:"order"`
}

type Sprint struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Goal      string `json:"goal"`
	StartDate string `json:"startDate"`
	EndDate   string `json:"endDate"`
	State     string `json:"state"`
	ProjectID string `json:"projectId"`
}

type Release struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Date      string `json:"date"`
	ProjectID string `json:"projectId"`
	Notes     string `json:"notes"`
}

type LogEntry struct {
	ID        string `json:"id"`
	Timestamp string `json:"timestamp"`
	User      string `json:"user"`
	Action    string `json:"action"`
	Entity    string `json:"entity"`
	EntityID  string `json:"entityId"`
	Title     string `json:"title"`
	Details   string `json:"details"`
}

type User struct {
	Email        string `json:"email"`
	Name         string `json:"name"`
	Role         string `json:"role"`
	PasswordHash string `json:"-"`
	CreatedDate  string `json:"createdDate"`
}

type ItemType struct {
	Name  string `json:"name"`
	Color string `json:"color"`
	Icon  string `json:"icon"`
}

type Comment struct {
	ID        string `json:"id"`
	ItemID    string `json:"itemId"`
	ParentID  string `json:"parentId"`
	User      string `json:"user"`
	Text      string `json:"text"`
	Timestamp string `json:"timestamp"`
	EditedAt  string `json:"editedAt"`
	Resolved  bool   `json:"resolved"`
}

type ChatMessage struct {
	ID          string `json:"id"`
	ChannelType string `json:"channelType"`
	Peer        string `json:"peer,omitempty"`
	Sender      string `json:"sender"`
	SenderName  string `json:"senderName,omitempty"`
	Body        string `json:"body"`
	Timestamp   string `json:"timestamp"`
	Mine        bool   `json:"mine"`
}

type ChatThread struct {
	Peer        string `json:"peer"`
	PeerName    string `json:"peerName"`
	LastBody    string `json:"lastBody"`
	LastAt      string `json:"lastAt"`
	Unread      int    `json:"unread"`
}

type ChatUnreadSummary struct {
	Global   int            `json:"global"`
	Direct   int            `json:"direct"`
	Mentions int            `json:"mentions"`
	Total    int            `json:"total"`
	ByPeer   map[string]int `json:"byPeer"`
}

type Invite struct {
	Token     string `json:"token"`
	Email     string `json:"email"`
	Role      string `json:"role"`
	CreatedBy string `json:"createdBy"`
	ExpiresAt string `json:"expiresAt"`
	UsedAt    string `json:"usedAt,omitempty"`
	UsedBy    string `json:"usedBy,omitempty"`
}

type Attachment struct {
	ID          string `json:"id"`
	ItemID      string `json:"itemId"`
	Filename    string `json:"filename"`
	ContentType string `json:"contentType"`
	SizeBytes   int64  `json:"sizeBytes"`
	UploadedBy  string `json:"uploadedBy"`
	CreatedAt   string `json:"createdAt"`
}

type Note struct {
	ID        string `json:"id"`
	User      string `json:"user"`
	Section   string `json:"section"`
	Title     string `json:"title"`
	Body      string `json:"body"`
	Pinned    bool   `json:"pinned"`
	Secret    bool   `json:"secret"`
	RemindAt  string `json:"remindAt"`
	Order     int    `json:"order"`
	CreatedAt string `json:"createdAt"`
	UpdatedAt string `json:"updatedAt"`
}

type Workspace struct {
	Items    []Item     `json:"items"`
	Sprints  []Sprint   `json:"sprints"`
	Releases []Release  `json:"releases"`
	Users    []User     `json:"users"`
	Types    []ItemType `json:"types"`
	Comments []Comment  `json:"comments"`
}

type ExportNode struct {
	Item
	Children []*ExportNode `json:"children,omitempty"`
}

type ExportDoc struct {
	Meta struct {
		App         string `json:"app"`
		Version     string `json:"version"`
		ExportedAt  string `json:"exportedAt"`
		ExportedBy  string `json:"exportedBy"`
		Scope       string `json:"scope"`
		Description string `json:"description"`
	} `json:"meta"`
	Summary struct {
		Projects        int            `json:"projects"`
		TotalItems      int            `json:"totalItems"`
		ItemsByType     map[string]int `json:"itemsByType"`
		ItemsByStatus   map[string]int `json:"itemsByStatus"`
		ItemsByPriority map[string]int `json:"itemsByPriority"`
		OverallProgress int            `json:"overallProgress"`
		Sprints         int            `json:"sprints"`
		Releases        int            `json:"releases"`
		LogEntries      int            `json:"logEntries"`
	} `json:"summary"`
	Projects []*ExportNode `json:"projects"`
	Sprints  []Sprint      `json:"sprints"`
	Releases []Release     `json:"releases"`
	Comments []Comment     `json:"comments"`
	Logs     []LogEntry    `json:"activityLog"`
}
