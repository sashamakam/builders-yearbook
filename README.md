# Builders’ Yearbook

An interactive project archive for the OpenAI Student Collective at MIT Manipal. Readers can turn the pages of a digital book, jump between eight chapters, search the archive and submit a project for review.

[Live yearbook](https://collective-builders-yearbook-2026.sashamakam22.chatgpt.site/) · [Reader geometry](public/paper-motion.mjs) · [Submission API](server/worker.js) · [Integration tests](tests/yearbook.test.mjs)

## Run the public demo

Use Node 24 and npm.

```sh
npm ci
npm run build
npm test
npm run dev
```

Open [the local preview](http://127.0.0.1:4396/). The demo uses 41 fictional projects, chapter illustrations and local storage under `.local/`. Production records, photographs, contact details and site credentials are excluded.

## What happens to a submission

1. The Worker validates the form, checks consent and rewrites uploaded JPEGs before storage.
2. The student gets a private receipt to check status and respond to revision requests.
3. An editor can approve, request changes, reject or unpublish an entry. Only published projects appear in the reader and archive.

The hosted version uses D1 for records and object storage for media. The editor desk relies on trusted identity headers from the hosting layer and configured editor addresses. The local preview strips incoming identity headers. Automated tests exercise editor actions with synthetic identities. Use a fresh database for this demo and rebuild after editing the client or server.
