export const topics = [
  { slug: "", title: "Quickstart", summary: "Install the SDK and assemble your first React form." },
  { slug: "editor", title: "Form editor", summary: "Embed the visual builder and keep your form document in sync." },
  { slug: "renderer", title: "Renderer", summary: "Display saved forms and receive typed submission values." },
  { slug: "documents", title: "JSON and migrations", summary: "Persist schemas, import older files, and understand validation errors." },
  { slug: "custom-fields", title: "Custom fields", summary: "Register React components with typed configuration." },
  { slug: "controls", title: "Controls", summary: "Try the shared UI controls and use them in your own React components." },
  { slug: "api", title: "API reference", summary: "Find public exports by their package entry point." },
  { slug: "changelog", title: "Changelog", summary: "Updates to the SDK, playground, and developer experience." },
] as const

export function topicHref(slug: string) {
  return slug ? `/docs/${slug}/` : "/docs/"
}
