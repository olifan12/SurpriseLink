# SurpriseLink — Free Mode

## Requirements
- Node.js 18 or newer
- Internet connection for initial npm install and Google Fonts (optional)

## Run on Windows
1. Extract this ZIP.
2. Open the `SurpriseLink_Website_Starter` folder.
3. Click the File Explorer address bar, type `cmd`, and press Enter.
4. Run `npm install` (first time only).
5. Run `npm start`.
6. Open http://localhost:3000 in Chrome.

## Included
- Free surprise creation; no payment gateway is enabled.
- Text, photo, video and audio uploads.
- Private reveal link.
- Animated reveal page with a chat-style message bubble.
- On the reveal page, **Create surprise video** exports a short WebM slideshow from the message and uploaded photos (Chrome recommended).

## Notes
- The slideshow export uses the message and uploaded photos. Existing uploaded video/audio remain playable on the reveal page but are not mixed into the generated slideshow soundtrack.
- The site runs locally on your computer. To share links with other people over the internet, deploy it to a hosting service and configure persistent file storage.
- Anyone who has a private reveal URL may be able to view that surprise; do not share sensitive information.
- Automatic WhatsApp, Telegram, Facebook or SMS sending is not connected. Copy and share the private link manually.
