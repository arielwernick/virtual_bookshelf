import type { Metadata } from 'next';
import Link from 'next/link';
import { faqPageJsonLd, breadcrumbJsonLd, type FaqItem } from '@/lib/utils/landingSchema';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { CopyCodeBlock } from '@/components/mcp/CopyCodeBlock';
import { DemoVideo } from '@/components/ui/DemoVideo';

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://virtualbookshelf.app';
const endpoint = `${baseUrl}/api/mcp/mcp`;

const title = 'Connect Virtual Bookshelf to Your AI Assistant (MCP)';
const description =
  'Connect Claude, ChatGPT, Cursor or any MCP client to Virtual Bookshelf, then ask your assistant to build, fill and publish shelves for you.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/mcp' },
  openGraph: {
    title,
    description,
    type: 'website',
    url: `${baseUrl}/mcp`,
    siteName: 'Virtual Bookshelf',
    images: [{ url: `${baseUrl}/api/og/landing?v=2`, width: 1200, height: 630, alt: 'Virtual Bookshelf MCP connector' }],
  },
  // Without this, twitter:* falls back to the homepage text in app/layout.tsx
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: [`${baseUrl}/api/og/landing?v=2`],
  },
};

/** What the connector can do. Keep in step with app/api/mcp/[transport]/route.ts. */
const TOOLS: { name: string; body: string }[] = [
  { name: 'search_catalog', body: 'Find books, albums, songs, podcasts and podcast episodes, with cover art.' },
  { name: 'create_shelf', body: 'Start a new shelf. New shelves are private.' },
  { name: 'add_item', body: 'Add a catalog result, a YouTube video or any link to a shelf.' },
  { name: 'review_item', body: 'Give an item a star rating or a short note on why it is there.' },
  { name: 'remove_item', body: 'Take an item off a shelf.' },
  { name: 'list_shelves / get_shelf', body: 'See your shelves and what is on them.' },
  { name: 'set_shelf_visibility', body: 'Publish a shelf so its link works, or make it private again.' },
];

const CLIENTS: { name: string; steps: string; code?: string }[] = [
  {
    name: 'Claude (claude.ai, desktop and mobile)',
    steps: 'Open Settings, then Connectors, and choose Add custom connector. Paste the URL below and click Add, then Connect to sign in.',
    code: endpoint,
  },
  {
    name: 'ChatGPT',
    steps: 'Custom connectors need developer mode. Turn it on in Settings under Apps & Connectors, create a connector with the URL below, and sign in when asked.',
    code: endpoint,
  },
  {
    name: 'Claude Code',
    steps: 'Run this in a terminal, then type /mcp in Claude Code and choose virtual-bookshelf to sign in.',
    code: `claude mcp add --transport http virtual-bookshelf ${endpoint}`,
  },
  {
    name: 'Cursor, VS Code and other MCP clients',
    steps: 'Add a remote (streamable HTTP) server to the client’s MCP settings. The client opens a sign-in page the first time it connects.',
    code: JSON.stringify({ mcpServers: { 'virtual-bookshelf': { url: endpoint } } }, null, 2),
  },
];

const FAQ: FaqItem[] = [
  {
    q: 'What is MCP?',
    a: 'The Model Context Protocol is an open standard that lets AI assistants use outside tools. Virtual Bookshelf runs an MCP server, so an assistant you connect can create shelves and add items for you.',
  },
  {
    q: 'Do I need an account?',
    a: 'Yes. The connector acts on your own shelves, so you sign in to Virtual Bookshelf when you connect it. Creating an account is free.',
  },
  {
    q: 'Can the assistant see or change my password?',
    a: 'No. Connecting uses OAuth: you sign in on virtualbookshelf.app and the assistant receives a token that can only read and edit your shelves.',
  },
  {
    q: 'Will the assistant publish my shelves?',
    a: 'Only if it is asked to. New shelves start private, and a shelf is public only after set_shelf_visibility makes it so. You can make it private again at any time.',
  },
  {
    q: 'Where does the cover art come from?',
    a: 'From the site, not the assistant. Books, music and podcasts come from catalog search, and videos and links get their image from the page itself, so covers are real and links work.',
  },
  {
    q: 'Is it free?',
    a: 'Yes. The connector is free to use with any Virtual Bookshelf account.',
  },
];

const primaryCta =
  'inline-block px-8 py-3.5 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-all font-medium text-lg shadow-md hover:shadow-lg';
const h2Class = 'text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight';

const jsonLd = [
  faqPageJsonLd(FAQ),
  breadcrumbJsonLd([
    { name: 'Home', url: baseUrl },
    { name: 'MCP', url: `${baseUrl}/mcp` },
  ]),
];

