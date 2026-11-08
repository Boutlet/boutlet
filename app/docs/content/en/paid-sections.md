<!-- docs: {"id":"paid-sections","slug":"paid-sections","locale":"en","section":"start","order":17,"status":"experimental","description":"Learn to create and buy paid sections, sign x402 payments with platform-covered gas fees, and understand the payment split and planned curator revenue sharing.","keywords":["paid sections","paywall","paid content","reader preview","sale period","free release","BOUT","GIWA Sepolia","testnet","wallet","purchase","x402","gas sponsorship","payment split","curator pool","treasury"],"updatedAt":"2026-11-08T06:00:29.000Z"} -->

# Paid sections

Paid sections let authors make part of an ordinary post available to readers after purchase. You can share a summary or introduction publicly and put detailed analysis, materials, or finished work inside a paid section.

Purchases use **x402 payments**. Readers review the payment details and sign with a Web3 wallet. **Boutlet pays the network gas fees for the payment, so buyers do not need to hold ETH or another gas token separately to make the purchase.** You still need enough of the selected payment asset in your wallet to cover the price.

> This is currently an **experimental feature using testnet BOUT on GIWA Sepolia**. Check the payment asset and network shown in the settings and purchase card. Earlier content may retain its existing payment options.

## What readers see

These examples show the paid section cards other readers see, with and without a thumbnail.

Use the purchase button to try the asset confirmation and unlocked view. **These documentation examples do not connect a wallet or make a payment.** The content and amounts are sample data.

### With a thumbnail

<!-- post-example: paywall -->

### Without a thumbnail

<!-- post-example: paywall-no-thumbnail -->

Use **View as Markdown** on this page to see the Markdown for the same examples.

## Purchase and read a section

1. **Review the public introduction.** Check the section title, introduction, and preview image to understand what you are buying. Sign in to Boutlet and choose the purchase button on the card.
2. **Check the price and payment option.** Review the section, total price, payment asset, and network. If several options are available, choose one.
3. **Connect a Web3 wallet.** Your supported wallet needs enough of the selected asset on the displayed network to cover the price. The platform covers payment gas fees, so you do not need ETH or another gas token separately for this payment.
4. **Review and sign the payment in your wallet.** Your signature authorizes payment of the displayed amount. Keep the page open while payment is being confirmed.
5. **Continue reading once payment completes.** The purchased section unlocks automatically after the payment is confirmed.

A token with the same symbol on another network cannot be used for the payment. Check the network shown on both the card and your wallet.

Signing and completing a purchase are separate steps. If the result is not confirmed immediately, use the card's **purchase-status check** before attempting another payment. Authors can read their own paid sections without buying them.

## Create a paid section

1. Open the composer for an ordinary post.
2. Choose **Paid section** in the top toolbar, or search for `/paywall` in the `/` menu's **Paid content** group. Select consecutive blocks first if you want to wrap existing content; otherwise, add a section and write inside it.
3. Set the payment asset and a price greater than zero. Use the supported decimal places shown beside the field. If multiple payment options are available, set their prices and choose which appears by default. Readers purchase with one option, not all of them. All sections in one post use the same network.
4. In **Paid section details**, add a title, short introduction, and optional preview image. You can add, replace, or remove the image.
5. Apply the settings and check that the protected blocks are inside the paid section.

The title, introduction, and preview image are **public before purchase**. Put the content you want to protect inside the section, rather than in those fields. Without an image, the purchase card can show a simplified outline of the content's structure without revealing its text or media.

Paid sections are available in ordinary posts, not contributions. Contributions must remain public and free.

## Set an optional sale period

Open **Sale period** below the section details. Leave it unset to sell without a deadline, or enable the sale deadline and choose a future date and time. Check the time zone displayed in the form.

| Setting                      | What happens after the deadline                                        |
| ---------------------------- | ---------------------------------------------------------------------- |
| Make free when the sale ends | Anyone can read the section without purchasing.                        |
| Keep the section paid        | New purchases close. Existing buyers and the author can still read it. |

The sale period and free-release setting are fixed after publishing. Check them before publishing the post.

## Preview and publish

Use **Reader preview** on the section card to switch between the views before and after purchase. The preview does not charge you or ask for a wallet signature. With no preview image, you can still check the purchase card and the unlocked body.

Applying settings updates your draft. **Applying settings alone does not start a sale.** Check the views before and after purchase, the price, and the sale period. Publish the post after automatic saving and file uploads have finished.

Before publishing, you can remove the paywall from its settings while keeping the body blocks. After publishing, paid sections cannot be added or removed. The public introduction and paid body can still be edited.

**Follow the editing notice in the settings for prices and payment assets.** Where those controls remain available, changes apply to new purchases and earlier purchases keep their original payment option. Some earlier content has fixed prices and assets, with those controls disabled. Sale periods remain fixed in either case.

## How is the payment distributed?

The payment for a paid section is automatically split by a smart contract in the following proportions. The current experiment uses testnet BOUT on GIWA Sepolia for this flow.

| Recipient    | Share   | Purpose                                                        |
| ------------ | ------- | -------------------------------------------------------------- |
| Seller       | **90%** | Allocated to the author selling the content.                   |
| Curator pool | **7%**  | Set aside for future revenue sharing with qualifying curators. |
| Treasury     | **3%**  | Allocated to the platform treasury.                            |

For example, a payment of 100 BOUT allocates 90 BOUT to the seller, 7 BOUT to the curator pool, and 3 BOUT to the treasury. These shares come out of the purchase price; they are not additional charges to the buyer.

**Allocating funds to the curator pool is separate from paying individual curators.** Curation participation and revenue distribution to individual curators are not yet available.

## Recognizing people who discover useful content

We are preparing **curation features** so that people who discover and recommend useful content can also share in sales revenue.

The planned flow lets users curate content they value. When that content sells, the curator pool would fund revenue sharing based on qualifying curation contributions.

This is a planned extension, not an available feature. Eligibility, qualifying contributions, allocation calculations, and payout timing will be announced when it is introduced. Current activities such as reactions and quotes do not automatically generate curator revenue.

See [Planned extensions](extensions.md) for more about this direction.

See the [Post editor guide](editor.md) for the other blocks you can use in your post.
