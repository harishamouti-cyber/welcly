/** RFC 2606 / 6761 names that never resolve on the internet (test and sample shops use them). */
export function reservedTestHost(siteUrl: string) {
  try {
    const host = new URL(siteUrl).hostname.toLowerCase();
    return (
      host === "localhost" ||
      /\.(example|test|invalid|localhost)$/.test(host) ||
      /(^|\.)example\.(com|org|net)$/.test(host)
    );
  } catch {
    return true;
  }
}