export default function McpPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900 flex flex-col">
      {jsonLd.map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}

      <main id="main-content" className="flex-1">
        <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-20 pb-10">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
              <li><Link href="/" className="hover:text-gray-700 dark:hover:text-gray-300">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-gray-700 dark:text-gray-300 font-medium">MCP</li>
            </ol>
          </nav>

          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
            Connect Virtual Bookshelf to your AI assistant
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-gray-700 dark:text-gray-300 leading-relaxed">
            Virtual Bookshelf has an MCP server. Add it to Claude, ChatGPT, Cursor or any client that supports the Model Context Protocol, sign in once, and your assistant can build shelves for you: find the books, albums and episodes, add them with real cover art, write a note on each, and publish the link.
          </p>

          <div className="mt-8">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Server URL</h2>
            <CopyCodeBlock code={endpoint} label="MCP server URL" />
          </div>

          <DemoVideo
            src="/videos/mcp-build.mp4"
            poster="/videos/mcp-build-poster.jpg"
            ariaLabel="Claude building the Remembering Warren Buffett shelf automatically via Virtual Bookshelf MCP"
            caption="One prompt in Claude → books, podcasts, video, music, notes, and a live published shelf."
            className="mt-10 mb-0"
          />
        </section>

        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <section aria-labelledby="connect-heading" className="mt-10">
            <h2 id="connect-heading" className={h2Class}>How to connect</h2>
            <p className="mt-3 text-gray-600 dark:text-gray-400">
              You need a free Virtual Bookshelf account. Each client signs you in with OAuth, so you never paste a password or key into the assistant.
            </p>
            <ul className="mt-8 space-y-6">
              {CLIENTS.map((client) => (
                <li key={client.name} className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white/60 dark:bg-gray-900/50 p-6">
                  <h3 className="font-semibold text-lg text-gray-900 dark:text-gray-100">{client.name}</h3>
                  <p className="mt-2 text-gray-600 dark:text-gray-400 leading-relaxed">{client.steps}</p>
                  {client.code && <CopyCodeBlock code={client.code} label={`${client.name} setup`} />}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="tools-heading" className="mt-16">
            <h2 id="tools-heading" className={h2Class}>What your assistant can do</h2>
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              {TOOLS.map((tool) => (
                <div key={tool.name} className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white/60 dark:bg-gray-900/50 p-4">
                  <dt className="font-mono text-sm font-semibold text-gray-900 dark:text-gray-100">{tool.name}</dt>
                  <dd className="mt-1 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{tool.body}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="try-heading" className="mt-16">
            <h2 id="try-heading" className={h2Class}>Things to ask</h2>
            <ul className="mt-6 ml-5 list-disc space-y-3 text-gray-600 dark:text-gray-400 leading-relaxed">
              <li>“Make me a shelf of the ten books that shaped how I think about design, with a one-line note on each.”</li>
              <li>“Turn the podcast episodes I mentioned in this chat into a shelf called Commute Listening and publish it.”</li>
              <li>“Here are the links from my talk. Put them on a shelf and give me the share link.”</li>
            </ul>
            <p className="mt-6 text-gray-600 dark:text-gray-400">
              For a full walkthrough, read{' '}
              <Link href="/guides/how-to-have-an-ai-agent-build-your-bookshelf" className="underline text-gray-900 dark:text-gray-100">
                how to have an AI agent build your bookshelf
              </Link>
              .
            </p>
          </section>

          <section aria-labelledby="faq-heading" className="mt-16">
            <h2 id="faq-heading" className={`${h2Class} mb-8`}>Frequently asked questions</h2>
            <dl className="space-y-8">
              {FAQ.map((item) => (
                <div key={item.q}>
                  <dt className="font-semibold text-gray-900 dark:text-gray-100 text-base sm:text-lg">{item.q}</dt>
                  <dd className="mt-2 text-gray-600 dark:text-gray-400 leading-relaxed">{item.a}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="mt-16 pb-20 sm:pb-28 text-center">
            <h2 className={h2Class}>Get an account to connect</h2>
            <div className="mt-6">
              <Link href="/signup" className={primaryCta}>Create your shelf — free</Link>
              <p className="mt-5 text-sm text-gray-600 dark:text-gray-400">
                Already have an account?{' '}
                <Link href="/login" className="text-gray-900 dark:text-gray-100 hover:underline font-medium">Sign in</Link>
              </p>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-gray-200 dark:border-gray-800 bg-white/50 dark:bg-gray-900/50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500 dark:text-gray-400">
            <p>© {new Date().getFullYear()} Virtual Bookshelf</p>
            <LegalLinks />
            <Link href="/" className="hover:text-gray-700 dark:hover:text-gray-300 transition-colors font-medium">Back to home</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
