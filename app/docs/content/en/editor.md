<!-- docs: {"id":"editor","slug":"editor","locale":"en","section":"start","order":15,"description":"Use the block editor for posts and contributions: format text, add media, embeds and current crypto prices, set up paid sections, and save drafts, with live examples.","keywords":["post editor","writing","contributions","blocks","slash menu","headings","lists","code blocks","tables","images","gallery","video","embeds","crypto prices","ticker","paid sections","paywall","drafts"],"updatedAt":"2026-11-11T10:47:51.459Z"} -->

# Post editor guide

Posts and contributions use the same editor on Boutlet. Add the elements you need, whether you are sharing a quick thought or a longer account with supporting material.

The editor uses **Notion-style block editing**. Paragraphs, headings, lists, and images are individual blocks. Add blocks and rearrange them to build your post.

The examples in this guide use the same body renderer as published posts. In **Markdown view**, each example uses the same conversion as a post. Colors, alignment, and some media presentation may differ between views.

## Find and add blocks with `/`

1. Type `/` on an empty line.
2. Enter a block name or search term.
3. Click an item, or use the up and down arrow keys and press Enter.

The text after `/` is a **search term** for the menu. You do not need to memorize complete commands; find the block you want and select it.

| Block                     | Search examples                          |
| ------------------------- | ---------------------------------------- |
| Paragraph                 | `/paragraph`                             |
| Headings 1–6              | `/h1`, `/h2`, `/h3`, `/h4`, `/h5`, `/h6` |
| Bulleted or numbered list | `/bullet`, `/numbered`, `/ul`, `/ol`     |
| Checklist                 | `/check`                                 |
| Quote                     | `/quote`                                 |
| Code block or table       | `/code`, `/table`                        |
| Image or video            | `/image`, `/video`                       |
| Image slider              | `/gallery`, `/slider`                    |
| Crypto prices             | `/ticker`, `/crypto`, `/price`           |
| Paid section              | `/paywall`, `/paid`                      |
| Divider                   | `/divider`                               |

You can also open the menu with the **`+`** button beside a block. The top toolbar includes headings, gallery, image, video, and **Ticker**. Ordinary posts also have a **Paid section** button at the end of the toolbar. In the `/` menu, image sliders are in **Media**, crypto prices are in **Tools**, and paid sections are in **Paid content**.

## Text and headings

### Paragraphs and headings

Start typing to create a paragraph. Press Enter to start the next block, or Shift+Enter to add a line break within the current paragraph.

Headings have six levels. Search for a level such as `/h2`, or choose one from the heading menu in the top toolbar. Heading 2 and Heading 3 work well for sections within a post.

At the start of a line, type `#` followed by a space to create Heading 1, or `##` followed by a space for Heading 2.

<!-- post-example: headings -->

### Text formatting

Select text to open the formatting toolbar. You can apply **bold**, italics, underline, strikethrough, and inline code, change text and background colors, and adjust alignment for supported blocks.

To add a link, select the text and enter its URL with the link tool. Inline code is useful for short commands or names that should stand out from the surrounding text.

<!-- post-example: formatting -->

### Quotes

Use a quote block for an excerpt or a statement you want to set apart. Choose `/quote` and enter the text. Include a source link when quoting someone else's material.

A quote block formats text within your post. It is separate from quoting another Boutlet post, which creates a connection between posts.

<!-- post-example: quote -->

## Lists

Use a bulleted list for related points, a numbered list for a sequence, and a checklist for items to check off.

| List          | How to add it                                                              |
| ------------- | -------------------------------------------------------------------------- |
| Bulleted list | Choose `/ul`, or type `-` followed by a space at the start of a line.      |
| Numbered list | Choose `/ol`, or type `1.` followed by a space at the start of a line.     |
| Checklist     | Choose `/check`, or type `[ ]` followed by a space at the start of a line. |

Press Enter to add an item. Press Enter again on an empty list item to return to a paragraph. Use the same list type for nested items. Numbered lists start at 1.

Change checklist states while writing or editing. Published posts display the state saved by the author.

<!-- post-example: lists -->

## Code, tables, and dividers

### Code blocks

Choose `/code` to share multiple lines of code or commands. Select the appropriate language from the block's language menu for syntax highlighting, or use plain text.

Code blocks display code; they do not run it.

<!-- post-example: code -->

### Tables

Choose `/table` and enter text in each cell. Use the row and column handle menus to add or remove rows and columns.

Tables are useful for comparisons. Put the names of the things being compared in the first row, and keep the number of columns and cell contents manageable on small screens.

<!-- post-example: table -->

### Dividers

