# PocketStaffs homepage

A single static page. Deployed on Render as a static site (see render.yaml): no build step, publish directory is the repo root.

## Updating the page

- **Contact form:** submissions go to Formspree (`FORM_ENDPOINT` in `index.html`). If sending fails, the form opens the visitor's email app instead.
- **Voice demo (ElevenLabs):** create the agent and paste its ID into `data-agent` on `#demo-frame` in `index.html`. Full steps, the agent's first message and system prompt: [docs/elevenlabs-agent.md](docs/elevenlabs-agent.md).
- **Demo video:** add the video file (for example `demo.mp4`) to the repo, then set `data-video="demo.mp4"` on `#demo-frame` in `index.html`. A video replaces the voice demo panel.
- **Testimonials:** the `#testimonials` section is hidden. Replace the bracketed placeholders with a real client quote, name and business, then remove the `hidden` attribute from the section.
