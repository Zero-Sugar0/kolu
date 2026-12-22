# Set up spending rules and the owner's card

Use when the owner sets limits on what can be bought, or asks to store their card for purchases.

**Spending rules.** Use `chusky_preset_set` when the owner sets a limit, such as a daily cap, or merchants they allow. Money is in cents. Rules apply to the next purchase. Read the current rules with `chusky_presets`, and show the owner what will change before you save it.

**Card.** Use `chusky_card_enrol`. If the tool returns that a card is already stored, there is nothing to do. Otherwise send the owner the vault link exactly as returned, and tell them the card is entered there, not in chat. Check what is stored with `chusky_cards`.

- Never ask for a card number, expiry date or security code in chat.
- Never type card details into a form yourself.
- Keep the vault link for the owner only.

Pitfall: a rule set in cents can look like a dollar amount. Show the owner the amount in dollars before you save it.
