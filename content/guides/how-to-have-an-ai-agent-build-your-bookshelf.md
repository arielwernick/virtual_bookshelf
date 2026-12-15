---
question: How do you have an AI agent build your bookshelf?
description: Connect Claude, ChatGPT or another assistant to Virtual Bookshelf over MCP, then ask it to find your books, podcasts and music, add them to a shelf, and publish the link.
answer: Connect your assistant to Virtual Bookshelf's MCP server and sign in once. Then describe the shelf you want in plain words. The assistant searches the catalog, creates the shelf, adds each item with its real cover art, writes a note on each if you ask, and publishes it when you say so.
updated: 2026-12-08
shelf:
  token: R2ZTYTgG
  label: Remembering Warren Buffett
demoVideo:
  src: /videos/mcp-build.mp4
  poster: /videos/mcp-build-poster.jpg
  ariaLabel: Asking Claude via MCP to create and populate the Remembering Warren Buffett shelf
  caption: Asking Claude to build and publish the Remembering Warren Buffett shelf via MCP.
faq:
  - q: Which assistants work?
    a: Any assistant that supports remote MCP servers, including Claude, ChatGPT in developer mode, Claude Code, Cursor and VS Code. The MCP page has setup steps for each.
  - q: Will the agent publish my shelf without asking?
    a: New shelves start private. The agent only publishes one when it is told to, and you can make a shelf private again at any time.
  - q: Can the agent make up cover images?
    a: No. The site supplies the artwork. Books, albums and podcasts come from catalog search, and videos and links get their image from the page, so covers match the item.
  - q: Can I edit the shelf myself afterwards?
    a: Yes. It is an ordinary shelf. Reorder, remove or add items on the site, or ask the agent to make changes.
  - q: Is it free?
    a: Yes. The connector and the shelves it builds are free.
---

## Before you start

You need a free Virtual Bookshelf account and an assistant that can connect to MCP servers. Setup takes about a minute; the [MCP page](/mcp) has the steps for Claude, ChatGPT, Claude Code, Cursor and VS Code. The server URL is `https://virtualbookshelf.app/api/mcp/mcp`.

## How to do it

1. **Connect the assistant.** Add the server URL as a connector, then sign in to Virtual Bookshelf when the assistant asks. It never sees your password.
2. **Say what the shelf is for.** Give it a theme and a rough size, such as "a shelf of the eight albums I'd frame on my wall" or "the books and podcasts behind my talk on product design".
3. **Hand over what you already have.** Paste a reading list, a set of links, or point to titles mentioned earlier in the conversation. The agent searches the catalog for each one.
4. **Ask for notes.** "Add one line on why each is there" turns a list into a recommendation. You can give the agent your own words or ask it to draft and check them with you.
5. **Review it.** Ask the agent to show you the shelf, or open it on the site. Ask it to remove or swap anything that's wrong.
6. **Publish and share.** Say "publish it" and the agent makes the shelf public and gives you the link. From there you can share it or embed it like any other shelf.

## A prompt to copy

> Create a Virtual Bookshelf shelf called "Books that changed how I work". Add Deep Work, The Making of a Manager, Shape Up and High Output Management, plus the Lenny's Podcast episode with Shreyas Doshi. Write a one-line note on each about what it's good for. Show me the shelf before you publish it.

## Tips for good results

- **Name the exact edition or episode when it matters.** If a title has many matches, the agent may ask which one you mean, or pick the most popular.
- **Use links for videos and articles.** Paste the YouTube or web URL and the site fetches the title and image itself.
- **Keep it focused.** A shelf of ten things you'd actually recommend says more than a hundred.
