// Neutral names for provider ids the server sends. Raw ids are never shown in the interface.
const PROVIDER_LABELS: Record<string, string> = {
  ollama: 'Local model',
  claude: 'Cloud model',
  openai_compatible: 'Compatible cloud endpoint',
  atlas_custom: 'Custom endpoint',
}

export function providerLabel(name: string | null | undefined): string {
  if (!name) return 'Server default'
  return PROVIDER_LABELS[name] ?? name.replace(/_/g, ' ')
}
