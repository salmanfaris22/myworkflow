import { BUILTIN_TYPES, type TypeMeta } from "@/shared/constants/itemTypes";

let registry: Record<string, TypeMeta> = { ...BUILTIN_TYPES };

export function resetTypeRegistry() {
  registry = { ...BUILTIN_TYPES };
}

export function mergeCustomTypes(types: { name: string; color: string; icon: string }[]) {
  registry = { ...BUILTIN_TYPES };
  types.forEach((t) => {
    registry[t.name] = { color: t.color, icon: t.icon };
  });
}

export function typeMeta(t: string): TypeMeta {
  return registry[t] || { color: "#64748b", icon: "FiTag" };
}

export function allTypeNames(custom: { name: string }[]) {
  return [...Object.keys(BUILTIN_TYPES), ...custom.map((t) => t.name)];
}
