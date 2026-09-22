# Markdown

`<Markdown content={source} />` renders Markdown and GFM tables with Boutlet typography. Raw HTML is skipped. Lists, links, emphasis, blockquotes and fenced code use standard Markdown syntax.

The `/terms/:langOrSlug?` and `/privacy/:langOrSlug?` pages use the original files in `public/docs/{terms,privacy}.{en,ko}.md`. Language follows the app request context (URL, language cookie, then browser preference). Edit those Markdown files to maintain the documents; Vite includes their text in the server build, so publish document changes with the WebApp deployment. Do not duplicate the document text in React or locale JSON files.
