/** A problem worth telling the user about, in words they can act on. */
export class ApiError extends Error {}

interface Options {
  /** Name of the site, for error messages. */
  site: string
  /** What a 404 means here. */
  notFound: string
  signal?: AbortSignal
  accept?: string
}

/** Loads a public API address and hands the response body to `read`. */
export async function load<T>(
  url: string,
  { site, notFound, signal, accept = 'application/json' }: Options,
  read: (body: string) => T,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, { signal, headers: { Accept: accept } })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(
      `Could not reach ${site}. Check your connection, or wait a minute in case it is limiting requests.`,
    )
  }
  if (response.status === 404 || response.status === 410) throw new ApiError(notFound)
  if (response.status === 429) {
    throw new ApiError(`${site} is limiting requests. Wait a minute and try again.`)
  }
  if (!response.ok) throw new ApiError(`${site} returned an error (${response.status}).`)
  try {
    return read(await response.text())
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(`${site} sent a response that could not be read.`)
  }
}

/** The form both sites compare names in; throws when it cannot be a username. */
export function normalizeName(username: string, site: string): string {
  const name = username.trim().toLowerCase()
  if (!/^[\w-]+$/.test(name)) throw new ApiError(`Enter a valid ${site} username.`)
  return name
}