Use `/divider` to mark a change of topic within your post.

<!-- post-example: divider -->

## Images and video

### Images

Choose `/image` or the image button in the top toolbar, then upload a file from your device. You can also drag image files into the editor or paste an image from the clipboard.

Explain what an image shows so others can understand your experience or findings. Use images you can share publicly, and check screenshots for personal information before uploading.

<!-- post-example: image -->

### Image sliders and galleries

Choose `/gallery` or `/slider` to group several images into a slider. The gallery button in the top toolbar also lets you select multiple images.

Add images and arrange their order in the slider editor. An image block's handle menu includes **Show as slider**, and a slider's menu includes **Show as separate images**, so you can choose the layout that suits your post.

<!-- post-example: gallery -->

### Video

Choose `/video` or the video button in the top toolbar, then upload your file. Wait for uploading and video processing to finish before publishing.

Uploaded videos and external video embeds use different insertion methods. To add a YouTube video, paste its URL as described below.

<!-- post-example: video -->

## Crypto price widgets

Choose **Ticker** in the top toolbar, or search for `/ticker` in the `/` menu's **Tools** group.

1. Search for a symbol such as `BTC` or `ETH`, or an asset name.
2. Select an asset from the suggestions. With no search text, the suggestions are ordered by market capitalization.
3. The widget shows the current price, 24-hour change, mini chart, and trading volume. Prices are converted to the currency selected in your settings.

The widget displays **current market data when viewed**, rather than a price fixed at publication. Click the asset symbol or name to open its detail page in Crypto Prices. The **information button** opens current price details, including exchange prices when available. On wider layouts, some exchange prices also appear below the mini chart.

To change the asset while editing, use the change button below the widget. The widget is available in both ordinary posts and contributions.

## Links and external widgets

### Link previews

Paste a webpage URL by itself into an empty paragraph to turn a supported address into a link preview or external widget.

A regular webpage may appear as a card with a title, description, and image. The card may have less information if the site does not provide it or the page cannot be accessed.

To link words within a sentence, select the text and use the link tool instead.

<!-- post-example: link -->

### Supported external content

Add the external embeds listed below by **pasting a supported URL into an empty paragraph**. Unlike the crypto price widget, these embeds are not selected from the `/` menu.

| Service               | Content you can add                                                            |
| --------------------- | ------------------------------------------------------------------------------ |
| YouTube               | Videos                                                                         |
| X, Threads, Instagram | Supported public posts                                                         |
| Notion                | Public or published pages                                                      |
| Google Workspace      | Supported shared content from Docs, Sheets, Slides, Forms, Calendar, and Drive |

Check the original service's sharing settings. A link you can open with your account may be unavailable to others. Adding it to Boutlet does not change access to the original content.

Displaying external content connects to that service. Playback and further loading depend on the service's availability and the notices shown with the embed.

<!-- post-example: youtube -->

## Paid sections in ordinary posts

You can make part of an ordinary post available after purchase. Choose **Paid section** in the top toolbar, or `/paywall` in the **Paid content** group. You can select consecutive blocks to put them inside a paid section, or add an empty section and write within it.

Set the payment asset and price, then add a public title, short introduction, and optional preview image. An optional **Sale period** lets you set when new purchases end and whether the content becomes free afterward. Use **Reader preview** to check the before- and after-purchase views without making a payment.

> Paid sections are currently an **experimental feature using testnet BOUT on GIWA Sepolia**. Check the asset and network shown in the settings and purchase card. Earlier content may retain its existing payment options.

Paid sections are not available for contributions, which must remain public and free. See [Paid sections](paid-sections.md) for setup, sales periods, published edits, and purchasing steps.

## Organize blocks and save your work

### Move or delete blocks

Drag the handle beside a block to move it. Click the handle to open its menu and delete a block you no longer need.

To turn a paragraph into a heading or list, select its text and use the block-type menu in the formatting toolbar. Use Undo to reverse an accidental change.

### Drafts and published edits

| What you are working on                   | How it is saved                                                                  |
| ----------------------------------------- | -------------------------------------------------------------------------------- |
| A new post, quote, or contribution        | Your draft saves automatically. Check the save status at the top before leaving. |
| An already published post or contribution | Choose **Save changes** when you finish editing.                                 |

Saving a draft does not publish it. Check that file uploads and processing are complete before selecting the publish button.

Contributions use these same blocks and formatting tools. Check the connected post and Reward guide at the top of the composer, and write content that can be published publicly for free. If you edit a published contribution, check whether resubmission is available to update the version used for evaluation. See [Writing and submitting contributions](signals.md) for the participation steps.
