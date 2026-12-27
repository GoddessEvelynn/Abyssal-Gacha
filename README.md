# Evelynn’s Card Gacha

A browser-based collectible card binder for adults. Open `index.html` to play. Keep the JavaScript, CSS, art and font files together.

## How to play

- The original set has 36 cards. Three free summons start a new save. After using the last pull, one free pull returns in 24 hours. This does not accumulate while pulls remain.
- Each summon picks a rarity then a card within that rarity. Common 68%, Rare 23%, Epic 8%, SSR 1%. There is no guaranteed rarity. Summons can repeat.
- Each extra copy earns one petal. Collect one additional petal per local calendar day in the seasonal panel. Trade 3, 6 or 12 petals for a missing Common, Rare or Epic card. Copy counts show lifetime totals. Trades never remove the original copy. SSR cards are outside the exchange.
- Open a card to favorite it or pin it to one of three showcase slots. Arrow keys navigate collected cards. Escape closes the viewer. Sound preferences persist. Reduced motion follows the device setting.
- Earn eight badges for the first card, three favorites, three pins, first Rare, 18 base cards, first SSR, all four seasons and the full base set. Equip unlocked titles in Showcase. Collected TITLE cards also unlock titles.
- Bonus art is separate from the 36-card base collection. Claim one free seasonal card from March–May, June–August, September–November or December–February. Each returns annually. Favorite three cards for One More Match. Complete all 36 cards for Crowned in Gold and the royal viewer border.

## Your binder

Backups exports cards, lifetime counts, favorites, pins, profile title, badges, daily petal history and trades as JSON. Import previews a merge, then asks for confirmation. It keeps the higher count per card, combines unique entries, and prioritizes existing pins and titles. If two copies of a save spent the same petals on conflicting trades, the merge may be refused. File imports never add pulls or overwrite a device’s timer or code history. Keep exported files private.

## Files

- `index.html` holds the original card data, rarity settings, code hashes, sound effects, card rendering and initial styles.
- `collector.js` controls the binder, bonus set, redemption, storage, exchange, achievements and interaction.
- `garden.css` styles the collector interface, card backs, foil effects and responsive layouts.
- `chibis.png` contains six new illustrations in a 3 × 2 sheet. Keep the same proportions if replacing it.
- `velvet-phone.jpg` and `velvet-desktop.jpg` are the original wallpaper rewards.
- `fonts/` contains the Latin variable fonts Fredoka and Nunito with their SIL Open Font Licenses.

Preserve card IDs for save compatibility. Changes to the size of the base collection or rarity odds also require changes to the display copy and thresholds in collector.js and index.html.

## Animated SSR

Card #34, Abyssal Queen, uses the local files `abyssal-queen.mp4` and `abyssal-queen.jpg`. The card reveal and full viewer use inline video with controls. On devices with reduced motion, press play to start. If the video cannot load, the still preview remains. The MP4 is a public asset when hosted publicly, even if the card is locked in the game.
