import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js"
import { createRequire } from "node:module"

const { name, repository } = createRequire(import.meta.url)("../package.json")
const githubRepository = process.env.GITHUB_REPOSITORY
export const repositoryUrl = githubRepository
  ? `https://github.com/${githubRepository}`
  : repository.url.replace(/^git\+/, "").replace(/\.git$/, "")
export const pagesBasePath = `/${githubRepository?.split("/")[1] || name}`

/** @returns {import("next").NextConfig} */
export default function config(phase) {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER
  const basePath = isDev ? "" : pagesBasePath

  return {
    basePath,
    trailingSlash: true,
    env: {
      NEXT_PUBLIC_STUDIO_BASE_PATH: basePath,
      NEXT_PUBLIC_STUDIO_REPOSITORY_URL: repositoryUrl,
    },
    ...(isDev
      ? {
          async redirects() {
            return [{ source: `${pagesBasePath}/:path*`, destination: "/:path*", permanent: false }]
          },
        }
      : { output: "export" }),
  }
}
