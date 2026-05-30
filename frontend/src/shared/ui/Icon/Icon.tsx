import * as Fi from "react-icons/fi";
import type { CSSProperties } from "react";

type Props = {
  name: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
};

export function Icon({ name, size = 16, className = "", style = {} }: Props) {
  const Comp = (Fi as Record<string, React.ComponentType<{ size?: number; className?: string; style?: CSSProperties }>>)[name];
  return Comp ? <Comp size={size} className={className} style={style} /> : <span className={className} style={style} aria-hidden />;
}
