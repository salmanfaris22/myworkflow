import { splitMentionSegments } from "../lib/mentions";

type Props = {
  body: string;
  mine?: boolean;
};

export function ChatMessageBody({ body, mine }: Props) {
  const segments = splitMentionSegments(body);
  return (
    <span className="whitespace-pre-wrap break-words">
      {segments.map((seg, i) =>
        seg.kind === "mention" ? (
          <span
            key={`${i}-${seg.value}`}
            className={`mention-pill ${mine ? "mention-pill-mine" : ""}`}
            title={seg.value}
          >
            @{seg.value.split("@")[0]}
          </span>
        ) : (
          <span key={i}>{seg.value}</span>
        )
      )}
    </span>
  );
}
